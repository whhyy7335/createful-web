interface FaceSpec {
  cls: string;
  base: [number, number];
  hat: [number, number];
  shade: number; // 明暗系数，制造天然 3D 体素边角感，确保全黑皮肤也轮廓清晰
}

// MC 64×64 标准皮肤头部展开 UV 坐标
const FACES: FaceSpec[] = [
  { cls: 'face--front', base: [8, 8], hat: [40, 8], shade: 1.0 },
  { cls: 'face--back', base: [24, 8], hat: [56, 8], shade: 0.72 },
  { cls: 'face--right', base: [0, 8], hat: [32, 8], shade: 0.85 },
  { cls: 'face--left', base: [16, 8], hat: [48, 8], shade: 0.85 },
  { cls: 'face--top', base: [8, 0], hat: [40, 0], shade: 1.08 },
  { cls: 'face--bottom', base: [16, 0], hat: [48, 0], shade: 0.6 },
];

function renderFaceDataUrl(img: HTMLImageElement, spec: FaceSpec): string {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // 绘制皮肤基础头部面 + 帽子层
  ctx.drawImage(img, spec.base[0], spec.base[1], 8, 8, 0, 0, 64, 64);
  ctx.drawImage(img, spec.hat[0], spec.hat[1], 8, 8, 0, 0, 64, 64);

  // 加微弱高光内框与体素明暗，保证像理塘全黑皮肤一样有清晰的立体像素质感
  if (spec.shade < 1) {
    ctx.fillStyle = `rgba(0, 0, 0, ${(1 - spec.shade).toFixed(2)})`;
    ctx.fillRect(0, 0, 64, 64);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 64, 64);

  return cv.toDataURL();
}

/**
 * 纯 CSS 3D 像素管理员头像方盒：
 * 1. 自动裁切 6 个面 + 帽子层，彻底解决平面裁切全黑/糊边问题；
 * 2. 鼠标移动时三位管理员的 3D 脑袋会微微跟随转向看你。
 */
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
        const url = renderFaceDataUrl(img, spec);
        faceEl.style.backgroundImage = `url("${url}")`;
      });
    };
    img.src = src;
  });

  // 鼠标追踪轻微转头（在减弱动画偏好下关闭）
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let raf = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        cubes.forEach((cube) => {
          const rect = cube.getBoundingClientRect();
          if (rect.bottom < 0 || rect.top > window.innerHeight) return;
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 360));
          const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 320));
          const rotY = (-16 + dx * 24).toFixed(1);
          const rotX = (10 - dy * 18).toFixed(1);
          cube.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
        });
      });
    },
    { passive: true }
  );
}
