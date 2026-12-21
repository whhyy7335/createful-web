import { hash3 } from '../components/pixel-textures';
import { VoxelBuilder, adjustColor } from './voxel-builder';

export const PALETTE = {
  grass: 0xffffff,
  grassPath: 0xc8ad6d,
  dirt: 0x7b583d,
  stone: 0x858990,
  deepslate: 0x454952,
  bedrock: 0x262932,
  cobble: 0x7a7f86,
  stoneBrick: 0x959aa2,
  oakLog: 0x6f5132,
  oakPlank: 0xc5965d,
  darkOak: 0x523925,
  spruceRoof: 0x604332,
  birchLog: 0xe6e4dc,
  quartz: 0xf1ede4,
  sandstone: 0xe5d6a6,
  orangeStripe: 0xe07424,
  redCarpet: 0xc93532,
  water: 0xffffff,
  glass: 0x9cd6f5,
  seaLantern: 0xbff5eb,
  lantern: 0xffc057,
  ironLight: 0xd9dee4,
  ironDark: 0xa0a8b3,
  leafOak: 0x467f30,
  leafDark: 0x376726,
  cherryLeaf: 0xe88db4,
  mushroomRed: 0xc92c2a,
  mushroomWhite: 0xf4efe6,
  wheat: 0xe0b946,
  hay: 0xcf9f2e,
  lava: 0xf25b1d,
  flowerRed: 0xd93c36,
  flowerYellow: 0xf0cc3a,
};

const P = PALETTE;
const sides = [-1, 1];

export function wildflower(v: VoxelBuilder, x: number, y: number, z: number, color: number) {
  v.set(x, y, z, 0x538430, 'leaves', 0.18, 0.98, 0.18);
  v.set(x, y + 0.5, z, color, 'solid', 0.48, 0.39, 0.48);
}

// 每道墙在对角线上留出口，分别接四条群岛航线。
function walls(v: VoxelBuilder) {
  for (let i = -25; i <= 25; i++) {
    const d = Math.round(Math.sqrt(39 * 39 - i * i));
    const pillar = i % 4 === 0;
    // 树桩屋背后的砖基、染色玻璃与萤石压顶
    v.set(i, 1, -d, 0xc57053, 'stoneBrick');
    v.fillBox(i, 2, -d, i, 3, -d, pillar ? P.stoneBrick : 0xffb5b1, pillar ? 'stoneBrick' : 'glass');
    v.set(i, 4, -d, pillar ? P.stoneBrick : 0xffc676, pillar ? 'stoneBrick' : 'lamp');
    if (!pillar) v.set(i, 3.5, -d + 0.5, 0x986436, 'plank', 1, 0.24, 0.8);

    // 公会侧树篱和木灯柱
    v.fillBox(-d, 1, i, -d, 3, i, pillar ? P.darkOak : 0x548538, pillar ? 'log' : 'leaves');
    if (pillar) {
      v.set(-d, 4, i, P.seaLantern, 'lamp');
      v.set(-d, 5, i, P.spruceRoof, 'plank', 2, 0.6, 2);
      v.set(-d, 5.5, i, P.oakLog, 'plank', 1, 0.55, 1);
    }

    // 瀑布侧的白色石英边、蓝玻璃与海晶灯
    v.set(d, 1, i, P.quartz);
    v.fillBox(d, 2, i, d, 3, i, pillar ? P.quartz : 0x92d9ff, pillar ? 'solid' : 'glass');
    v.set(d, 4, i, P.seaLantern, 'lamp');
    v.set(d, 4.5, i, P.quartz, 'solid', 1.36, 0.52, 1);
    v.set(d - 0.5, 1, i, P.quartz, 'solid', 0.85, 0.5, 1);

    // 凉亭侧交替的红绿墙裙
    const gap = Math.abs(i) < 4;
    v.set(i, 1, d, P.stoneBrick, 'stoneBrick');
    const panel = Math.floor((i + 2) / 4) % 2 === 0 ? 0xa54d3e : 0x819249;
    v.fillBox(i, 2, d, i, 3, d, gap ? 0x9aa7b3 : panel, gap ? 'stoneBrick' : 'solid');
    v.set(i, 3.5, d, P.seaLantern, 'lamp', 1, 0.48, 1.25);
    v.set(i, 4, d, P.oakPlank, 'plank', 1, 0.56, 1.56);
  }
}

