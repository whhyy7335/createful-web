import { reducedMotion } from './motion';

interface FaceSpec {
  cls: string;
  base: [number, number];
  hat: [number, number];
  shade: number;
}

const FACES: FaceSpec[] = [
  { cls: 'face--front', base: [8, 8], hat: [40, 8], shade: 1.0 },
  { cls: 'face--back', base: [24, 8], hat: [56, 8], shade: 0.72 },
  { cls: 'face--right', base: [0, 8], hat: [32, 8], shade: 0.85 },
  { cls: 'face--left', base: [16, 8], hat: [48, 8], shade: 0.85 },
  { cls: 'face--top', base: [8, 0], hat: [40, 0], shade: 1.06 },
  { cls: 'face--bottom', base: [16, 0], hat: [48, 0], shade: 0.6 },
];

function renderFaceDataUrl(img: HTMLImageElement, spec: FaceSpec): string {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  ctx.drawImage(img, spec.base[0], spec.base[1], 8, 8, 0, 0, 64, 64);
  ctx.drawImage(img, spec.hat[0], spec.hat[1], 8, 8, 0, 0, 64, 64);

  if (spec.shade < 1) {
    ctx.fillStyle = `rgba(0, 0, 0, ${(1 - spec.shade).toFixed(2)})`;
    ctx.fillRect(0, 0, 64, 64);
  }
  // 极浅的像素边角高光，既保持方块立体轮廓，又不显得生硬
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 64, 64);

  return cv.toDataURL();
}

export function initSkinCubes(): void {
  const cubes = Array.from(document.querySelectorAll<HTMLElement>('.skin-cube[data-skin]'));
  if (!cubes.length) return;

  cubes.forEach((cube) => {
    const src = cube.dataset.skin;
    if (!src) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      FACES.forEach((spec) => {
        const faceEl = cube.querySelector<HTMLElement>(`.${spec.cls}`);
        if (!faceEl) return;
        faceEl.style.backgroundImage = `url("${renderFaceDataUrl(img, spec)}")`;
      });
    };
    img.src = src;
  });

  let raf = 0;
  const reset = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    for (const cube of cubes) cube.style.removeProperty('transform');
  };
  reducedMotion.addEventListener('change', reset);
  document.documentElement.addEventListener('pointerleave', reset);
  window.addEventListener(
    'pointermove',
    (e) => {
      if (reducedMotion.matches || e.pointerType !== 'mouse' || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        cubes.forEach((cube) => {
          const rect = cube.getBoundingClientRect();
          if (rect.bottom < 0 || rect.top > window.innerHeight) return;
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 360));
          const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 320));
          const rotY = (-14 + dx * 22).toFixed(1);
          const rotX = (9 - dy * 16).toFixed(1);
          cube.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
        });
      });
    },
    { passive: true }
  );
}
