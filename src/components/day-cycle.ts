import { WorldController } from '../scene/world';

export interface DayController {
  setManualHour: (hour: number, fast?: boolean) => void;
  followClock: () => void;
  getHour: () => number;
  isManual: () => boolean;
  getPhaseLabel: (hour?: number) => string;
  onChange: (cb: (hour: number, manual: boolean) => void) => void;
}

const KEYS: [number, number, number][] = [
  [-1.0, 1, 0],
  [-0.25, 1, 0],
  [-0.06, 0.85, 0],
  [0.0, 0.5, 0],
  [0.08, 0, 0],
  [0.24, 0, 0.92],
  [0.5, 0, 1],
  [1.0, 0, 1],
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getWeights(alt: number): [number, number] {
  if (alt <= KEYS[0][0]) return [KEYS[0][1], KEYS[0][2]];
  for (let i = 1; i < KEYS.length; i++) {
    if (alt <= KEYS[i][0]) {
      const a = KEYS[i - 1];
      const b = KEYS[i];
      const t = (alt - a[0]) / (b[0] - a[0]);
      return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    }
  }
  const last = KEYS[KEYS.length - 1];
  return [last[1], last[2]];
}

/**
 * 依据本地时间或时间机器驱动整站动态深浅色 (--daylight: 0% 深夜 -> 100% 白昼)
 * 并同步推进 3D 沙盘的太阳/月亮轨迹、天空渐变与夜色暖光。
 */
export function initDayCycle(world: WorldController): DayController {
  const root = document.documentElement;
  let manualHour: number | null = null;
  const listeners: ((hour: number, manual: boolean) => void)[] = [];

  const getHour = (): number => {
    if (manualHour !== null) return manualHour;
    const now = new Date();
    return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  };

  const getPhaseLabel = (hour = getHour()): string => {
    if (hour >= 5.5 && hour < 8) return '清晨 · 日出';
    if (hour >= 8 && hour < 16.8) return '晴空 · 白昼';
    if (hour >= 16.8 && hour < 19.3) return '暮色 · 黄昏';
    return '星夜 · 月明';
  };

  const apply = (fast = false) => {
    const h = getHour();
    const alt = Math.sin((Math.PI * (h - 6)) / 12);
    const [night, day] = getWeights(alt);

    root.classList.toggle('day-fast', fast);
    root.style.setProperty('--daylight', `${(day * 100).toFixed(1)}%`);
    root.setAttribute('data-daylight', '');

    const phase = night > 0.45 ? 'night' : day < 0.35 ? 'dusk' : 'day';
    document.body.dataset.phase = phase;

    world.setTimeHour(h, fast);
    listeners.forEach((fn) => fn(h, manualHour !== null));
  };

  apply(false);
  window.setInterval(() => {
    if (manualHour === null) apply(false);
  }, 30000);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && manualHour === null) apply(false);
  });

  return {
    setManualHour: (hour: number, fast = false) => {
      manualHour = ((hour % 24) + 24) % 24;
      apply(fast);
    },
    followClock: () => {
      manualHour = null;
      root.classList.remove('day-fast');
      apply(false);
    },
    getHour,
    isManual: () => manualHour !== null,
    getPhaseLabel,
    onChange: (cb) => {
      listeners.push(cb);
      cb(getHour(), manualHour !== null);
    },
  };
}
