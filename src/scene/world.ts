import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { reducedMotion } from '../components/motion';
import { LANDMARKS, LandmarkData } from '../data/settlements';
import { buildIslands } from './islands';
import { ISLANDS, islandIds, type Destination, type IslandId } from '../data/islands';
import { createFlights, frameIsland, frameLandmark } from './cluster-camera';
import { bindClusterInput, constrainOrbit } from './cluster-input';
import { buildWinterProps } from './islands/winter-props';
import { createPhotoWorld } from './photo-world';
import type { SnowIntensity } from '../components/settings';

export interface WorldController {
  focusIsland: (id: Destination) => void;
  highlightRoute: (id: IslandId | null) => void;
  focusLandmark: (id: string | null) => void;
  setTimeHour: (hour: number, fast?: boolean) => void;
  setWinter: (winter: boolean, snow: SnowIntensity, festive?: boolean) => void;
  zoomBy: (delta: number) => void;
  destroy: () => void;
}

export interface WorldCallbacks {
  onHoverLandmark: (landmark: LandmarkData | null, clientX: number, clientY: number) => void;
  onSelectLandmark: (landmark: LandmarkData | null) => void;
  onProject: (id: IslandId, x: number, y: number, visible: boolean) => void;
  onLayout: (width: number, height: number, distant: boolean) => void;
  onDestination: (id: Destination) => void;
}

const DEFAULT_CAM_POS = new THREE.Vector3(36, 29, 45);
const DEFAULT_TARGET = new THREE.Vector3(-6, 3.5, 2);

function createGlowTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.35, midRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

/**
 * 依据小时（0~24）计算 day/dusk/night 三段权重（与 day-cycle.ts 同源曲线）
 */
function computeAtmosphere(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  const alt = Math.sin((Math.PI * (h - 6)) / 12);

  // night 权重
  let night = 0;
  if (alt <= -0.22) night = 1;
  else if (alt < 0.08) night = 1 - (alt - -0.22) / 0.3;

  // day 权重
  let day = 0;
  if (alt >= 0.28) day = 1;
  else if (alt > 0.04) day = (alt - 0.04) / 0.24;

  const dusk = Math.max(0, 1 - night - day);
  return { h, alt, day, dusk, night };
}

// 使用实际的渲染画布检测支持情况，避免为探测额外占用一个 WebGL 上下文。
function createRenderer(): THREE.WebGLRenderer | null {
  const canvas = document.createElement('canvas');
  try {
    const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })
      ?? canvas.getContext('webgl2');
    if (!context || context.isContextLost()) return null;
    return new THREE.WebGLRenderer({ canvas, context });
  } catch (error) {
    console.warn('WebGL 初始化失败，切换到主城实景。', error);
    return null;
  }
}

export function createVoxelWorld(container: HTMLElement, callbacks: WorldCallbacks): WorldController {
  const renderer = createRenderer();
  if (!renderer) return createPhotoWorld(container, callbacks);
  return buildVoxelWorld(container, callbacks, renderer);
}

