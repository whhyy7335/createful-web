import type { Island } from '../../data/islands';
import { PALETTE as P } from '../main-city';
import type { VoxelBuilder } from '../voxel-builder';
import { banner, foundation } from './terrain';

export function buildMinigames(v: VoxelBuilder, island: Island) {
  foundation(v, island);
  const teams = [0xfc476a, 0xffaf30, 0x21c6de, 0x9260ec];
  // 分区看台、发光擂台和悬空的金杯。
  for (let x = -22; x <= 22; x++)
    for (let z = -22; z <= 22; z++) {
      const d = Math.hypot(x, z);
      if (d > 22) continue;
      const gate = Math.min(Math.abs(x), Math.abs(z)) <= 2;
      const team = teams[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)];
      const level = gate ? 0 : Math.min(5, Math.max(0, Math.floor((d - 12) * 0.7)));
      v.fillBox(x, 0, z, x, level, z, 0x4e496b, 'stoneBrick');
      const rim = Math.floor(d) === 10 || Math.floor(d) === 21;
      const c = gate ? (d < 7 ? 0x363953 : P.quartz) : d > 12 || d <= 7 ? team : 0x41446a;
      v.set(x, level, z, rim ? P.lantern : c, rim ? 'lamp' : 'solid');
    }
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 13 : -13,
      z = i > 1 ? 13 : -13;
    v.fillBox(x - 1, 4, z - 1, x + 1, 10, z + 1, 0x49415e, 'stoneBrick');
    v.fillBox(x - 1, 10, z - 1, x + 1, 11, z + 1, teams[i], 'solid');
    v.set(x, 12, z, P.lantern, 'lamp');
    banner(v, x, 13, z, teams[i]);
    for (let j = 0; j < 4; j++) {
      const a = (i * Math.PI) / 2 + j * 0.31;
      v.set(Math.cos(a) * 20, 9 + j, Math.sin(a) * 20, teams[i], 'solid', 2, 0.6, 2);
    }
  }
  v.fillBox(-3, 1, -3, 3, 2, 3, 0x292940, 'stoneBrick');
  v.fillBox(-2, 3, -2, 2, 3, 2, P.lantern, 'lamp');
  const gold = 0xffb11d;
  v.fillBox(-2, 6, -2, 2, 6, 2, gold, 'solid');
  v.fillBox(-1, 7, -1, 1, 9, 1, 0xffd952, 'solid');
  for (let y = 9; y <= 16; y++) {
    const r = Math.min(4, 2 + Math.floor((y - 9) / 2));
    for (let x = -r; x <= r; x++)
      for (let z = -r; z <= r; z++) {
        const d = Math.hypot(x, z);
        if (d <= r + 0.35 && (d >= r - 0.8 || y === 9)) v.set(x, y, z, y === 16 ? 0xffea77 : gold, 'solid');
      }
  }
  for (const side of [-1, 1]) {
    v.fillBox(4 * side, 15, 0, 7 * side, 15, 0, gold);
    v.fillBox(7 * side, 12, 0, 7 * side, 15, 0, gold);
    v.fillBox(4 * side, 11, 0, 6 * side, 11, 0, gold);
    v.set(0, 14, 4 * side, 0xf94e70, 'solid', 2, 2, 1);
  }
}
