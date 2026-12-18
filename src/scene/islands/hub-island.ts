import type { Island } from '../../data/islands';
import { buildMainCity, PALETTE as P } from '../main-city';
import type { VoxelBuilder } from '../voxel-builder';
import { foundation, flowers, lantern } from './terrain';

export function buildHub(v: VoxelBuilder, island: Island) {
  foundation(v, island);
  buildMainCity(v);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      for (let i = 18; i <= 24; i++) {
        for (let b = -1; b <= 1; b++) v.set(sx * i, 0, sz * (i + b), b ? P.oakPlank : P.orangeStripe, 'plank');
      }
      lantern(v, 20 * sx, 23 * sz);
      lantern(v, 23 * sx, 20 * sz);
      flowers(v, 13 * sx, 27 * sz, 2);
      v.tree(27 * sx, 1, 11 * sz, 5, P.oakLog, sz > 0 ? 0x6eaa42 : 0x51854a, 2);
      v.tree(29 * sx, 1, 8 * sz, 4, P.oakLog, 0x84ad47, 2);
    }
}
