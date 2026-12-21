import { hash3 } from '../../components/pixel-textures';
import { PALETTE as P } from '../main-city';
import { adjustColor, type VoxelBuilder } from '../voxel-builder';

const center = -26;
const slate = 0x85859d;

function trunk(v: VoxelBuilder) {
  for (let x = -10; x <= 10; x++)
    for (let dz = -10; dz <= 10; dz++) {
      const r = Math.hypot(x, dz);
      if (r > 10.45) continue;
      const z = center + dz;
      const wood = adjustColor(0x916640, Math.floor(hash3(x, z, 25) * 30) - 17);
      if (r >= 9.26) {
        const entry = dz > 0 && Math.abs(x) <= 1;
        v.fillBox(x, entry ? 4 : 1, z, x, 9, z, wood, 'cutLog');
      } else {
        const band = Math.round(r) % 3 === 1;
        v.set(x, 9, z, band ? 0xe4be7d : 0xc79255, 'plank');
      }
    }
  // 圆周上长短不一的树根，入口让出三格通道。
  for (let i = 0; i < 27; i++) {
    const a = (i * Math.PI * 2) / 27;
    for (let j = 0; j < 3; j++) {
      const x = Math.round((10 + j) * Math.cos(a)),
        z = center + Math.round((10 + j) * Math.sin(a));
      if ((z > center && Math.abs(x) < 4) || z < -37) continue;
      const h = Math.max(1, 4 - j * 2 + Math.floor(hash3(i, j, 5) * 3));
      v.fillBox(x, 1, z, x, h, z, 0x845531, 'cutLog');
      if (j === 1) v.set(x + 1, 1, z, P.oakLog, 'cutLog');
    }
  }
  for (const s of [-1, 1]) {
    v.fillBox(s * 2, 1, -16, s * 2, 5, -16, P.oakLog, 'cutLog');
    for (let y = 1; y <= 4; y++) v.set(s * 1.5, y, -15.5, P.leafOak, 'leaves', 0.39, 1, 0.42);
    v.set(s * 3, 5, -15, 0xca9659, 'plank');
  }
  v.fillBox(-1, 1, -17, 1, 3, -17, 0xdaf9cd, 'lamp');
  for (let x = -1; x <= 1; x++)
    for (let y = 1; y <= 3; y++) v.set(x, y, -16, 0x547d2e, 'leaves', 0.25 + ((y + x + 2) % 3) * 0.19, 1, 0.24);
  for (const y of [4, 6]) v.fillBox(-2, y, -15, 2, y, -15, P.oakPlank, 'plank');
  v.fillBox(-2, 5, -15, 2, 5, -15, 0xffcf79, 'lamp');
  for (let x = -2; x <= 2; x++) v.set(x, 5, -14.5, 0xc49253, 'cutLog', 0.92, 0.6, 0.2);
}

