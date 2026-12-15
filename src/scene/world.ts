import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { reducedMotion } from '../components/motion';
import { LANDMARKS, LandmarkData } from '../data/settlements';
import { VoxelBuilder } from './voxel-builder';
import { buildMainCity } from './main-city';
import { buildSurroundingVillages, AnimatedVillageParts } from './villages';

export interface WorldController {
  focusLandmark: (id: string | null) => void;
  setTimeHour: (hour: number, fast?: boolean) => void;
  zoomBy: (delta: number) => void;
  destroy: () => void;
}

interface WorldCallbacks {
  onHoverLandmark: (landmark: LandmarkData | null, clientX: number, clientY: number) => void;
  onSelectLandmark: (landmark: LandmarkData | null) => void;
  onSpawnBadgeProject: (x: number, y: number, visible: boolean) => void;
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

export function createVoxelWorld(
  container: HTMLElement,
  callbacks: WorldCallbacks
): WorldController {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(41, width / height, 0.5, 420);
  camera.position.copy(DEFAULT_CAM_POS);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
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
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minDistance = 16;
  controls.maxDistance = 105;
  controls.minPolarAngle = 0.24;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  let rotatePanorama = true;
  const syncMotion = () => {
    controls.autoRotate = rotatePanorama && !reducedMotion.matches;
    controls.enableDamping = !reducedMotion.matches;
  };
  syncMotion();
  reducedMotion.addEventListener('change', syncMotion);
  controls.autoRotateSpeed = 0.22;

  // 渐变天空穹顶
  const skyTop = new THREE.Color(0x529ee0);
  const skyHorizon = new THREE.Color(0xf6ecd8);
  const skyUniforms = {
    uTopColor: { value: skyTop },
    uHorizonColor: { value: skyHorizon },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(240, 24, 16),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float t = pow(clamp(h * 1.35 + 0.08, 0.0, 1.0), 0.72);
          gl_FragColor = vec4(mix(uHorizonColor, uTopColor, t), 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);
  scene.fog = new THREE.FogExp2(skyHorizon.getHex(), 0.0034);

  // 环境光 + 主太阳/月光平行光
  const hemiLight = new THREE.HemisphereLight(0xe6f4ff, 0x566147, 1.05);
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
  scene.add(mainLight);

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
  scene.add(moonMesh);

  // 搭建体素世界
  const vb = new VoxelBuilder();
  buildMainCity(vb);
  const villageAnim: AnimatedVillageParts = buildSurroundingVillages(vb);
  const compiled = vb.compile();
  scene.add(compiled.group);
  scene.add(villageAnim.windmillBlades);
  for (const puff of villageAnim.smokePuffs) scene.add(puff.mesh);

  // 10 处真实夜色暖光 / 海晶灯点光源 + 晕染光晕精灵
  const warmGlowTex = createGlowTexture('rgba(255,195,105,0.75)', 'rgba(255,135,45,0.22)');
  const cyanGlowTex = createGlowTexture('rgba(165,255,245,0.75)', 'rgba(70,220,210,0.22)');
  const lavaGlowTex = createGlowTexture('rgba(255,120,45,0.85)', 'rgba(240,65,15,0.28)');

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
    { pos: [0, 26, 0], color: 0x9df7eb, maxIntensity: 28, distance: 26, sprite: cyanGlowTex, spriteScale: 12 },
    { pos: [16, 4.5, 0], color: 0xffa64d, maxIntensity: 36, distance: 32, sprite: warmGlowTex, spriteScale: 8 },
    { pos: [0, 5.5, 16], color: 0xffa64d, maxIntensity: 36, distance: 32, sprite: warmGlowTex, spriteScale: 8 },
    { pos: [0, 3.5, -20], color: 0x8ef2e5, maxIntensity: 26, distance: 28, sprite: cyanGlowTex, spriteScale: 7 },
    { pos: [-18, 5, 4], color: 0x70d6ff, maxIntensity: 22, distance: 24 },
    { pos: [48, 4, 13], color: 0xffa447, maxIntensity: 34, distance: 32, sprite: warmGlowTex, spriteScale: 8 },
    { pos: [-12, 5, 49], color: 0xffa447, maxIntensity: 34, distance: 32, sprite: warmGlowTex, spriteScale: 8 },
    { pos: [-46, 2.5, -14], color: 0xff6e2b, maxIntensity: 42, distance: 34, sprite: lavaGlowTex, spriteScale: 9, flicker: true },
    { pos: [12, 4, -49], color: 0xffa447, maxIntensity: 32, distance: 32, sprite: warmGlowTex, spriteScale: 8 },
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
    const rad = 10 + Math.random() * 44;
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

  // 中央信标光柱
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xdffcf8,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const beaconBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 68, 0.42), beaconMat);
  beaconBeam.position.set(0, 35, 0);
  scene.add(beaconBeam);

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
    const rad = 36 + (i % 3) * 14;
    cloud.position.set(Math.cos(angle) * rad, 38 + (i % 3) * 3, Math.sin(angle) * rad);
    cloud.userData = { speed: 0.3 + (i % 3) * 0.14, offset: i * 1.7 };
    cloudGroup.add(cloud);
  }
  scene.add(cloudGroup);

  // 星空
  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 160;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 8;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, transparent: true, opacity: 0 });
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
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 48), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.62;
  groundRing.visible = false;
  scene.add(groundRing);
  let ringStart = 0;
  let ringRadius = 0;

  function showGroundRing(lm: LandmarkData | null): void {
    if (!lm) {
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
  const nightTop = new THREE.Color(0x0d162c);

  const dayHor = new THREE.Color(0xf5ebd6);
  const duskHor = new THREE.Color(0xee9664);
  const nightHor = new THREE.Color(0x22345a);

  const dayHemiSky = new THREE.Color(0xe6f4ff);
  const duskHemiSky = new THREE.Color(0xffb88c);
  const nightHemiSky = new THREE.Color(0x6385c7);

  const dayHemiGnd = new THREE.Color(0x566147);
  const duskHemiGnd = new THREE.Color(0x3a2e3c);
  const nightHemiGnd = new THREE.Color(0x283552);

  const daySunCol = new THREE.Color(0xfff5dc);
  const duskSunCol = new THREE.Color(0xff9452);

  const dayCloudCol = new THREE.Color(0xffffff);
  const duskCloudCol = new THREE.Color(0xffc9a6);
  const nightCloudCol = new THREE.Color(0x3a4d75);

  const cHemiSky = new THREE.Color();
  const cHemiGnd = new THREE.Color();
  const cSunLight = new THREE.Color();
  const cCloud = new THREE.Color();

  function blend3(
    out: THREE.Color,
    a: THREE.Color,
    b: THREE.Color,
    c: THREE.Color,
    wa: number,
    wb: number,
    wc: number
  ): void {
    out.setRGB(
      a.r * wa + b.r * wb + c.r * wc,
      a.g * wa + b.g * wb + c.g * wc,
      a.b * wa + b.b * wb + c.b * wc
    );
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

    blend3(skyTop, dayTop, duskTop, nightTop, day, dusk, night);
    blend3(skyHorizon, dayHor, duskHor, nightHor, day, dusk, night);

    (scene.fog as THREE.FogExp2).color.copy(skyHorizon);
    (scene.fog as THREE.FogExp2).density = 0.0033 * day + 0.0044 * dusk + 0.0042 * night;

    // 夜晚保持清晰柔和月光与蓝色天光，避免主城黑成剪影
    blend3(cHemiSky, dayHemiSky, duskHemiSky, nightHemiSky, day, dusk, night);
    blend3(cHemiGnd, dayHemiGnd, duskHemiGnd, nightHemiGnd, day, dusk, night);

    hemiLight.color.copy(cHemiSky);
    hemiLight.groundColor.copy(cHemiGnd);
    hemiLight.intensity = 1.05 * day + 0.85 * dusk + 0.78 * night;

    // 太阳和月亮沿着圆弧轨道东升西落
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const orbitR = 128;
    const sx = -Math.cos(sunAngle) * orbitR;
    const sy = Math.sin(sunAngle) * orbitR * 0.88;
    const sz = -46;
    sunMesh.position.set(sx, sy, sz);
    sunMesh.lookAt(0, 0, 0);
    sunMesh.visible = sy > -14;

    const moonAngle = (((h - 18 + 24) % 24) / 12) * Math.PI;
    const mx = -Math.cos(moonAngle) * orbitR;
    const my = Math.sin(moonAngle) * orbitR * 0.88;
    const mz = -46;
    moonMesh.position.set(mx, my, mz);
    moonMesh.lookAt(0, 0, 0);
    moonMesh.visible = my > -14;

    // 主方向光跟着当前空中主导天体走（白天跟太阳，夜晚跟月亮）
    if (night > 0.45) {
      mainLight.position.set(mx * 0.65, Math.max(28, my * 0.7), 30);
      cSunLight.setHex(0x9fc4ff);
      mainLight.intensity = 0.92;
    } else {
      mainLight.position.set(sx * 0.65, Math.max(24, sy * 0.72), 34);
      blend3(cSunLight, daySunCol, duskSunCol, daySunCol, day, dusk, night);
      mainLight.intensity = 1.62 * day + 1.32 * dusk + 0.92 * night;
    }
    mainLight.color.copy(cSunLight);

    // 建筑灯笼、海晶灯与 10 处点光源随黄昏/深夜亮起
    const nightGlowWeight = Math.min(1, night + dusk * 0.72);
    compiled.lampMaterial.emissiveIntensity = 0.22 + nightGlowWeight * 2.1;
    beaconMat.opacity = 0.32 + nightGlowWeight * 0.56;
    starMat.opacity = Math.max(0, night * 0.95 + dusk * 0.25);
    ffMat.opacity = Math.max(0, night * 0.88);

    blend3(cCloud, dayCloudCol, duskCloudCol, nightCloudCol, day, dusk, night);
    cloudMat.color.copy(cCloud);

    for (const item of nightLights) {
      const flicker = item.flicker ? 0.86 + 0.14 * Math.sin(nowSec * 7.5 + item.phase) : 1;
      item.light.intensity = item.maxIntensity * nightGlowWeight * flicker;
      if (item.sprite) {
        (item.sprite.material as THREE.SpriteMaterial).opacity = 0.72 * nightGlowWeight * flicker;
      }
    }
  }

  let flyProgress = 1;
  let targetDistance: number | null = null;
  const zoomDirection = new THREE.Vector3();
  const flyFromPos = new THREE.Vector3();
  const flyToPos = new THREE.Vector3();
  const flyFromTarget = new THREE.Vector3();
  const flyToTarget = new THREE.Vector3();
  let selectedId: string | null = null;

  function focusLandmark(id: string | null): void {
    targetDistance = null;
    rotatePanorama = !id;
    syncMotion();
    selectedId = id;
    callbacks.onHoverLandmark(null, 0, 0);
    if (!id) {
      flyFromPos.copy(camera.position);
      flyFromTarget.copy(controls.target);
      flyToPos.copy(DEFAULT_CAM_POS);
      flyToTarget.copy(DEFAULT_TARGET);
      flyProgress = 0;
      showGroundRing(null);
      callbacks.onSelectLandmark(null);
      return;
    }

    const lm = LANDMARKS.find((item) => item.id === id);
    if (!lm) return;
    flyFromPos.copy(camera.position);
    flyFromTarget.copy(controls.target);
    flyToTarget.set(...lm.coords);
    flyToPos.set(
      lm.coords[0] + lm.cameraOffset[0],
      lm.coords[1] + lm.cameraOffset[1],
      lm.coords[2] + lm.cameraOffset[2]
    );
    flyProgress = 0;
    showGroundRing(lm);
    callbacks.onSelectLandmark(lm);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let hoveredId: string | null = null;

  function updatePointer(e: PointerEvent): void {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function clearHover(): void {
    if (hoveredId) {
      hoveredId = null;
      renderer.domElement.style.cursor = 'grab';
      if (!selectedId) showGroundRing(null);
    }
    callbacks.onHoverLandmark(null, 0, 0);
  }

  function onPointerDown(e: PointerEvent): void {
    downX = e.clientX;
    downY = e.clientY;
    // 拖动接管当前视角，未完成的巡游和缩放不再把镜头拉回。
    rotatePanorama = false;
    flyProgress = 1;
    targetDistance = null;
    controls.autoRotate = false;
    clearHover();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitboxes, false);
    if (hits.length > 0) {
      const lm = hits[0].object.userData.landmark as LandmarkData;
      if (!selectedId && hoveredId !== lm.id) showGroundRing(lm);
      hoveredId = lm.id;
      renderer.domElement.style.cursor = 'pointer';
      callbacks.onHoverLandmark(lm, e.clientX, e.clientY);
    } else {
      clearHover();
    }
  }

  function onPointerUp(e: PointerEvent): void {
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (moved > 6) return;
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitboxes, false);
    if (hits.length > 0) {
      const lm = hits[0].object.userData.landmark as LandmarkData;
      focusLandmark(lm.id);
    }
  }

  function onWheel(e: WheelEvent): void {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoomBy(e.deltaY > 0 ? 5 : -5);
  }

  function zoomBy(delta: number): void {
    flyProgress = 1;
    const distance = targetDistance ?? camera.position.distanceTo(controls.target);
    targetDistance = THREE.MathUtils.clamp(distance + delta, controls.minDistance, controls.maxDistance);
  }

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointerleave', clearHover);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

  function onResize(): void {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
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

  const spawnAnchor = new THREE.Vector3(0, 12.5, 0);
  const projVec = new THREE.Vector3();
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
      currentHour = ((currentHour + diff * Math.min(1, dt * 4.5)) % 24 + 24) % 24;
    } else {
      currentHour = targetHour;
    }

    const nowSec = reduce ? 0 : now * 0.001;
    applyHourAtmosphere(currentHour, nowSec);
    if (Math.abs(currentHour - shadowHour) > 1 / 240) {
      shadowHour = currentHour;
      renderer.shadowMap.needsUpdate = true;
    }

    if (groundRing.visible) {
      const t = reduce ? 1 : Math.min(1, Math.max(0, (now - ringStart) / 360));
      const radius = ringRadius * (1 + .22 * (t - 1) ** 2 * (2.5 * t - 1));
      groundRing.scale.set(radius, radius, 1);
      ringMat.opacity = reduce ? .55 : (.45 + .25 * Math.sin(now * .004)) * Math.min(1, t * 3);
    }

    if (flyProgress < 1) {
      flyProgress = reduce ? 1 : Math.min(1, flyProgress + dt * 1.5);
      const ease = THREE.MathUtils.smootherstep(flyProgress, 0, 1);
      camera.position.lerpVectors(flyFromPos, flyToPos, ease);
      controls.target.lerpVectors(flyFromTarget, flyToTarget, ease);
    }

    if (targetDistance !== null) {
      zoomDirection.subVectors(camera.position, controls.target);
      const distance = zoomDirection.length();
      const finish = reduce || Math.abs(targetDistance - distance) < .015;
      const next = finish ? targetDistance : THREE.MathUtils.damp(distance, targetDistance, 15, dt);
      camera.position.copy(controls.target).add(zoomDirection.setLength(next));
      if (finish) targetDistance = null;
    }
    controls.update(dt);

    if (!reduce) villageAnim.windmillBlades.rotation.z -= dt * 0.65;
    for (const puff of villageAnim.smokePuffs) {
      const t = (nowSec * puff.speed + puff.phase) % 5;
      puff.mesh.position.y = puff.baseY + t;
      puff.mesh.scale.setScalar(0.55 + t * 0.12);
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

    projVec.copy(spawnAnchor).project(camera);
    const w = container.clientWidth;
    const h = container.clientHeight;
    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    const inFront = projVec.z < 1 && sx > 60 && sx < w - 60 && sy > 70 && sy < h - 90;
    callbacks.onSpawnBadgeProject(sx, sy, inFront && !selectedId);

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(animate);

  return {
    focusLandmark,
    setTimeHour,
    zoomBy,
    destroy: () => {
      cancelAnimationFrame(rafId);
      reducedMotion.removeEventListener('change', syncMotion);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', clearHover);
      renderer.domElement.removeEventListener('wheel', onWheel);
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