// 沿分区边缘种出错落的窄树冠，向水渠方向逐渐变矮。
function grove(v: VoxelBuilder, x: number, z: number, height: number) {
  v.fillBox(x, 1, z, x, height - 2, z, P.oakLog, 'log');
  for (let y = 3; y <= height; y++) {
    const radius = y === height ? 1.1 : y === 3 || y === height - 1 ? 1.8 : 2.25;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const h = hash3(x + i, z + j, y);
        if (Math.hypot(i, j) > radius + h * 0.59 || (y < height - 1 && !i && !j)) continue;
        v.set(x + i, y, z + j, adjustColor(P.leafOak, Math.round(h * 28) - 24 + y), 'leaves');
      }
  }
}

export function buildCourtyard(v: VoxelBuilder) {
  walls(v);
  for (let x = -14; x <= 14; x++)
    for (let z = -14; z <= 14; z++) {
      const radius = Math.hypot(x, z);
      const diamond = Math.abs(x) + Math.abs(z);
      if (radius < 7.75) {
        if (!x || !z) v.set(x, 0, z, P.stoneBrick, 'stoneBrick');
        else if (x * z > 0) v.set(x, 0, z, 0xffe3a6, 'stone');
        else v.set(x, 0, z, P.quartz);
      } else if (radius < 8.45) {
        v.set(x, 0, z, P.stoneBrick, 'stoneBrick');
        if (Math.min(Math.abs(x), Math.abs(z)) > 1) v.set(x, 0.5, z, 0xa3a8b4, 'stoneBrick', 1, 0.66, 1);
        else v.set(x, 0, z, z > 0 ? 0xd3723c : P.oakLog, 'plank');
      }
      if (diamond >= 12 && diamond <= 14 && radius >= 8.45) {
        v.set(x, -1, z, 0x386eb5, 'stone');
        v.set(x, 0, z, P.water, 'water');
      }
    }
  v.fillBox(-1, 0, -1, 1, 0, 1, 0xb66554, 'stoneBrick');
  v.set(0, 0, 0, 0xffffff, 'target');
  for (const sign of sides) {
    for (let w = -1; w <= 1; w++)
      for (let i = 11; i <= 14; i++) {
        v.set(sign * i, 0.5, w, P.oakPlank, 'plank', 1, 0.32, 1);
        v.set(w, 0.5, sign * i, P.oakPlank, 'plank', 1, 0.32, 1);
      }
    for (const other of sides) {
      v.set(sign * 4, 0, other * 6, P.seaLantern, 'lamp');
      for (let i = 8; i <= 28; i++) v.set(i * sign, 0, i * other, P.orangeStripe);
    }
    for (let d = 12; d <= 24; d += 3) grove(v, -d - 1, sign * (d + 1), Math.round(d * 0.4) + 1);
    for (let d = 10; d <= 22; d += 3) grove(v, sign * d, 23, d < 14 ? 6 : 8);
  }
  for (const i of [-32, -28, -23, -18, -14, -9, -4, 4, 9, 14, 18, 23, 28, 32]) {
    for (let k = -33; k <= 33; k += 2) {
      const h = hash3(i, k, 606);
      if (
        h < 0.74 ||
        Math.hypot(i, k) > 37 ||
        Math.abs(i) + Math.abs(k) < 18 ||
        (i < -15 && Math.abs(k) < 15) ||
        (Math.abs(i) < 12 && Math.abs(k) > 14) ||
        (i > 6 && i <= 21 && k < -10) ||
        Math.abs(Math.abs(i) - Math.abs(k)) < 2
      )
        continue;
      wildflower(v, i, 1, k, [0xffdc55, 0xf65248, 0xfffaf1][Math.floor(h * 31) % 3]);
    }
  }
}

