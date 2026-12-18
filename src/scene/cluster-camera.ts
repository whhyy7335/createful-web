import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ISLANDS, type Destination } from '../data/islands';

export interface Shot {
  eye: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

export function frameIsland(id: Destination, aspect: number, width: number): Shot {
  const portrait = aspect < 0.9;
  if (id === 'overview') {
    // 预留上方导航、两侧半径与远近透视差，窄屏以横向边界为准。
    const range = Math.max(303, 333 / aspect + 74);
    const pitch = portrait ? 1.09 : 0.66;
    const look = new THREE.Vector3(0, portrait ? 6 : 3, 6);
    const eye = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(range).add(look);
    return { eye, look, fov: 46 };
  }
  const island = ISLANDS[id];
  const isHub = id === 'hub';
  const r = island.radius;
  const distance = r * Math.max(isHub ? 3.25 : 3.53, 2.94 / aspect);
  const angle = { hub: 1.49, survival2: 0.46, oneblock: 0.71, minigames: 0.34, villager: 0.5 }[id];
  const pitch = portrait ? 0.5 : isHub ? 0.335 : 0.417;
  const look = new THREE.Vector3(...island.origin);
  look.y += isHub && width <= 640 ? distance * 0.107 : isHub ? 5.5 : 3.2;
  if (isHub && width > 900) look.z += 12;
  const eye = new THREE.Vector3().setFromSphericalCoords(distance, Math.PI / 2 - pitch, angle).add(look);
  return { eye, look, fov: 41 };
}

function arc(start: THREE.Vector3, end: THREE.Vector3, rise: number) {
  const a = start.clone().lerp(end, 0.2);
  const b = start.clone().lerp(end, 0.8);
  a.y += rise;
  b.y += rise;
  return new THREE.CubicBezierCurve3(start, a, b, end);
}

export function createFlights(camera: THREE.PerspectiveCamera, controls: OrbitControls) {
  const nowShot = (): Shot => ({
    eye: camera.position.clone(),
    look: controls.target.clone(),
    fov: camera.fov,
  });
  const setFov = (fov: number) => {
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };
  const leg = (a: Shot, b: Shot, rise: number) => ({
    eye: arc(a.eye, b.eye, rise),
    look: arc(a.look, b.look, 0),
    from: a.fov,
    to: b.fov,
  });
  let path: ReturnType<typeof leg>[] = [];
  let start = 0,
    duration = 0;
  const apply = (s: Shot) => {
    camera.position.copy(s.eye);
    controls.target.copy(s.look);
    setFov(s.fov);
    camera.lookAt(s.look);
  };
  return {
    get active() {
      return path.length > 0;
    },
    cancel() {
      path = [];
    },
    move(to: Shot, ms: number, via?: Shot) {
      const from = nowShot();
      path = [];
      if (ms <= 0) {
        apply(to);
        return;
      }
      // 清除上次拖动残留的阻尼，以当前帧为新的起点。
      const damp = controls.enableDamping;
      controls.autoRotate = false;
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = damp;
      apply(from);
      start = performance.now();
      duration = ms;
      path = via ? [leg(from, via, 24), leg(via, to, 24)] : [leg(from, to, ms >= 800 ? 14 : 2)];
    },
    step(now: number, reduce: boolean) {
      if (!path.length) return 1;
      const t = reduce ? 1 : THREE.MathUtils.clamp((now - start) / duration, 0, 1);
      const second = path.length === 2 && t >= 0.42;
      const part = path[second ? 1 : 0];
      const ratio = path.length === 1 ? t : second ? (t - 0.42) / 0.58 : t / 0.42;
      const eased = THREE.MathUtils.smoothstep(ratio, 0, 1);
      part.eye.getPoint(eased, camera.position);
      part.look.getPoint(eased, controls.target);
      setFov(THREE.MathUtils.lerp(part.from, part.to, eased));
      camera.lookAt(controls.target);
      if (t === 1) path = [];
      return t;
    },
  };
}