function buildVoxelWorld(
  container: HTMLElement,
  callbacks: WorldCallbacks,
  renderer: THREE.WebGLRenderer
): WorldController {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(41, width / height, 0.5, 420);
  camera.position.copy(DEFAULT_CAM_POS);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  // 只有静态方块参与投影。平移、缩放和旋转相机时沿用已有阴影。
  renderer.shadowMap.autoUpdate = false;
  let shadowHour = -Infinity;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(DEFAULT_TARGET);
  controls.dampingFactor = 0.055;
  controls.minDistance = 16;
  controls.maxDistance = 450;
  controls.minPolarAngle = 0.24;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  let rotatePanorama = false;
  const syncMotion = () => {
    controls.autoRotate = rotatePanorama && !reducedMotion.matches;
    controls.enableDamping = !reducedMotion.matches;
  };
  syncMotion();
  reducedMotion.addEventListener('change', syncMotion);
  controls.autoRotateSpeed = 0.12;

  // 渐变天空穹顶
  const skyTop = new THREE.Color(0x529ee0);
  const skyHorizon = new THREE.Color(0xf6ecd8);
  const skyUniforms = {
    uTopColor: { value: skyTop },
    uHorizonColor: { value: skyHorizon },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(720, 24, 16),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = position;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;

          float fade = smoothstep(0., 1., abs(h) * 1.05);
          vec3 sky = mix(uHorizonColor,uTopColor,fade);
          gl_FragColor = vec4(sky,1.);
          #include <colorspace_fragment>
        }
      `,
    })
  );
  scene.add(skyDome);
  scene.fog = new THREE.FogExp2(skyHorizon.getHex(), 0.0034);

  // 环境光 + 主太阳/月光平行光
  const hemiLight = new THREE.HemisphereLight(0xe6f4ff, 0xb0a48e, 1.05);
  scene.add(hemiLight);

  const mainLight = new THREE.DirectionalLight(0xfff5dc, 1.6);
  mainLight.position.set(45, 70, 32);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(2048, 2048);
  mainLight.shadow.camera.near = 10;
  mainLight.shadow.camera.far = 210;
  const shadowHalf = 66;
  mainLight.shadow.camera.left = -shadowHalf;
  mainLight.shadow.camera.right = shadowHalf;
  mainLight.shadow.camera.top = shadowHalf;
  mainLight.shadow.camera.bottom = -shadowHalf;
  mainLight.shadow.bias = -0.0004;
  scene.add(mainLight, mainLight.target);

  // 可见的 MC 方形太阳与月亮
  const sunMesh = new THREE.Mesh(
    new THREE.BoxGeometry(9, 9, 2),
    new THREE.MeshBasicMaterial({ color: 0xffeaa8 })
  );
  const sunHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowTexture('rgba(255,235,165,0.85)', 'rgba(255,190,85,0.28)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sunHalo.scale.set(28, 28, 1);
  sunMesh.add(sunHalo);
  sunMesh.scale.setScalar(2.6);
  scene.add(sunMesh);

  const moonMesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 7.5, 2),
    new THREE.MeshBasicMaterial({ color: 0xe6f0ff })
  );
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowTexture('rgba(210,230,255,0.7)', 'rgba(130,175,255,0.2)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  moonHalo.scale.set(22, 22, 1);
  moonMesh.add(moonHalo);
  moonMesh.scale.setScalar(2.6);
  scene.add(moonMesh);

  const glow = createGlowTexture('white', 'rgba(255,255,255,.32)');
  const islands = buildIslands(scene, glow);
  const winterProps = buildWinterProps(islands.materials, glow);
  scene.add(winterProps.winterGroup, winterProps.festiveGroup, winterProps.treeLight);
  const warmGlowTex = createGlowTexture('rgba(255,195,105,0.75)', 'rgba(255,135,45,0.22)');
  const cyanGlowTex = createGlowTexture('rgba(165,255,245,0.75)', 'rgba(70,220,210,0.22)');

  const nightLightDefs: {
    pos: [number, number, number];
    color: number;
    maxIntensity: number;
    distance: number;
    sprite?: THREE.CanvasTexture;
    spriteScale?: number;
    flicker?: boolean;
  }[] = [
    { pos: [0, 4, 0], color: 0x9df7eb, maxIntensity: 24, distance: 28, sprite: cyanGlowTex, spriteScale: 9 },
    { pos: [0, 12, -20], color: 0xffc984, maxIntensity: 18, distance: 24, sprite: warmGlowTex, spriteScale: 6 },
    { pos: [-19, 5, 0], color: 0xffa64d, maxIntensity: 36, distance: 32, sprite: warmGlowTex, spriteScale: 8 },
    {
      pos: [0, 5.5, -14],
      color: 0xffa64d,
      maxIntensity: 36,
      distance: 32,
      sprite: warmGlowTex,
      spriteScale: 8,
    },
    {
      pos: [0, 3.5, 22],
      color: 0x8ef2e5,
      maxIntensity: 26,
      distance: 28,
      sprite: cyanGlowTex,
      spriteScale: 7,
    },
    { pos: [21, 6, 8], color: 0x70d6ff, maxIntensity: 22, distance: 24 },
  ];

  const nightLights: {
    light: THREE.PointLight;
    maxIntensity: number;
    sprite?: THREE.Sprite;
    flicker?: boolean;
    phase: number;
  }[] = nightLightDefs.map((def, i) => {
    const light = new THREE.PointLight(def.color, 0, def.distance, 1.5);
    light.position.set(...def.pos);
    scene.add(light);

    let sprite: THREE.Sprite | undefined;
    if (def.sprite) {
      sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: def.sprite,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sprite.position.set(def.pos[0], def.pos[1] - 0.5, def.pos[2]);
      sprite.scale.setScalar(def.spriteScale || 8);
      scene.add(sprite);
    }

    return { light, maxIntensity: def.maxIntensity, sprite, flicker: def.flicker, phase: i * 1.3 };
  });

  // 夜晚萤火虫微粒
  const fireflyCount = 48;
  const ffPos = new Float32Array(fireflyCount * 3);
  const ffBase: [number, number, number][] = [];
  for (let i = 0; i < fireflyCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 10 + Math.random() * 22;
    const bx = Math.cos(ang) * rad;
    const by = 1.8 + Math.random() * 6;
    const bz = Math.sin(ang) * rad;
    ffBase.push([bx, by, bz]);
    ffPos[i * 3] = bx;
    ffPos[i * 3 + 1] = by;
    ffPos[i * 3 + 2] = bz;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: 0xffe484,
    size: 0.55,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  scene.add(fireflies);

  // 冬日 3D 像素飘雪粒子（轻雪 360 / 大雪 850，复用同一份缓冲区）
  const snowTexCanvas = document.createElement('canvas');
  snowTexCanvas.width = 8;
  snowTexCanvas.height = 8;
  const sctx = snowTexCanvas.getContext('2d')!;
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(1, 1, 6, 6);
  const snowTex = new THREE.CanvasTexture(snowTexCanvas);
  snowTex.magFilter = THREE.NearestFilter;
  snowTex.minFilter = THREE.NearestFilter;

  const MAX_SNOW = 850;
  const snowPos = new Float32Array(MAX_SNOW * 3);
  const snowMeta: { speed: number; drift: number; phase: number; baseX: number; baseZ: number }[] = [];
  for (let i = 0; i < MAX_SNOW; i++) {
    const nearHub = i < MAX_SNOW * 0.28;
    const bx = nearHub ? (Math.random() - 0.5) * 110 : (Math.random() - 0.5) * 330;
    const bz = nearHub ? (Math.random() - 0.5) * 110 : (Math.random() - 0.5) * 290;
    const by = -10 + Math.random() * 105;
    snowPos[i * 3] = bx;
    snowPos[i * 3 + 1] = by;
    snowPos[i * 3 + 2] = bz;
    snowMeta.push({
      speed: 5.5 + Math.random() * 6.5,
      drift: 1.6 + Math.random() * 3.2,
      phase: Math.random() * Math.PI * 2,
      baseX: bx,
      baseZ: bz,
    });
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  snowGeo.setDrawRange(0, 0);
  const snowMat = new THREE.PointsMaterial({
    map: snowTex,
    color: 0xf4fbff,
    size: 1.15,
    transparent: true,
    opacity: 0.9,
    alphaTest: 0.05,
    depthWrite: false,
    fog: true,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  snowPoints.frustumCulled = false;
  scene.add(snowPoints);

  // 冬夜像素风极光丝带（仅冬日黄昏末段/深夜显现，随相机跟随不穿模）
  const auroraUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const auroraMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(320, 355, 110, 56, 1, true, Math.PI * 0.58, Math.PI * 0.84),
    new THREE.ShaderMaterial({
      uniforms: auroraUniforms,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 p = vec2(floor(vUv.x * 72.0) / 72.0, floor(vUv.y * 22.0) / 22.0);
          float w1 = sin(p.x * 11.0 + uTime * 0.38) * 0.14;
          float w2 = sin(p.x * 23.0 - uTime * 0.27) * 0.07;
          float band = p.y - (0.38 + w1 + w2);
          float curtain = smoothstep(-0.18, 0.04, band) * (1.0 - smoothstep(0.06, 0.54, band));
          float streak = 0.58 + 0.42 * sin(p.x * 46.0 + sin(p.x * 9.0 + uTime * 0.45) * 3.0);
          float edgeX = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
          float edgeY = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));
          float alpha = curtain * streak * edgeX * edgeY * uOpacity;
          if (alpha < 0.008) discard;
          vec3 teal = vec3(0.24, 0.94, 0.78);
          vec3 cyan = vec3(0.36, 0.84, 1.0);
          vec3 violet = vec3(0.66, 0.49, 1.0);
          vec3 col = mix(teal, cyan, smoothstep(0.0, 0.34, band));
          col = mix(col, violet, smoothstep(0.22, 0.52, band));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );
  auroraMesh.visible = false;
  auroraMesh.renderOrder = -1;
  scene.add(auroraMesh);

  // 云朵
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    transparent: true,
    opacity: 0.88,
  });
  for (let i = 0; i < 10; i++) {
    const cloud = new THREE.Mesh(new THREE.BoxGeometry(9 + (i % 3) * 4, 1.1, 5 + (i % 2) * 3), cloudMat);
    const angle = (i / 10) * Math.PI * 2;
    const rad = 155 + (i % 3) * 30;
    cloud.position.set(Math.cos(angle) * rad, 38 + (i % 3) * 3, Math.sin(angle) * rad);
    cloud.userData = { speed: 0.3 + (i % 3) * 0.14, offset: i * 1.7 };
    cloudGroup.add(cloud);
  }
  scene.add(cloudGroup);

  // 在岛下铺两层有视差的远云，保留五座岛之间的空隙。
  const banks = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      toneMapped: false,
    }),
    24 * 5
  );
  const bank = new THREE.Object3D();
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4;
    const r = 100 + ((i * 37) % 205);
    for (let j = 0; j < 5; j++) {
      bank.position.set(
        Math.cos(a) * r + 13 * j - 26,
        -64 - 29 * (i % 4) + (j % 2),
        Math.sin(a) * r + Math.sin(i + j) * 7
      );
      bank.scale.set(16 + 4 * ((i + j) % 4), 1.6 + (j % 3), 9 + ((j * 7 + i) % 13));
      bank.updateMatrix();
      banks.setMatrixAt(i * 5 + j, bank.matrix);
    }
  }
  banks.renderOrder = -2;
  scene.add(banks);

  // 星空
  const starCount = 1950;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 460;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.55,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // 碰撞盒 + 温和地面光环
  const hitboxes: THREE.Mesh[] = [];
  const hitboxGeo = new THREE.BoxGeometry(1, 1, 1);
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  for (const lm of LANDMARKS) {
    const mesh = new THREE.Mesh(hitboxGeo, hitboxMat);
    mesh.position.set(...lm.hitbox.center);
    mesh.scale.set(...lm.hitbox.size);
    mesh.userData = { landmark: lm };
    scene.add(mesh);
    hitboxes.push(mesh);
  }

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 64), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.62;
  groundRing.visible = false;
  scene.add(groundRing);
  let ringStart = 0;
  let ringRadius = 0;

  function showGroundRing(lm: LandmarkData | null): void {
    if (!lm || lm.id === 'dome') {
      groundRing.visible = false;
      return;
    }
    ringRadius = Math.max(lm.hitbox.size[0], lm.hitbox.size[2]) * 0.56;
    ringStart = performance.now();
    groundRing.position.set(lm.coords[0], 0.62, lm.coords[2]);
    groundRing.visible = true;
  }

  // 连续时间（0~24h）驱动 3D 天空、太阳月亮轨迹与夜色光源
  let targetHour = new Date().getHours() + new Date().getMinutes() / 60;
  let currentHour = targetHour;
  let fastFollow = false;

  const dayTop = new THREE.Color(0x529ee0);
  const duskTop = new THREE.Color(0x414e78);
  const nightTop = new THREE.Color(0x0b1536);

  const dayHor = new THREE.Color(0xc9e4f6);
  const duskHor = new THREE.Color(0xee9664);
  const nightHor = new THREE.Color(0x344c77);

  const dayHemiSky = new THREE.Color(0xe6f4ff);
  const duskHemiSky = new THREE.Color(0xffb88c);
  const nightHemiSky = new THREE.Color(0xb1c9fe);

  const dayHemiGnd = new THREE.Color(0x566147);
  const duskHemiGnd = new THREE.Color(0x9f8795);
  const nightHemiGnd = new THREE.Color(0x8a91bc);

  const daySunCol = new THREE.Color(0xfff5dc);
  const duskSunCol = new THREE.Color(0xff9452);

  const dayCloudCol = new THREE.Color(0xffffff);
  const duskCloudCol = new THREE.Color(0xffc9a6);
  const nightCloudCol = new THREE.Color(0x3a4d75);

  const winterDayTop = new THREE.Color(0x66b0e6);
  const winterDuskTop = new THREE.Color(0x3e487a);
  const winterNightTop = new THREE.Color(0x071229);

  const winterDayHor = new THREE.Color(0xe4f1fb);
  const winterDuskHor = new THREE.Color(0xdca2be);
  const winterNightHor = new THREE.Color(0x243b63);

  const winterDayHemiSky = new THREE.Color(0xeef7ff);
  const winterDuskHemiSky = new THREE.Color(0xf2c9e0);
  const winterNightHemiSky = new THREE.Color(0x94b8f0);

  const winterDayHemiGnd = new THREE.Color(0x9cb4c9);
  const winterDuskHemiGnd = new THREE.Color(0x8a7d9e);
  const winterNightHemiGnd = new THREE.Color(0x5d7299);

  const winterDayCloudCol = new THREE.Color(0xf5fbff);
  const winterDuskCloudCol = new THREE.Color(0xeec7dc);
  const winterNightCloudCol = new THREE.Color(0x324b73);

  const cHemiSky = new THREE.Color();
  const cHemiGnd = new THREE.Color();
  const cSunLight = new THREE.Color();
  const cCloud = new THREE.Color();

  let winterMode = false;
  let festiveMode = false;
  let snowMode: SnowIntensity = 'off';
  let activeSnowCount = 0;

  function setWinter(winter: boolean, snow: SnowIntensity, festive = false): void {
    const nextFestive = winter && festive;
    const changed = winterMode !== winter || festiveMode !== nextFestive;
    winterMode = winter;
    festiveMode = nextFestive;
    snowMode = winter ? snow : 'off';
    activeSnowCount = !winter ? 0 : snow === 'heavy' ? MAX_SNOW : snow === 'light' ? 360 : 0;
    snowGeo.setDrawRange(0, activeSnowCount);
    snowPoints.visible = winter && activeSnowCount > 0;
    winterProps.winterGroup.visible = winter;
    winterProps.festiveGroup.visible = festiveMode;
    islands.setWinter(winter);
    if (changed) {
      renderer.shadowMap.needsUpdate = true;
    }
  }

  function blend3(
    out: THREE.Color,
    a: THREE.Color,
    b: THREE.Color,
    c: THREE.Color,
    wa: number,
    wb: number,
    wc: number
  ): void {
    out.setRGB(a.r * wa + b.r * wb + c.r * wc, a.g * wa + b.g * wb + c.g * wc, a.b * wa + b.b * wb + c.b * wc);
  }

  function setTimeHour(hour: number, fast = false): void {
    targetHour = ((hour % 24) + 24) % 24;
    fastFollow = fast;
    if (fast) {
      currentHour = targetHour;
    }
  }

  function applyHourAtmosphere(h: number, nowSec: number): void {
    const { day, dusk, night } = computeAtmosphere(h);

    if (winterMode) {
      blend3(skyTop, winterDayTop, winterDuskTop, winterNightTop, day, dusk, night);
      blend3(skyHorizon, winterDayHor, winterDuskHor, winterNightHor, day, dusk, night);
    } else {
      blend3(skyTop, dayTop, duskTop, nightTop, day, dusk, night);
      blend3(skyHorizon, dayHor, duskHor, nightHor, day, dusk, night);
    }

    (scene.fog as THREE.FogExp2).color.copy(skyHorizon);
    (scene.fog as THREE.FogExp2).density =
      (winterMode ? 0.00215 * day + 0.0026 * dusk + 0.0022 * night : 0.00195 * day + 0.0024 * dusk + 0.0021 * night) *
      Math.min(1, 120 / camera.position.distanceTo(controls.target));

    // 夜晚保持清晰柔和月光与蓝色天光，避免主城黑成剪影
    if (winterMode) {
      blend3(cHemiSky, winterDayHemiSky, winterDuskHemiSky, winterNightHemiSky, day, dusk, night);
      blend3(cHemiGnd, winterDayHemiGnd, winterDuskHemiGnd, winterNightHemiGnd, day, dusk, night);
    } else {
      blend3(cHemiSky, dayHemiSky, duskHemiSky, nightHemiSky, day, dusk, night);
      blend3(cHemiGnd, dayHemiGnd, duskHemiGnd, nightHemiGnd, day, dusk, night);
    }

    hemiLight.color.copy(cHemiSky);
    hemiLight.groundColor.copy(cHemiGnd);
    hemiLight.intensity = winterMode
      ? 1.48 * day + 1.42 * dusk + 1.24 * night
      : 1.55 * day + 1.48 * dusk + 1.28 * night;

    // 太阳和月亮沿着圆弧轨道东升西落
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const orbitR = 128;
    const sx = -Math.cos(sunAngle) * orbitR;
    const sy = Math.sin(sunAngle) * orbitR * 0.88;
    const sz = -46;
    sunMesh.position.set(sx, sy, sz).multiplyScalar(3.6).add(camera.position);
    sunMesh.lookAt(camera.position);
    sunMesh.visible = sy > -14;

    const moonAngle = (((h - 18 + 24) % 24) / 12) * Math.PI;
    const mx = -Math.cos(moonAngle) * orbitR;
    const my = Math.sin(moonAngle) * orbitR * 0.88;
    const mz = -46;
    moonMesh.position.set(mx, my, mz).multiplyScalar(3.6).add(camera.position);
    moonMesh.lookAt(camera.position);
    moonMesh.visible = my > -14;

    // 主方向光跟着当前空中主导天体走（白天跟太阳，夜晚跟月亮）
    if (night > 0.45) {
      mainLight.position.set(mx * 0.65, Math.max(28, my * 0.7), 30);
      cSunLight.setHex(winterMode ? 0xb4d0ff : 0xc4d9ff);
      mainLight.intensity = winterMode ? 1.12 : 1.18;
    } else {
      mainLight.position.set(sx * 0.65, Math.max(24, sy * 0.72), 34);
      blend3(cSunLight, daySunCol, duskSunCol, daySunCol, day, dusk, night);
      mainLight.intensity = winterMode
        ? 1.68 * day + 1.62 * dusk + 1.14 * night
        : 1.95 * day + 1.85 * dusk + 1.2 * night;
    }
    mainLight.position.add(mainLight.target.position);
    mainLight.color.copy(cSunLight);
    skyDome.position.copy(camera.position);
    stars.position.copy(camera.position);
    auroraMesh.position.set(camera.position.x, camera.position.y + 135, camera.position.z);

    // 建筑灯笼、海晶灯与点光源随黄昏/深夜亮起；冬夜暖灯更突出
    const nightGlowWeight = Math.min(1, night + dusk * 0.72);
    const lampBoost = winterMode ? 1.22 : 1;
    islands.materials.lamp.emissiveIntensity = (0.28 + nightGlowWeight * 1.3) * lampBoost;
    islands.materials.leaves.emissiveIntensity = winterMode ? 0.22 * day + 0.13 * dusk + 0.06 * night : 0;
    for (const mat of islands.beams) mat.opacity = 0.56 + nightGlowWeight * 0.3;
    starMat.opacity = (winterMode ? 0.85 : 0.72) * night + dusk * 0.26;
    ffMat.opacity = winterMode ? 0 : Math.max(0, night * 0.88);
    winterProps.update(festiveMode, night, nowSec, reducedMotion.matches);

    auroraUniforms.uTime.value = nowSec;
    auroraUniforms.uOpacity.value = winterMode ? Math.max(0, night * 0.68 + dusk * 0.14) : 0;
    auroraMesh.visible = auroraUniforms.uOpacity.value > 0.01;

    if (winterMode) {
      blend3(cCloud, winterDayCloudCol, winterDuskCloudCol, winterNightCloudCol, day, dusk, night);
    } else {
      blend3(cCloud, dayCloudCol, duskCloudCol, nightCloudCol, day, dusk, night);
    }
    cloudMat.color.copy(cCloud);
    banks.material.color.copy(cCloud);
    banks.material.opacity = 0.33 * day + 0.23 * dusk + 0.11 * night;
    banks.position.x = 6 * Math.sin(nowSec * 0.035);

    for (const item of nightLights) {
      const flicker = item.flicker ? 0.86 + 0.14 * Math.sin(nowSec * 7.5 + item.phase) : 1;
      item.light.intensity = item.maxIntensity * nightGlowWeight * flicker * lampBoost;
      if (item.sprite) {
        (item.sprite.material as THREE.SpriteMaterial).opacity =
          Math.min(0.92, 0.72 * nightGlowWeight * flicker * lampBoost);
      }
    }
  }

  const flight = createFlights(camera, controls);
  const shot = (id: Destination) => frameIsland(id, camera.aspect, container.clientWidth);
  let destination: Destination = 'overview';
  let selectedId: string | null = null;
  let targetDistance: number | null = null;
  const zoomDirection = new THREE.Vector3();
  let highlight: IslandId | null = null;
  let hoverIsland: IslandId | null = null;
  let shadowIsland: IslandId = 'hub';
  let manual = false;
  let welcome = !reducedMotion.matches;
  let introAt = 0;

  function focusIsland(id: Destination, intro = false): void {
    welcome = false;
    manual = false;
    targetDistance = null;
    rotatePanorama = false;
    syncMotion();
    const old = destination;
    const cross = id !== 'overview' && old !== 'overview' && old !== id;
    selectedId = null;
    showGroundRing(null);
    callbacks.onSelectLandmark(null);
    clearHover();
    destination = id;
    callbacks.onDestination(id);
    const frame = shot(id);
    highlight = id === 'overview' || id === 'hub' ? (old === 'overview' ? null : old) : id;
    const ms = intro ? 2200 : cross ? 1610 : id === 'overview' ? 970 : 1180;
    flight.move(frame, reducedMotion.matches ? 0 : ms, cross ? shot('overview') : undefined);
  }

  const drawer = document.getElementById('landmark-drawer');
  let insetX = 0,
    insetY = 0,
    drawerMix = 0,
    hubMix = 0;
  function landmarkShot(lm: LandmarkData) {
    const bottom = window.matchMedia('(max-width: 640px)').matches;
    insetX = bottom ? 0 : (drawer?.offsetWidth ?? 0) + 32;
    insetY = bottom ? (drawer?.offsetHeight ?? 0) + 10 : 0;
    return frameLandmark(lm, container.clientWidth, container.clientHeight, insetX, insetY);
  }

  function focusLandmark(id: string | null): void {
    welcome = false;
    manual = false;
    targetDistance = null;
    rotatePanorama = false;
    syncMotion();
    selectedId = id;
    clearHover();
    const lm = LANDMARKS.find((item) => item.id === id) ?? null;
    showGroundRing(null);
    callbacks.onSelectLandmark(lm);
    const frame = lm ? landmarkShot(lm) : shot('hub');
    flight.move(frame, reducedMotion.matches ? 0 : 680);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let hoveredId: string | null = null;
  const modelBounds = islands.models.map((model) => new THREE.Box3().setFromObject(model));

  function pick(clientX: number, clientY: number) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
    raycaster.setFromCamera(pointer, camera);
    // 先排除未命中的包围盒，再以可见体素面为准，避免点到前景岛背后的建筑。
    const candidates = islands.models.filter((_, index) => raycaster.ray.intersectsBox(modelBounds[index]));
    const surfaceHit = raycaster.intersectObjects(candidates, true).find((hit) => hit.object.visible);
    if (!surfaceHit) return null;
    const id = surfaceHit.object.userData.island as IslandId;
    if (id === 'hub' && destination === 'hub') {
      if (surfaceHit.object.userData.course) return LANDMARKS.find((lm) => lm.id === 'parkour') ?? null;
      const lmHit = raycaster.intersectObjects(hitboxes, false).find((hit) => {
        const rayPoint = surfaceHit.point;
        const lm = hit.object.userData.landmark as LandmarkData;
        return lm.hitbox.center.every(
          (n, i) => Math.abs(n - rayPoint.getComponent(i)) <= lm.hitbox.size[i] / 2 + 1
        );
      });
      return lmHit ? (lmHit.object.userData.landmark as LandmarkData) : null;
    }
    return id === destination ? null : id;
  }

  function clearHover() {
    hoverIsland = null;
    if (hoveredId) {
      hoveredId = null;
      renderer.domElement.style.cursor = 'grab';
      if (!selectedId) showGroundRing(null);
    }
    callbacks.onHoverLandmark(null, 0, 0);
  }

  function manualControl() {
    welcome = false;
    manual = true;
    flight.cancel();
    rotatePanorama = false;
    targetDistance = null;
    controls.autoRotate = false;
    clearHover();
  }

  function onPointerMove(e: PointerEvent) {
    if (e.buttons || e.pointerType !== 'mouse' || flight.active) return;
    const hit = pick(e.clientX, e.clientY);
    if (!hit) {
      clearHover();
      return;
    }
    const island = typeof hit === 'string';
    hoverIsland = island ? hit : null;
    if (!selectedId && hoveredId !== (island ? hit : hit.id)) showGroundRing(island ? null : hit);
    hoveredId = island ? hit : hit.id;
    renderer.domElement.style.cursor = 'pointer';
    callbacks.onHoverLandmark(island ? null : hit, e.clientX, e.clientY);
  }

  function tap(x: number, y: number) {
    const hit = pick(x, y);
    if (typeof hit === 'string') focusIsland(hit);
    else if (hit) focusLandmark(hit.id);
  }

  function zoomBy(delta: number) {
    const distance = targetDistance ?? camera.position.distanceTo(controls.target);
    manualControl();
    targetDistance = THREE.MathUtils.clamp(
      distance + delta * Math.max(1, distance / 92),
      controls.minDistance,
      controls.maxDistance
    );
  }

  const anchor = new THREE.Vector3();
  function projectPins() {
    camera.updateMatrixWorld();
    const w = container.clientWidth,
      h = container.clientHeight;
    const map = destination === 'overview';
    const distant = camera.position.distanceTo(controls.target) >= 180;
    for (const id of islandIds) {
      const item = ISLANDS[id];
      anchor.fromArray(item.origin);
      anchor.y += map ? item.height + 8 : id === destination ? item.height + 2 : item.height * 0.65;
      anchor.project(camera);
      const x = (anchor.x * 0.5 + 0.5) * w,
        y = (0.5 - anchor.y * 0.5) * h;
      const visible = Math.abs(anchor.z) < 1 && !selectedId && (!flight.active || map);
      callbacks.onProject(id, x, y, visible);
    }
    callbacks.onLayout(w, h, distant);
  }

  const updateBounds = () => {
    const overview = shot('overview');
    controls.maxDistance = Math.max(450, overview.eye.length() * 1.18);
    winterProps.frameSleigh(overview.eye.distanceTo(overview.look), camera.aspect);
    camera.far = controls.maxDistance + 1000;
    camera.updateProjectionMatrix();
  };
  updateBounds();
  flight.move(shot(welcome ? 'overview' : 'hub'), 0);
  if (!welcome) destination = 'hub';
  callbacks.onDestination(destination);
  const unbindInput = bindClusterInput(renderer.domElement, controls, {
    takeOver: manualControl,
    clearHover,
    tap,
    zoom: zoomBy,
  });
  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerleave', clearHover);

  function onResize(): void {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    updateBounds();
    const lm = LANDMARKS.find((item) => item.id === selectedId);
    if (lm) flight.move(landmarkShot(lm), 0);
    else if (!manual) flight.move(shot(destination), 0);
  }
  window.addEventListener('resize', onResize);

  let isVisible = true;
  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
      if (!isVisible) clearHover();
    },
    { threshold: 0.02 }
  );
  observer.observe(container);

  let rafId = 0;
  let lastTime = performance.now();

  function animate(now: number): void {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!isVisible) return;

    const reduce = reducedMotion.matches;
    if (!fastFollow && !reduce) {
      let diff = targetHour - currentHour;
      if (diff > 12) diff -= 24;
      if (diff < -12) diff += 24;
      currentHour = (((currentHour + diff * Math.min(1, dt * 4.5)) % 24) + 24) % 24;
    } else {
      currentHour = targetHour;
    }

    const nowSec = reduce ? 0 : now * 0.001;
    if (!introAt) introAt = performance.now();
    if (welcome && (reduce || now - introAt > 1450)) focusIsland('hub', true);
    const flying = flight.active;
    const progress = flight.step(now, reduce);
    if (flying && !flight.active && !manual) {
      rotatePanorama = destination !== 'overview' && !selectedId;
      syncMotion();
    }
    if (!manual && progress >= 0.42 && destination !== 'overview' && shadowIsland !== destination) {
      shadowIsland = destination;
      mainLight.target.position.fromArray(ISLANDS[shadowIsland].origin);
      renderer.shadowMap.needsUpdate = true;
    }
    islands.update(hoverIsland ?? (flight.active ? highlight : null), nowSec, dt, reduce);
    applyHourAtmosphere(currentHour, nowSec);
    if (Math.abs(currentHour - shadowHour) > 1 / 240) {
      shadowHour = currentHour;
      renderer.shadowMap.needsUpdate = true;
    }

    if (groundRing.visible) {
      const t = reduce ? 1 : Math.min(1, Math.max(0, (now - ringStart) / 360));
      const radius = ringRadius * (1 + 0.22 * (t - 1) ** 2 * (2.5 * t - 1));
      groundRing.scale.set(radius, radius, 1);
      ringMat.opacity = reduce ? 0.55 : (0.45 + 0.25 * Math.sin(now * 0.004)) * Math.min(1, t * 3);
    }

    if (targetDistance !== null) {
      zoomDirection.subVectors(camera.position, controls.target);
      const distance = zoomDirection.length();
      const finish = reduce || Math.abs(targetDistance - distance) < 0.015;
      const next = finish ? targetDistance : THREE.MathUtils.damp(distance, targetDistance, 15, dt);
      camera.position.copy(controls.target).add(zoomDirection.setLength(next));
      if (finish) targetDistance = null;
    }
    if (!flight.active) {
      controls.update(dt);
      constrainOrbit(camera, controls);
    }
    for (const child of cloudGroup.children) {
      const { speed, offset } = child.userData as { speed: number; offset: number };
      if (!reduce) child.position.x += Math.sin(nowSec * 0.15 + offset) * speed * dt;
    }

    // 夜晚萤火虫轻轻漂浮
    if (!reduce && ffMat.opacity > 0.02) {
      const posAttr = ffGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        const [bx, by, bz] = ffBase[i];
        posAttr.setXYZ(
          i,
          bx + Math.sin(nowSec * 0.9 + i) * 1.4,
          by + Math.sin(nowSec * 1.4 + i * 0.7) * 0.8,
          bz + Math.cos(nowSec * 0.8 + i) * 1.4
        );
      }
      posAttr.needsUpdate = true;
    }

    // 冬日 3D 像素飘雪更新
    if (!reduce && snowPoints.visible && activeSnowCount > 0) {
      const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      const windScale = snowMode === 'heavy' ? 1.55 : 1;
      const fallScale = snowMode === 'heavy' ? 1.38 : 1;
      for (let i = 0; i < activeSnowCount; i++) {
        const meta = snowMeta[i];
        let y = posAttr.getY(i) - meta.speed * fallScale * dt;
        if (y < -12) y = 92;
        const x = meta.baseX + Math.sin(nowSec * 0.65 + meta.phase) * meta.drift * windScale;
        const z = meta.baseZ + Math.cos(nowSec * 0.5 + meta.phase) * meta.drift * windScale * 0.8;
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }

    // 焦点随详情卡片从右侧或底部平滑让位。
    const targetMix = selectedId ? 1 : 0;
    if (drawerMix !== targetMix) {
      drawerMix = reduce ? targetMix : THREE.MathUtils.damp(drawerMix, targetMix, 10, dt);
      if (Math.abs(drawerMix - targetMix) < 0.001) drawerMix = targetMix;
    }
    // 平移取景框给左栏留白，保持镜头对准广场，避免环绕时光束倾斜。
    const w = container.clientWidth,
      h = container.clientHeight;
    const targetHub = destination === 'hub' && w > 900 ? 1 : 0;
    hubMix = reduce ? targetHub : THREE.MathUtils.damp(hubMix, targetHub, 6, dt);
    if (Math.abs(hubMix - targetHub) < 0.001) hubMix = targetHub;
    const dx = (insetX * drawerMix) / 2 - Math.min(w * 0.11, h * 0.14) * hubMix * (1 - drawerMix);
    const dy = (Math.max(0, insetY - 66) * drawerMix) / 2;
    const view = camera.view;
    if (!dx && !dy) {
      if (view?.enabled) camera.clearViewOffset();
    } else if (
      !view?.enabled ||
      view.offsetX !== dx ||
      view.offsetY !== dy ||
      view.width !== w ||
      view.height !== h
    ) {
      camera.setViewOffset(w, h, dx, dy, w, h);
    }
    islands.hubBeacon(1 - drawerMix, nowSec);
    islands.showCourse(selectedId === 'dome' || selectedId === 'parkour' ? 1 : 1 - drawerMix);
    projectPins();
    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(animate);

  return {
    focusLandmark,
    focusIsland,
    highlightRoute: (id) => {
      hoverIsland = id;
    },
    setTimeHour,
    setWinter,
    zoomBy,
    destroy: () => {
      cancelAnimationFrame(rafId);
      reducedMotion.removeEventListener('change', syncMotion);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      unbindInput();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', clearHover);
      controls.dispose();
      const disposed = new Set<THREE.Material>();
      const disposedTex = new Set<THREE.Texture>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
          obj.geometry.dispose();
          for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
            if (disposed.has(mat)) continue;
            disposed.add(mat);
            if (mat.map && !disposedTex.has(mat.map)) {
              disposedTex.add(mat.map);
              mat.map.dispose();
            }
            mat.dispose();
          }
          if (obj instanceof THREE.InstancedMesh) obj.dispose();
        }
      });
      for (const atlas of [islands.materials.atlases.default, islands.materials.atlases.winter]) {
        if (!disposedTex.has(atlas)) {
          disposedTex.add(atlas);
          atlas.dispose();
        }
      }
      mainLight.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
