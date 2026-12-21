import { reducedMotion } from './motion';
import type { SnowIntensity } from './settings';

interface Flake {
  x: number;
  y: number;
  size: number;
  speed: number;
  drift: number;
  phase: number;
  alpha: number;
}

const MAX_FLAKES = 92;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function makeFlake(width: number, height: number, scatterY = false): Flake {
  const big = Math.random() > 0.62;
  return {
    x: Math.random() * width,
    y: scatterY ? Math.random() * height : -8 - Math.random() * 24,
    size: big ? 4 : Math.random() > 0.45 ? 3 : 2,
    speed: (big ? 36 : 22) + Math.random() * 24,
    drift: 10 + Math.random() * 18,
    phase: Math.random() * Math.PI * 2,
    alpha: (big ? 0.8 : 0.56) + Math.random() * 0.2,
  };
}

/**
 * 2D 前景像素轻雪层：
 * - 首屏 Y=64 由 Three.js 3D 雪花承担，前景仅保持极轻微衔接；
 * - 滚入 Y=48 浅层据点时达到满密度；
 * - 深入 Y=16 红石层后随深度平滑淡出，到达 Y=-16 深板岩及以下完全停雪并挂起动画循环。
 */
export function initWinterSnow() {
  const canvas = document.createElement('canvas');
  canvas.className = 'winter-snow-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let winter = false;
  let snow: SnowIntensity = 'off';
  let width = 0;
  let height = 0;
  let surfaceFactor = 0;
  let rafId = 0;
  let lastTime = 0;
  const flakes: Flake[] = [];

  const featuresEl = document.getElementById('features');
  const recipesEl = document.getElementById('recipes');
  const timelineEl = document.getElementById('timeline');

  const computeSurfaceFactor = (): number => {
    const y = window.scrollY;
    const fTop = featuresEl?.offsetTop ?? 720;
    const rTop = recipesEl?.offsetTop ?? fTop + 700;
    const tTop = timelineEl?.offsetTop ?? rTop + 900;

    if (y >= tTop - window.innerHeight * 0.35) return 0;
    if (y < fTop - window.innerHeight * 0.85) return 0.16;
    if (y < fTop - window.innerHeight * 0.15) {
      const p = (y - (fTop - window.innerHeight * 0.85)) / (window.innerHeight * 0.7);
      return 0.16 + 0.84 * clamp(p, 0, 1);
    }
    const fadeStart = rTop - window.innerHeight * 0.25;
    const fadeEnd = tTop - window.innerHeight * 0.35;
    if (y <= fadeStart) return 1;
    return clamp(1 - (y - fadeStart) / Math.max(1, fadeEnd - fadeStart), 0, 1);
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!flakes.length) {
      for (let i = 0; i < MAX_FLAKES; i++) flakes.push(makeFlake(width, height, true));
    }
  };

  const activeCount = (): number => (snow === 'heavy' ? 92 : snow === 'light' ? 42 : 0);

  const stop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    ctx?.clearRect(0, 0, width, height);
    canvas.style.opacity = '0';
  };

  const drawStaticFrame = () => {
    if (!ctx) return;
    const count = activeCount();
    ctx.clearRect(0, 0, width, height);
    canvas.style.opacity = surfaceFactor.toFixed(3);
    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      ctx.fillStyle = `rgba(244, 251, 255, ${(f.alpha * surfaceFactor).toFixed(3)})`;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
    }
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!ctx || !winter || snow === 'off' || surfaceFactor <= 0.01 || document.hidden) {
      stop();
      return;
    }
    const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
    lastTime = now;
    const count = activeCount();
    const speedScale = snow === 'heavy' ? 1.38 : 1;
    const wind = snow === 'heavy' ? 1.45 : 1;
    const sec = now * 0.001;

    ctx.clearRect(0, 0, width, height);
    canvas.style.opacity = surfaceFactor.toFixed(3);
    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      if (!reducedMotion.matches) {
        f.y += f.speed * speedScale * dt;
        f.x += Math.sin(sec * 0.85 + f.phase) * f.drift * wind * dt + (snow === 'heavy' ? 16 : 6) * dt;
        if (f.y > height + 8) {
          Object.assign(f, makeFlake(width, height, false));
        }
        if (f.x > width + 8) f.x = -8;
        else if (f.x < -8) f.x = width + 8;
      }
      ctx.fillStyle = `rgba(244, 251, 255, ${(f.alpha * surfaceFactor).toFixed(3)})`;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
    }

    if (!reducedMotion.matches) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const sync = () => {
    surfaceFactor = computeSurfaceFactor();
    if (!winter || snow === 'off' || surfaceFactor <= 0.01 || document.hidden) {
      stop();
      return;
    }
    if (reducedMotion.matches) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      drawStaticFrame();
      return;
    }
    if (!rafId) {
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', sync, { passive: true });
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);

  return {
    update(nextWinter: boolean, nextSnow: SnowIntensity) {
      winter = nextWinter;
      snow = nextSnow;
      sync();
    },
    destroy() {
      stop();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', sync);
      document.removeEventListener('visibilitychange', sync);
      reducedMotion.removeEventListener('change', sync);
      canvas.remove();
    },
  };
}
