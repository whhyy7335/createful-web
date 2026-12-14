import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LANDMARKS, LandmarkData } from '../data/settlements';
import { VoxelBuilder } from './voxel-builder';
import { buildMainCity } from './main-city';
import { buildSurroundingVillages, AnimatedVillageParts } from './villages';

export type DayPhase = 'day' | 'dusk' | 'night';

export interface WorldController {
  focusLandmark: (id: string | null) => void;
  setDayPhase: (phase: DayPhase) => void;
  getDayPhase: () => DayPhase;
  zoomBy: (delta: number) => void;
  destroy: () => void;
}

interface WorldCallbacks {
  onHoverLandmark: (landmark: LandmarkData | null, clientX: number, clientY: number) => void;
  onSelectLandmark: (landmark: LandmarkData | null) => void;
  onSpawnBadgeProject: (x: number, y: number, visible: boolean) => void;
  onPhaseChange?: (phase: DayPhase) => void;
}

const DEFAULT_CAM_POS = new THREE.Vector3(36, 29, 45);
const DEFAULT_TARGET = new THREE.Vector3(-6, 3.5, 2);

interface PhaseTheme {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fogDensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiInt: number;
  sunColor: THREE.Color;
  sunInt: number;
  sunPos: THREE.Vector3;
  lampEmissive: number;
  beaconOpacity: number;
  starOpacity: number;
  cloudColor: THREE.Color;
}

const THEMES: Record<DayPhase, PhaseTheme> = {
  day: {
    skyTop: new THREE.Color(0x529ee0),
    skyHorizon: new THREE.Color(0xf6ecd8),
    fogDensity: 0.0036,
    hemiSky: new THREE.Color(0xe6f4ff),
    hemiGround: new THREE.Color(0x566147),
    hemiInt: 1.05,
    sunColor: new THREE.Color(0xfff5dc),
    sunInt: 1.65,
    sunPos: new THREE.Vector3(48, 68, 34),
    lampEmissive: 0.22,
    beaconOpacity: 0.34,
    starOpacity: 0,
    cloudColor: new THREE.Color(0xffffff),
  },
  dusk: {
    skyTop: new THREE.Color(0x3a476e),
    skyHorizon: new THREE.Color(0xea9363),
    fogDensity: 0.0046,
    hemiSky: new THREE.Color(0xffb58a),
    hemiGround: new THREE.Color(0x302633),
    hemiInt: 0.78,
    sunColor: new THREE.Color(0xff8e47),
    sunInt: 1.38,
    sunPos: new THREE.Vector3(-62, 24, 38),
    lampEmissive: 1.45,
    beaconOpacity: 0.65,
    starOpacity: 0.35,
    cloudColor: new THREE.Color(0xffcfa8),
  },
  night: {
    skyTop: new THREE.Color(0x090f20),
    skyHorizon: new THREE.Color(0x1b2742),
    fogDensity: 0.0052,
    hemiSky: new THREE.Color(0x415b99),
    hemiGround: new THREE.Color(0x0c111c),
    hemiInt: 0.5,
    sunColor: new THREE.Color(0x8cb8ff),
    sunInt: 0.62,
    sunPos: new THREE.Vector3(-35, 55, -40),
    lampEmissive: 2.15,
    beaconOpacity: 0.85,
    starOpacity: 0.92,
    cloudColor: new THREE.Color(0x2a395c),
  },
};