// 白桦草地与泉眼分开收底，上方用窄草脊连在一起。
export function buildParkour(v: VoxelBuilder) {
  for (let x = 22; x <= 32; x++)
    for (let z = -11; z <= 11; z++) {
      const d = Math.min(Math.hypot((x - 27) * 1.1, z + 5), Math.hypot((x - 27) * 1.2, z - 5));
      const h = hash3(x, z, 41);
      if (d > 5 + h * 0.86) continue;
      const depth = Math.floor(1 + (5.85 - d) * 0.88 + h);
      v.set(x, 12, z, P.grass, 'grass');
      for (let dy = 1; dy <= depth; dy++) {
        if (dy === 1 || dy < depth * 0.7) v.set(x, 12 - dy, z, P.dirt, 'dirt');
        else v.set(x, 12 - dy, z, P.stone, 'stone');
      }
      if (h > 0.945 && z < 2) wildflower(v, x, 13, z, h > 0.976 ? P.flowerRed : P.flowerYellow);
      else if (h > 0.63 && z < 4) v.set(x, 13, z, 0x7bac47, 'leaves', 0.36, 0.99, 0.46);
      if (h < 0.18 && d > 3.7 && z < 6 && x < 28) {
        const end = 2 + Math.floor(hash3(z, x, 1) * 5);
        for (let y = 11 - depth; y >= end; y--) {
          v.set(x, y, z, 0x4d8736, 'leaves', 0.32 + (y % 2) * 0.25, 1, 0.33);
          if ((z + y) % 2 === 0) v.set(x, y, z + 0.5, 0x579333, 'leaves', 0.16, 0.48, 0.67);
        }
      }
    }
  v.fillBox(26, 13, 2, 28, 13, 4, P.grass, 'grass');
  v.set(27, 14, 4, P.grass, 'grass');
  v.set(27, 13, 2, P.stone, 'stone');
  v.tree(27, 13, -5, 6, P.birchLog, 0x568348, 3);
  for (const y of [13, 14.5, 16, 17]) {
    v.set(26.5, y, -5, 0x352f31, 'solid', 0.04, 0.19, 0.48);
    v.set(27, y, -4.5, 0x352f31, 'solid', 0.55, 0.2, 0.04);
  }
  for (let x = 20; x <= 26; x++)
    for (let z = 5; z <= 11; z++) {
      if (Math.hypot(x - 23, z - 8) > 2.55 + hash3(x, z, 12)) continue;
      v.set(x, -1, z, 0x3a6e89, 'stone');
      v.set(x, 0, z, P.water, 'water');
    }
  for (const z of [7, 8]) {
    v.fillBox(24, 12, z, 27, 12, z, P.water, 'water');
    v.fillBox(23, 1, z, 23, 12, z, P.water, 'water');
    v.set(27, 13, z, P.stone, 'stone');
    v.set(24, 1, z, P.water, 'water');
  }
  for (const x of [21, 22]) v.set(x, 0.5, x - 13, 0x508848, 'leaves', 0.83, 0.08, 0.84);

  // 从木桥旁沿浮岛外沿起跳。
  const pink = 0xf086b9,
    lime = 0x88d530,
    yellow = 0xffc738,
    blue = 0x35aeee,
    purple = 0xa64dd7,
    teal = 0x20a2ae;
  const steps: [number, number, number, number, number?, number?][] = [
    [15, 1, -3, pink],
    [17, 2, -6, lime],
    [20, 3, -8, yellow],
    [23, 4, -10, blue],
    [26, 5, -12, purple, 1, 2],
    [29, 6, -13, purple],
    [31, 7, -11, purple],
    [32, 8, -8, teal],
    [33, 9, -5, pink],
    [33, 10, -2, lime],
    [31, 11, 0, lime],
  ];
  for (const [x, y, z, color, w = 1, d = 1] of steps) v.set(x, y, z, color, 'solid', w, 1, d);
  for (const [x, y, z] of [
    [26, 5, -12],
    [29, 6, -13],
    [31, 7, -11],
  ]) {
    for (const k of [-0.5, 0, 0.5]) v.set(x - 0.5, y + k, z, P.oakPlank, 'plank', 0.09, 0.14, 0.89);
  }
}
