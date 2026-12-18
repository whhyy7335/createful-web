import type { Island } from '../../data/islands';
import { PALETTE as P } from '../main-city';
import type { VoxelBuilder } from '../voxel-builder';
import { banner, flowers, foundation, lantern } from './terrain';

export function buildVillager(v: VoxelBuilder, island: Island) {
  foundation(v, island);
  const blue = 0x2575b3;
  // 环形护城河、四座蓝瓦哨塔、吊桥与议事钟楼。
  for (let x = -21; x <= 21; x++)
    for (let z = -21; z <= 21; z++) {
      const d = Math.hypot(x, z);
      if (d > 19 && d <= 22) v.set(x, 0, z, P.water, 'water');
      const border = Math.max(Math.abs(x), Math.abs(z));
      if (Math.abs(x) <= 2 && z >= -3)
        v.set(x, 0, z, z > 17 ? P.oakPlank : P.stoneBrick, z > 17 ? 'plank' : 'stoneBrick');
      if (border !== 12 || (Math.abs(x) <= 2 && z > 0)) continue;
      v.fillBox(x, 1, z, x, 5, z, P.cobble, 'stoneBrick');
      v.set(x, 5, z, P.darkOak, 'plank');
      if ((x + z) % 2 === 0) v.set(x, 6, z, P.stoneBrick, 'stoneBrick');
    }
  for (const x of [-12, 12])
    for (const z of [-12, 12]) {
      v.fillBox(x - 2, 1, z - 2, x + 2, 9, z + 2, 0xb0afaa, 'stoneBrick');
      v.fillBox(x - 3, 9, z - 3, x + 3, 9, z + 3, P.darkOak, 'log');
      v.fillBox(x - 2, 10, z - 2, x + 2, 12, z + 2, P.oakPlank, 'plank');
      for (const s of [-1, 1]) {
        v.set(x, 11, z + s * 2, P.lantern, 'lamp');
        v.set(x + s * 2, 11, z, P.lantern, 'lamp');
        for (const b of [-1, 1])
          v.fillBox(x + s * 2, 10, z + b * 2, x + s * 2, 12, z + b * 2, P.darkOak, 'log');
      }
      for (let r = 4; r >= 0; r--)
        v.fillBox(x - r, 17 - r, z - r, x + r, 17 - r, z + r, r % 2 ? 0x328acc : blue, 'plank');
      banner(v, x, 18, z, blue);
      v.tree(x * 0.5, 1, z * 0.6, 4, P.oakLog, 0x6ca24b, 2);
      flowers(v, 16 * Math.sign(x), z * 0.35, 3);
    }
  v.fillBox(-4, 1, -7, 4, 8, 0, 0xffdfb1, 'stone');
  for (const x of [-4, 4]) v.fillBox(x, 1, 0, x, 8, 0, P.darkOak, 'log');
  for (let r = 5; r >= 0; r--) v.fillBox(-r, 14 - r, -8, r, 14 - r, 1, 0xb44830, 'plank');
  v.fillBox(-1, 1, 0, 1, 4, 0, P.darkOak, 'plank');
  v.set(0, 7, 0, P.lantern, 'lamp', 2, 2, 1);
  v.fillBox(-3, 6, 12, 3, 7, 12, P.darkOak, 'log');
  v.fillBox(-4, 8, 11, 4, 8, 13, blue, 'plank');
  v.set(0, 5, 12, 0xffb73d, 'solid', 1.6, 2, 1.6);
  v.set(0, 4, 12, P.lantern, 'lamp', 2.4, 0.55, 2);
  for (const x of [-4, 4]) {
    lantern(v, x, 14);
    lantern(v, x, 18);
  }
}