export function createVoxelWorld(
  container: HTMLElement,
  callbacks: WorldCallbacks
): WorldController {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(41, width / height, 0.5, 380);
  camera.position.copy(DEFAULT_CAM_POS);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(DEFAULT_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.enableZoom = false; // 滚轮自然下滑进地层，缩放用 +/- 或 Ctrl+滚轮
  controls.minDistance = 16;
  controls.maxDistance = 105;
  controls.minPolarAngle = 0.24;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.24;

  // 默认采用暖阳白昼开场，一眼看清主城与村庄建筑细节
  let targetPhase: DayPhase = 'day';
  const curTheme = {
    skyTop: THEMES.day.skyTop.clone(),
    skyHorizon: THEMES.day.skyHorizon.clone(),
    fogDensity: THEMES.day.fogDensity,
    hemiSky: THEMES.day.hemiSky.clone(),
    hemiGround: THEMES.day.hemiGround.clone(),
    hemiInt: THEMES.day.hemiInt,
    sunColor: THEMES.day.sunColor.clone(),
    sunInt: THEMES.day.sunInt,
    sunPos: THEMES.day.sunPos.clone(),
    lampEmissive: THEMES.day.lampEmissive,
    beaconOpacity: THEMES.day.beaconOpacity,
    starOpacity: THEMES.day.starOpacity,
    cloudColor: THEMES.day.cloudColor.clone(),
  };

  scene.fog = new THREE.FogExp2(curTheme.skyHorizon.getHex(), curTheme.fogDensity);

  // 程序化渐变天空穹顶（天顶到地平线的柔和渐变）
  const skyUniforms = {
    uTopColor: { value: curTheme.skyTop },
    uHorizonColor: { value: curTheme.skyHorizon },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(220, 24, 16),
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

  // 光照系统
  const hemiLight = new THREE.HemisphereLight(curTheme.hemiSky, curTheme.hemiGround, curTheme.hemiInt);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(curTheme.sunColor, curTheme.sunInt);
  sunLight.position.copy(curTheme.sunPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 185;
  const d = 64;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // 搭建主城 + 外围最新平原村庄
  const vb = new VoxelBuilder();
  buildMainCity(vb);
  const villageAnim: AnimatedVillageParts = buildSurroundingVillages(vb);
  const compiled = vb.compile();
  scene.add(compiled.group);
  scene.add(villageAnim.windmillBlades);
  for (const puff of villageAnim.smokePuffs) {
    scene.add(puff.mesh);
  }

  // 主城中央信标光柱
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xe6faff,
    transparent: true,
    opacity: curTheme.beaconOpacity,
    depthWrite: false,
  });
  const beaconBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 68, 0.42), beaconMat);
  beaconBeam.position.set(0, 35, 0);
  scene.add(beaconBeam);

  // 柔和方块云朵
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: curTheme.cloudColor,
    roughness: 1,
    transparent: true,
    opacity: 0.88,
  });
  for (let i = 0; i < 10; i++) {
    const cloud = new THREE.Mesh(
      new THREE.BoxGeometry(9 + (i % 3) * 4, 1.1, 5 + (i % 2) * 3),
      cloudMat
    );
    const angle = (i / 10) * Math.PI * 2;
    const rad = 36 + (i % 3) * 14;
    cloud.position.set(Math.cos(angle) * rad, 38 + (i % 3) * 3, Math.sin(angle) * rad);
    cloud.userData = { speed: 0.3 + (i % 3) * 0.14, offset: i * 1.7 };
    cloudGroup.add(cloud);
  }
  scene.add(cloudGroup);

  // 夜晚星空
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 145;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 12;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.15, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // 聚落/地标碰撞盒（隐形） + 柔和地面指示圆环（替代生硬线框）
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

  function showGroundRing(lm: LandmarkData | null): void {
    if (!lm) {
      groundRing.visible = false;
      return;
    }
    const radius = Math.max(lm.hitbox.size[0], lm.hitbox.size[2]) * 0.56;
    groundRing.position.set(lm.coords[0], 0.62, lm.coords[2]);
    groundRing.scale.set(radius, radius, 1);
    groundRing.visible = true;
  }

  function setDayPhase(phase: DayPhase): void {
    targetPhase = phase;
    callbacks.onPhaseChange?.(phase);
  }
  setDayPhase('day');

  // 平滑镜头飞向
  let flyProgress = 1;
  const flyFromPos = new THREE.Vector3();
  const flyToPos = new THREE.Vector3();
  const flyFromTarget = new THREE.Vector3();
  const flyToTarget = new THREE.Vector3();
  let selectedId: string | null = null;

  function focusLandmark(id: string | null): void {
    selectedId = id;
    callbacks.onHoverLandmark(null, 0, 0);
    if (!id) {
      flyFromPos.copy(camera.position);
      flyFromTarget.copy(controls.target);
      flyToPos.copy(DEFAULT_CAM_POS);
      flyToTarget.copy(DEFAULT_TARGET);
      flyProgress = 0;
      controls.autoRotate = true;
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
    controls.autoRotate = false;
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
    controls.autoRotate = false;
    clearHover();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return;
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitboxes, false);
    if (hits.length > 0) {
      const lm = hits[0].object.userData.landmark as LandmarkData;
      hoveredId = lm.id;
      renderer.domElement.style.cursor = 'pointer';
      if (!selectedId) showGroundRing(lm);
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
    const dir = new THREE.Vector3().subVectors(camera.position, controls.target);
    const dist = THREE.MathUtils.clamp(dir.length() + delta, controls.minDistance, controls.maxDistance);
    dir.normalize().multiplyScalar(dist);
    camera.position.copy(controls.target).add(dir);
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

    // 丝滑昼夜状态插值（约 0.8s 顺滑过渡）
    const goal = THEMES[targetPhase];
    const alpha = Math.min(1, dt * 3.6);
    curTheme.skyTop.lerp(goal.skyTop, alpha);
    curTheme.skyHorizon.lerp(goal.skyHorizon, alpha);
    curTheme.fogDensity = THREE.MathUtils.lerp(curTheme.fogDensity, goal.fogDensity, alpha);
    curTheme.hemiSky.lerp(goal.hemiSky, alpha);
    curTheme.hemiGround.lerp(goal.hemiGround, alpha);
    curTheme.hemiInt = THREE.MathUtils.lerp(curTheme.hemiInt, goal.hemiInt, alpha);
    curTheme.sunColor.lerp(goal.sunColor, alpha);
    curTheme.sunInt = THREE.MathUtils.lerp(curTheme.sunInt, goal.sunInt, alpha);
    curTheme.sunPos.lerp(goal.sunPos, alpha);
    curTheme.lampEmissive = THREE.MathUtils.lerp(curTheme.lampEmissive, goal.lampEmissive, alpha);
    curTheme.beaconOpacity = THREE.MathUtils.lerp(curTheme.beaconOpacity, goal.beaconOpacity, alpha);
    curTheme.starOpacity = THREE.MathUtils.lerp(curTheme.starOpacity, goal.starOpacity, alpha);
    curTheme.cloudColor.lerp(goal.cloudColor, alpha);

    (scene.fog as THREE.FogExp2).color.copy(curTheme.skyHorizon);
    (scene.fog as THREE.FogExp2).density = curTheme.fogDensity;
    hemiLight.color.copy(curTheme.hemiSky);
    hemiLight.groundColor.copy(curTheme.hemiGround);
    hemiLight.intensity = curTheme.hemiInt;
    sunLight.color.copy(curTheme.sunColor);
    sunLight.intensity = curTheme.sunInt;
    sunLight.position.copy(curTheme.sunPos);
    compiled.lampMaterial.emissiveIntensity = curTheme.lampEmissive;
    beaconMat.opacity = curTheme.beaconOpacity;
    starMat.opacity = curTheme.starOpacity;
    cloudMat.color.copy(curTheme.cloudColor);

    if (groundRing.visible) {
      ringMat.opacity = 0.45 + 0.25 * Math.sin(now * 0.004);
    }

    if (flyProgress < 1) {
      flyProgress = Math.min(1, flyProgress + dt * 1.35);
      const ease = 1 - Math.pow(1 - flyProgress, 3);
      camera.position.lerpVectors(flyFromPos, flyToPos, ease);
      controls.target.lerpVectors(flyFromTarget, flyToTarget, ease);
    }

    controls.update();

    villageAnim.windmillBlades.rotation.z -= dt * 0.65;
    for (const puff of villageAnim.smokePuffs) {
      const t = ((now / 1000) * puff.speed + puff.phase) % 5;
      puff.mesh.position.y = puff.baseY + t;
      puff.mesh.scale.setScalar(0.55 + t * 0.12);
    }
    for (const child of cloudGroup.children) {
      const { speed, offset } = child.userData as { speed: number; offset: number };
      child.position.x += Math.sin(now * 0.00015 + offset) * speed * dt;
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
    setDayPhase,
    getDayPhase: () => targetPhase,
    zoomBy,
    destroy: () => {
      cancelAnimationFrame(rafId);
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
