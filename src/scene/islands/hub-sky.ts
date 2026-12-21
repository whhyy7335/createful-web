import { PALETTE as P } from '../main-city';
import type { VoxelBuilder } from '../voxel-builder';

// 俯视图中蓝玻璃分六层向内收，顶心是一圈切掉四角的品红玻璃。
const floor = 38;
const glass = 0x609fea;
const tiers = [7.35, 7.35, 7.35, 6.55, 5.55, 4.6, 3.65];

export function buildDome(v: VoxelBuilder) {
  for (let x = -7; x <= 7; x++)
    for (let z = -7; z <= 7; z++) {
      const d = Math.hypot(x, z);
      if (d > tiers[0]) continue;
      const a = Math.abs(x),
        b = Math.abs(z);
      if (a <= 1 && b <= 1) {
        if (!a && !b) v.set(x, floor, z, 0xafffff, 'glass');
        else v.set(x, floor, z, a === b ? 0x4fe1ee : 0xffce32);
      } else if (a === b) v.set(x, floor, z, P.seaLantern, 'lamp');
      else v.set(x, floor, z, P.oakPlank, 'plank');

      for (let level = 1; level < tiers.length; level++) {
        const r = tiers[level];
        if (d > r) break;
        const shell = Math.hypot(a + 1, b) > r || Math.hypot(a, b + 1) > r;
        const roof = level === tiers.length - 1;
        if (shell || roof || d > tiers[level + 1]) {
          const pink = roof && a + b <= 3 && a < 3 && b < 3;
          v.set(x, floor + level, z, pink ? 0xfb44a7 : glass, 'glass');
        }
      }
      if (a <= 1 && b <= 1) v.set(x, floor + 5, z, 0xd72486, 'glass');
    }
  for (const s of [-1, 1]) {
    v.set(0.5 * s, floor + 0.5, 0, 0xcc9838, 'solid', 0.12, 0.12, 1);
    v.set(0, floor + 0.5, 0.5 * s, 0xcc9838, 'solid', 1, 0.12, 0.12);
  }
  for (let i = -2; i <= 2; i++) {
    v.set(i, floor + 0.5, -5, P.redCarpet, 'solid', 1, 0.12, 1);
    v.set(5, floor + 0.5, i, 0x858794, 'stoneBrick', 1, 0.75, 1);
  }
  for (const s of [-1, 1]) v.set(s * 6, floor + 2, 0, P.oakPlank, 'plank', 0.12, 0.55, 1.13);
  v.set(-3, floor + 2, -5, P.oakPlank, 'plank', 1.05, 0.52, 0.12);
}

// 从白桦浮岛继续上升，绕过前排树冠。最后一段由羊毛、玻璃和窄栅栏交替组成。
export function buildSkyCourse(v: VoxelBuilder) {
  const pink = 0xf086b9,
    lime = 0x88d530,
    yellow = 0xffc738,
    blue = 0x35aeee,
    purple = 0xa64dd7,
    teal = 0x20a2ae,
    orange = 0xf68526,
    red = 0xe63131;
  const steps: [number, number, number, number, number?, number?][] = [
    [23, 13, 3, lime],
    [20, 14, 5, pink],
    [17, 15, 7, teal],
    [16, 16, 10, orange, 2],
    [14, 17, 13, orange],
    [12, 18, 16, red],
    [9, 19, 18, red],
    [6, 20, 20, red],
    [3, 21, 21, teal],
    [0, 22, 21, blue, 2],
    [-3, 22, 21, blue, 2],
    [-6, 22, 21, yellow],
    [-9, 22, 21, yellow],
    [-12, 22, 21, yellow],
    [-15, 22, 21, yellow],
    [-18, 22, 21, yellow],
    [-21, 22, 21, yellow],
    [-21, 23, 18, purple],
    [-20, 24, 15, purple],
    [-17, 25, 12, orange],
    [-14, 26, 10, lime, 2],
    [-12, 27, 7, pink],
    [-11, 28, 4, yellow],
    [-11, 28, 1, yellow],
    [-13, 28, -2, lime, 1, 2],
    [-11, 29, -5, lime, 3],
    [-7, 30, -6, red, 2, 3],
    [-4, 30, -6, lime],
    [-1, 31, -6, red, 3],
    [2, 31, -6, red, 2],
    [5, 31, -6, red],
    [3, 31, -3, red, 1, 3],
    [3, 31, 0, red, 1, 3],
    [3, 31, 3, red, 1, 3],
    [0, 32, 4, red, 3],
    [3, 32, 6, red],
    [5, 32, 8, red],
    [2, 33, 10, red],
  ];
  for (const [x, y, z, color, w = 1, d = 1] of steps) v.set(x, y, z, color, 'solid', w, 1, d);
  v.set(9, 20, 19, glass, 'glass', 0.18, 1, 3);
  v.set(7.5, 20, 20.5, glass, 'glass', 3, 1, 0.18);
  for (let i = 0; i < 4; i++) {
    v.set(6, 30, i * 3 - 4, P.oakLog, 'log', 0.25, 1.5, 0.25);
    if (i === 2) v.set(6, 30, 2, P.oakPlank, 'plank', 0.22, 0.19, 1.5);
  }
  v.fillBox(-1, 34, 11, 1, 34, 13, P.darkOak, 'plank');
  v.fillBox(0, 34, 11, 1, 34, 12, P.mushroomRed);
  for (const x of [0, 1]) for (const z of [11, 12]) v.set(x, 34.5, z, 0xffbcb2, 'solid', 0.18, 0.04, 0.18);
  v.set(1, 34, 13, P.lantern, 'lamp');
  v.set(-1, 34, 11, purple, 'stoneBrick');
  v.set(-1, 34, 12, 0xc782fc, 'stoneBrick');
  v.set(0, 34, 13, orange, 'cobble');
}
