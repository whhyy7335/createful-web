import type { Island } from '../../data/islands';
import { PALETTE as P } from '../main-city';
import type { VoxelBuilder } from '../voxel-builder';
import { flowers, foundation, lantern } from './terrain';

export function buildOneBlock(v: VoxelBuilder, island: Island) {
  foundation(v, island, true);
  // 岛锥从一块发亮的金矿生长。祭台上悬着放大版的草方块。
  v.set(0, -14, 0, P.lantern, 'lamp');
  for (let n = 0; n <= 3; n++) {
    const r = 6 - n;
    v.fillBox(-r, n + 1, -r, r, n + 1, r, [0x634542, 0xe8af45, 0xffedb4, 0xcb8024][n], 'stoneBrick');
  }
  v.fillBox(-2, 4, -2, 2, 4, 2, P.lantern, 'lamp');
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      for (let y = 1; y <= 6; y++) {
        v.set(7 * x, y, 7 * z, y === 1 || y === 5 ? 0xeda743 : P.sandstone, 'stoneBrick');
      }
      lantern(v, 7 * x, 7 * z, 7);
      flowers(v, 10 * x, 5 * z, 2);
    }
  v.set(0, 12, 0, P.grass, 'grass', 7, 7, 7);
  for (let i = 0; i < 16; i++) {
    const a = i * 0.63,
      r = 8 + i * 0.55;
    const x = Math.round(Math.cos(a) * r),
      z = Math.round(Math.sin(a) * r);
    const kind = (['plank', 'stoneBrick', 'grass', 'lamp'] as const)[i % 4];
    v.set(x, 1 + i, z, i % 4 === 1 ? P.sandstone : P.lantern, kind, 2, 0.75, 2);
  }
  v.tree(-9, 1, -9, 5, P.oakLog, 0x88ad3e, 2);
  v.tree(9, 1, -9, 4, P.oakLog, 0x779643, 2);
  for (const [x, z, y] of [
    [-16, 2, 2],
    [14, -12, 5],
    [6, 16, -2],
    [-7, 17, 4],
  ]) {
    v.fillBox(x - 1, y, z - 1, x + 1, y, z + 1, P.grass, 'grass');
    v.set(x, y - 1, z, P.stone, 'cobble', 1.8, 1, 1.8);
    v.set(x, y - 2, z, P.lantern, 'lamp');
    v.tree(x, y + 1, z, 3, P.oakLog, 0x75ad43, 1);
  }
}
