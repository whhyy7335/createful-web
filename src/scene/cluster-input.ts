import * as THREE from 'three';
import { ISLANDS } from '../data/islands';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const minTarget = new THREE.Vector3(-145, -8, -125);
const maxTarget = new THREE.Vector3(145, ISLANDS.hub.height, 125);
const offset = new THREE.Vector3();

// 平移越界时同步修正相机，避免焦点撞到边缘后画面继续倾斜。
export function constrainOrbit(camera: THREE.PerspectiveCamera, controls: OrbitControls) {
  offset.subVectors(camera.position, controls.target);
  controls.target.clamp(minTarget, maxTarget);
  camera.position.addVectors(controls.target, offset);
  if (camera.position.y < 6) {
    camera.position.y = 6;
    camera.lookAt(controls.target);
  }
}

type Gesture = 'pending' | 'page' | 'drag' | 'multi';
type Hooks = {
  takeOver: () => void;
  clearHover: () => void;
  tap: (x: number, y: number) => void;
  zoom: (delta: number) => void;
};

export function bindClusterInput(canvas: HTMLCanvasElement, controls: OrbitControls, hooks: Hooks) {
  controls.enableZoom = true;
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  canvas.style.touchAction = 'pan-y';

  const pointers = new Set<number>();
  let startX = 0;
  let startY = 0;
  let gesture: Gesture = 'pending';
  const tolerance = (e: PointerEvent) => (e.pointerType === 'touch' ? 14 : 6);

  function down(e: PointerEvent) {
    pointers.add(e.pointerId);
    hooks.clearHover();
    if (pointers.size > 1 || !e.isPrimary) {
      gesture = 'multi';
      hooks.takeOver();
      return;
    }
    startX = e.clientX;
    startY = e.clientY;
    gesture = 'pending';
  }

  function move(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    if (gesture === 'multi') {
      // 双指操作后，剩下的一指不能变成旋转或误点。
      if (pointers.size < 2) e.stopImmediatePropagation();
      return;
    }
    if (gesture === 'pending') {
      const dx = Math.abs(e.clientX - startX);
      const dy = Math.abs(e.clientY - startY);
      if (Math.hypot(dx, dy) > tolerance(e)) {
        gesture = e.pointerType === 'touch' && dy >= dx ? 'page' : 'drag';
        if (gesture === 'drag') hooks.takeOver();
      }
    }
    // 只拦截控件的旋转处理，不取消浏览器的默认竖向滚动。
    if (gesture !== 'drag') e.stopImmediatePropagation();
  }

  function up(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return;
    if (gesture !== 'pending' || e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) <= tolerance(e)) hooks.tap(startX, startY);
  }
  function cancel(e: PointerEvent) {
    if (pointers.delete(e.pointerId)) gesture = 'multi';
  }

  function touch(e: TouchEvent) {
    if (e.targetTouches.length >= 2 && e.cancelable) e.preventDefault();
  }

  function wheel(e: WheelEvent) {
    // OrbitControls 启用捏合后也会监听滚轮。只将组合键滚轮交给相机。
    e.stopImmediatePropagation();
    if ((!e.ctrlKey && !e.metaKey) || !e.deltaY) return;
    e.preventDefault();
    hooks.zoom(e.deltaY > 0 ? 5 : -5);
  }
  const lifetime = new AbortController();
  const input = { capture: true, signal: lifetime.signal };
  canvas.addEventListener('pointerdown', down, input);
  canvas.addEventListener('pointermove', move, input);
  canvas.addEventListener('pointerup', up, input);
  canvas.addEventListener('pointercancel', cancel, input);
  canvas.addEventListener('lostpointercapture', cancel, input);
  canvas.addEventListener('touchstart', touch, { ...input, passive: false });
  canvas.addEventListener('touchmove', touch, { ...input, passive: false });
  canvas.addEventListener('wheel', wheel, { ...input, passive: false });
  return () => lifetime.abort();
}
