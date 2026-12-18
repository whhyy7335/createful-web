import type { Island } from '../../data/islands';
import { hash3 } from '../../components/pixel-textures';
import { PALETTE as P } from '../main-city';
import type { VoxelBuilder } from '../voxel-builder';
import { foundation, lantern, flowers } from './terrain';

export function buildSurvival(v: VoxelBuilder, island: Island) {
  foundation(v, island);
  // 山坡林场、农田和河湾，木桥通往带烟囱的双层小屋。
  for (let z = -22; z <= 22; z++) {
    const river = Math.round(5 + 2.6 * Math.cos(z * 0.24));
    for (let x = river - 2; x <= river + 2; x++) {
      if (Math.hypot(x, z) > 22.8) continue;
      v.set(
        x,
        0,
        z,
        Math.abs(x - river) === 2 ? P.sandstone : P.water,
        Math.abs(x - river) === 2 ? 'stone' : 'water'
      );
    }
  }
  for (let y = 0; y < 14; y++) v.set(6, -y, 23, P.water, 'water', 2, 1, 1);
  for (let x = -16; x <= 18; x++) {
    for (let z = 4; z <= 6; z++) v.set(x, 0, z, P.grassPath, 'stone');
    if (x < 1 || x > 12) continue;
    for (let z = 3; z <= 7; z++) v.set(x, 1, z, P.oakPlank, 'plank');
    for (const z of [3, 7]) v.set(x, 2, z, P.darkOak, 'log', 1, 0.5, 0.45);
  }
  for (const x of [2, 11]) for (const z of [3, 7]) lantern(v, x, z, 2);
  for (let x = -14; x <= -1; x++)
    for (let z = 8; z <= 15; z++) {
      if (x === -7) {
        v.set(x, 0, z, P.water, 'water');
        continue;
      }
      v.set(x, 0, z, 0x845336, 'plank');
      v.set(x, 1, z, x % 2 ? P.wheat : 0xd3aa3a, 'leaves', 0.79, 0.5 + hash3(x, z, 61), 0.9);
    }
  for (const [x, z, h] of [
    [12, -10, 7],
    [16, -6, 6],
    [15, -14, 5],
    [-16, -9, 7],
    [-13, -15, 5],
    [3, -17, 6],
    [-19, 0, 5],
    [13, 12, 6],
  ]) {
    v.tree(x, 1, z, h, P.oakLog, 0x679c3a, 3);
  }
  for (const [x, z] of [
    [-16, 7],
    [0, 17],
    [14, -1],
    [10, 16],
  ])
    flowers(v, x, z, 3);
  const wall = 0xf5dcaa;
  v.fillBox(-12, 1, -10, 0, 1, 0, P.cobble, 'cobble');
  v.fillBox(-12, 2, -10, 0, 8, 0, wall, 'stone');
  for (const x of [-12, -8, -4, 0]) for (const z of [-10, 0]) v.fillBox(x, 2, z, x, 9, z, P.oakLog, 'log');
  for (const y of [5, 9]) v.fillBox(-13, y, -11, 1, y, 1, P.darkOak, 'plank');
  for (const x of [-10, -6, -2])
    for (const y of [3, 7]) {
      for (const z of [-10, 0]) v.fillBox(x - 1, y, z, x, y + 1, z, P.lantern, 'lamp');
      v.set(x, y - 1, 1, 0x679345, 'leaves', 2, 0.6, 1);
    }
  for (const y of [3, 7]) for (const z of [-8, -4]) v.fillBox(0, y, z, 0, y + 1, z + 1, P.lantern, 'lamp');
  for (let i = 0; i <= 7; i++) {
    const y = 9 + i;
    const x = 7 - i;
    v.fillBox(-6 - x, y, -10, -6 + x, y, 0, wall, 'plank');
    for (const side of [-1, 1]) {
      const eave = -6 + side * (x + 1);
      v.fillBox(eave, y, -12, eave, y, 2, 0x226b5a, 'plank');
      for (const z of [-12, 2]) v.set(eave, y, z, P.darkOak, 'log');
    }
  }
  v.fillBox(-6, 17, -12, -6, 17, 2, 0x51ad85, 'plank');
  v.fillBox(-7, 11, 0, -5, 13, 0, P.oakLog, 'log');
  v.set(-6, 12, 0, P.lantern, 'lamp');
  v.fillBox(-3, 12, -8, -2, 17, -7, 0x93513b, 'stoneBrick');
  v.fillBox(-3, 18, -8, -2, 18, -7, P.cobble, 'cobble');
  v.fillBox(-7, 2, 0, -5, 4, 0, P.darkOak, 'plank');
  v.fillBox(-8, 1, 1, -4, 1, 3, P.oakPlank, 'plank');
  v.fillBox(-9, 5, 1, -3, 5, 2, 0x369574, 'plank');
  for (const x of [-8, -4]) v.fillBox(x, 2, 2, x, 4, 2, P.darkOak, 'log');
  for (const x of [-15, -1]) lantern(v, x, 3);
}