function cabin(v: VoxelBuilder) {
  for (let x = -5; x <= 5; x++)
    for (let z = -31; z <= -23; z++) {
      if (Math.abs(x) !== 5 && z !== -31 && z !== -23) continue;
      for (let y = 10; y <= 15; y++) {
        const post = x % 5 === 0 && (z === -31 || z === -23);
        if (post) v.set(x, y, z, y === 10 ? P.stoneBrick : P.oakLog, y === 10 ? 'stoneBrick' : 'log');
        else if (z === -23 && x === -3 && y <= 12) continue;
        else if (y === 12 || y === 13) {
          if (z === -23 && x >= 2 && x <= 4) {
            v.set(x, y, z, 0x513421, 'plank');
            const books = [0xa43728, 0x237468, 0x294679, 0xe6b84f, 0x743e68];
            for (let i = 0; i < 3; i++)
              v.set(x + (i - 1) * 0.5, y, z + 0.5, books[(i + x * y) % 5], 'solid', 0.29, 0.67, 0.12);
          } else if ((Math.abs(x) === 5 && z >= -28 && z <= -26) || (z === -31 && Math.abs(x) === 3)) {
            v.set(x, y, z, 0xffdd9e, 'lamp');
          } else v.set(x, y, z, 0xc08a4d, 'plank');
        } else v.set(x, y, z, P.oakPlank, 'plank');
      }
    }
  v.fillBox(-4, 10, -25, -2, 12, -25, 0xffdc93, 'lamp');
  // 半格错层的石砖坡屋顶，两端山墙收边。
  for (let x = -8; x <= 8; x++) {
    const height = 19 - Math.abs(x) * 0.5;
    for (const z of [-32, -22]) {
      for (let y = 14; y < height; y++) {
        if (Math.abs(x) > 5 || y >= 15) v.set(x, y, z, slate, 'stoneBrick');
      }
    }
    for (let z = -33; z <= -21; z++) {
      v.set(x, height, z, Math.abs(x) === 8 || z === -21 ? 0x74788e : slate, 'stoneBrick');
    }
  }
  v.fillBox(-1, 15, -22, 1, 15, -22, 0xcf9757, 'plank');
  v.set(0, 15, -22, P.lantern, 'lamp');
}

function ornaments(v: VoxelBuilder) {
  // 樱花从树桩左侧探出，坡顶右侧是带白斑的红蘑菇。
  v.fillBox(-10, 1, -23, -10, 12, -23, P.darkOak, 'cutLog');
  v.fillBox(-11, 10, -23, -11, 13, -22, 0x67442b, 'cutLog');
  for (let x = -3; x <= 3; x++)
    for (let z = -3; z <= 3; z++) {
      const h = hash3(x, z, 54),
        d = Math.hypot(x, z);
      if (d < 2.2 + h) {
        const y = 13 + Math.round(h);
        v.set(x - 11, y, z - 22, adjustColor(P.cherryLeaf, Math.round(h * 60) - 27), 'leaves');
        if (d < 1.6) v.set(x - 11, 15, z - 22, 0xfa9acc, 'leaves');
        if (h < 0.4) v.set(x - 11, 12, z - 22, 0xd27099, 'leaves');
      }
      if (d > 2.9) continue;
      if (d <= 1) v.fillBox(x + 10, 1, z - 25, x + 10, 13, z - 25, P.mushroomWhite);
      const y = d < 1.5 ? 15 : d < 2.3 ? 14 : 13;
      v.set(x + 10, y, z - 25, (x + 2 * z + 8) % 5 === 0 ? P.mushroomWhite : P.mushroomRed);
    }
}

// 斧刃立在树桩外沿，剑身沿草坪斜铺。每个字符对应一个完整方块。
const axe = [
  '......##',
  '.....#II#',
  '...ww#II#',
  '.##wwII#',
  '#IIIII#ww',
  '#IIII#www',
  '.#II#..www',
  '..##....www',
  '.........www',
  '..........www',
  '...........www',
  '............www',
  '.............ww',
  '..............w',
];
const sword = [
  '....##......ww',
  '....#I#....ww',
  '.....#I#..ww',
  '......#I#ww',
  '.......#I#',
  '......#III#',
  '.....#III#I#',
  '....#III#.#I#',
  '...#III#...##',
  '..#III#',
  '.#III#',
  '#III#',
  '#II#',
  '###',
];

export function buildStump(v: VoxelBuilder) {
  trunk(v);
  cabin(v);
  ornaments(v);
  for (const shape of [axe, sword])
    shape.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const mark = row[i];
        if (mark === '.') continue;
        const wood = mark === 'w';
        const color = wood ? 0x724429 : mark === '#' ? 0x798294 : 0xe1e8ff;
        const kind = wood ? 'plank' : mark === '#' ? 'stone' : 'solid';
        if (shape === axe) v.set(9 + i, axe.length - j, -21, color, kind);
        else v.set(6 + i, 1, -24 + j, color, kind);
      }
    });
}
