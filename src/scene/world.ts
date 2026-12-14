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
  getTotalBlocks: () => number;
  destroy: () => void;
}

interface WorldCallbacks {
  onHoverLandmark: (landmark: LandmarkData | null, screenX: number, screenY: number) => void;
  onSelectLandmark: (landmark: LandmarkData | null) => void;
  onSpawnBadgeProject: (x: number, y: number, visible: boolean) => void;
  onPhaseChange?: (phase: DayPhase) => void;
}

const DEFAULT_CAM_POS = new THREE.Vector3(38, 30, 44);
const DEFAULT_TARGET = new THREE.Vector3(0, 4, 0);

/**
 * 依据当前本地小时给出默认昼夜阶段，与旧版时间感保持一致。
 */
export function getInitialDayPhase(): DayPhase {
  const h = new Date().getHours();
  if (h >= 19 || h < 6) return 'night';
  if (h >= 17 || h === 6) return 'dusk';
  return 'day';
}

export function createVoxelWorld(
  container: HTMLElement,
  callbacks: WorldCallbacks
): WorldController {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 360);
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
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(DEFAULT_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  // 不劫持默认鼠标滚轮，避免阻碍页面往下滑入地层；缩放由 +/- 按钮或 Ctrl+滚轮控制
  controls.enableZoom = false;
  controls.minDistance = 16;
  controls.maxDistance = 105;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.28;

  // 环境光照系统
  const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x3b4d33, 0.9);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.5);
  sunLight.position.set(45, 65, 32);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 180;
  const d = 62;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // 搭建主城 + 周围最新平原村庄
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
    opacity: 0.48,
    depthWrite: false,
  });
  const beaconBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 68, 0.42), beaconMat);
  beaconBeam.position.set(0, 35, 0);
  scene.add(beaconBeam);

  // 方块云朵
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 10; i++) {
    const cloud = new THREE.Mesh(
      new THREE.BoxGeometry(8 + (i % 3) * 4, 1.2, 5 + (i % 2) * 3),
      cloudMat
    );
    const angle = (i / 10) * Math.PI * 2;
    const rad = 34 + (i % 3) * 14;
    cloud.position.set(Math.cos(angle) * rad, 38 + (i % 3) * 3, Math.sin(angle) * rad);
    cloud.userData = { speed: 0.35 + (i % 3) * 0.15, offset: i * 1.7 };
    cloudGroup.add(cloud);
  }
  scene.add(cloudGroup);

  // 夜晚星空点
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 135;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 10;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // 聚落/地标交互隐形碰撞盒 + 悬浮高亮描边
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

  // 3D 悬停/选中金色高亮外框
  const highlightEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 })
  );
  highlightEdges.visible = false;
  scene.add(highlightEdges);

  // 昼夜色彩主题配置
  const phaseConfigs: Record<
    DayPhase,
    {
      sky: number;
      fogDensity: number;
      hemiSky: number;
      hemiGround: number;
      hemiInt: number;
      sunColor: number;
      sunInt: number;
      lampEmissive: number;
      beaconOpacity: number;
      starOpacity: number;
    }
  > = {
    day: {
      sky: 0x87c8f2,
      fogDensity: 0.0042,
      hemiSky: 0xdff2ff,
      hemiGround: 0x3b4d33,
      hemiInt: 1.0,
      sunColor: 0xfff6dc,
      sunInt: 1.55,
      lampEmissive: 0.25,
      beaconOpacity: 0.36,
      starOpacity: 0,
    },
    dusk: {
      sky: 0xd67c52,
      fogDensity: 0.0052,
      hemiSky: 0xffb38a,
      hemiGround: 0x2a2330,
      hemiInt: 0.72,
      sunColor: 0xff8a3d,
      sunInt: 1.3,
      lampEmissive: 1.35,
      beaconOpacity: 0.65,
      starOpacity: 0.35,
    },
    night: {
      sky: 0x0b1224,
      fogDensity: 0.0058,
      hemiSky: 0x3a528a,
      hemiGround: 0x0b101a,
      hemiInt: 0.45,
      sunColor: 0x8ab4ff,
      sunInt: 0.55,
      lampEmissive: 2.1,
      beaconOpacity: 0.85,
      starOpacity: 0.92,
    },
  };

  let currentPhase: DayPhase = getInitialDayPhase();
  scene.background = new THREE.Color(phaseConfigs[currentPhase].sky);
  scene.fog = new THREE.FogExp2(phaseConfigs[currentPhase].sky, phaseConfigs[currentPhase].fogDensity);

  function applyPhase(phase: DayPhase): void {
    currentPhase = phase;
    const cfg = phaseConfigs[phase];
    scene.background = new THREE.Color(cfg.sky);
    (scene.fog as THREE.FogExp2).color.setHex(cfg.sky);
    (scene.fog as THREE.FogExp2).density = cfg.fogDensity;
    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiInt;
    sunLight.color.setHex(cfg.sunColor);
    sunLight.intensity = cfg.sunInt;
    compiled.lampMaterial.emissiveIntensity = cfg.lampEmissive;
    beaconMat.opacity = cfg.beaconOpacity;
    starMat.opacity = cfg.starOpacity;
    cloudMat.color.setHex(phase === 'night' ? 0x2c3b5e : phase === 'dusk' ? 0xffcaa6 : 0xffffff);
    callbacks.onPhaseChange?.(phase);
  }
  applyPhase(currentPhase);

  // 相机平滑飞向目标状态
  let flyProgress = 1;
  const flyFromPos = new THREE.Vector3();
  const flyToPos = new THREE.Vector3();
  const flyFromTarget = new THREE.Vector3();
  const flyToTarget = new THREE.Vector3();
  let selectedId: string | null = null;

  function focusLandmark(id: string | null): void {
    selectedId = id;
    if (!id) {
      flyFromPos.copy(camera.position);
      flyFromTarget.copy(controls.target);
      flyToPos.copy(DEFAULT_CAM_POS);
      flyToTarget.copy(DEFAULT_TARGET);
      flyProgress = 0;
      controls.autoRotate = true;
      highlightEdges.visible = false;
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
    highlightEdges.position.set(...lm.hitbox.center);
    highlightEdges.scale.set(...lm.hitbox.size);
    highlightEdges.visible = true;
    callbacks.onSelectLandmark(lm);
  }

  // 射线检测：悬停提示与点击聚焦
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

  function onPointerDown(e: PointerEvent): void {
    downX = e.clientX;
    downY = e.clientY;
    controls.autoRotate = false;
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
      if (!selectedId) {
        highlightEdges.position.set(...lm.hitbox.center);
        highlightEdges.scale.set(...lm.hitbox.size);
        highlightEdges.visible = true;
      }
      callbacks.onHoverLandmark(lm, e.clientX, e.clientY);
    } else {
      if (hoveredId) {
        hoveredId = null;
        renderer.domElement.style.cursor = 'grab';
        if (!selectedId) highlightEdges.visible = false;
        callbacks.onHoverLandmark(null, e.clientX, e.clientY);
      }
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

  // 允许 Ctrl + 滚轮缩放，普通滚轮留给浏览器自然下潜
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

  function onPointerLeave(): void {
    if (hoveredId) {
      hoveredId = null;
      renderer.domElement.style.cursor = 'grab';
      if (!selectedId) highlightEdges.visible = false;
      callbacks.onHoverLandmark(null, 0, 0);
    }
  }

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

  // 窗口自适应
  function onResize(): void {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  // 视口外自动暂停渲染，保障滚入地下矿洞后 0 GPU 占用
  let isVisible = true;
  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.02 }
  );
  observer.observe(container);

  const spawnAnchor = new THREE.Vector3(0, 12, 0);
  const projVec = new THREE.Vector3();
  let rafId = 0;
  let lastTime = performance.now();

  function animate(now: number): void {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!isVisible) return;

    if (flyProgress < 1) {
      flyProgress = Math.min(1, flyProgress + dt * 1.45);
      const ease = 1 - Math.pow(1 - flyProgress, 3);
      camera.position.lerpVectors(flyFromPos, flyToPos, ease);
      controls.target.lerpVectors(flyFromTarget, flyToTarget, ease);
    }

    controls.update();

    // 风车转动
    villageAnim.windmillBlades.rotation.z -= dt * 0.65;

    // 铁匠铺烟囱方块烟尘上升
    for (const puff of villageAnim.smokePuffs) {
      const t = ((now / 1000) * puff.speed + puff.phase) % 5;
      puff.mesh.position.y = puff.baseY + t;
      puff.mesh.scale.setScalar(0.55 + t * 0.12);
    }

    // 云朵缓慢漂流
    for (const child of cloudGroup.children) {
      const { speed, offset } = child.userData as { speed: number; offset: number };
      child.position.x += Math.sin(now * 0.00015 + offset) * speed * dt;
    }

    // 投影主城中央上方状态牌的 2D 坐标
    projVec.copy(spawnAnchor).project(camera);
    const w = container.clientWidth;
    const h = container.clientHeight;
    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    const inFront = projVec.z < 1 && sx > 40 && sx < w - 40 && sy > 60 && sy < h - 90;
    callbacks.onSpawnBadgeProject(sx, sy, inFront && !selectedId);

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(animate);

  return {
    focusLandmark,
    setDayPhase: applyPhase,
    getDayPhase: () => currentPhase,
    zoomBy,
    getTotalBlocks: () => compiled.totalBlocks,
    destroy: () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('wheel', onWheel);
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
