import { hash3 } from '../../components/pixel-textures';
import { PALETTE as P, wildflower } from '../main-city';
import type { VoxelBuilder } from '../voxel-builder';

const beams = 0x725038;
const roof = 0x956d80;

function gardenPath(v: VoxelBuilder) {
  for (let x = -19; x <= -14; x++) {
    for (let z = -1; z <= 1; z++) {
      const h = hash3(x, z, 8);
      v.set(x, 0, z, h < 0.4 ? 0x85818a : 0xa7a5ae, h < 0.35 ? 'stoneBrick' : h < 0.7 ? 'stone' : 'cobble');
    }
    for (const s of [-1, 1]) {
      const h = hash3(x, s, 8);
      v.set(x, 0.5, s * (h < 0.52 ? 3 : 2), P.cobble, h < 0.4 ? 'stoneBrick' : 'cobble', 1, 0.7, 1);
      if (h < 0.52) wildflower(v, x, 1, s * 2, h > 0.15 ? 0xf14539 : P.flowerYellow);
      else v.set(x, 0, s * 3, P.water, 'water');
    }
  }
  v.fillBox(-34, 0, -11, -24, 0, 11, P.oakPlank, 'plank');
  v.fillBox(-28, 0, -1, -20, 0, 1, (x, _y, z) => ((x + z) % 2 ? P.redCarpet : P.quartz));
}

export function buildGuildHall(v: VoxelBuilder) {
  gardenPath(v);
  for (let z = -12; z <= 12; z++) {
    const column = z % 6 === 0;
    for (const x of [-35, -23]) {
      for (let y = 1; y <= 9; y++) {
        if (x === -23 && Math.abs(z) < 2 && y <= 3) continue;
        const window = !column && (y % 4 === 2 || y % 4 === 3) && z % 3 !== 0;
        if (column) v.set(x, y, z, beams, 'log');
        else if (window) {
          v.set(x, y, z, 0xb0d3df, 'glass');
          v.set(x + (x === -23 ? -1 : 1), y, z, 0xffcf8a, 'lamp');
        } else v.set(x, y, z, y % 4 === 0 ? beams : 0x928b87, y % 4 === 0 ? 'plank' : 'stone');
      }
    }
    if (!column && Math.abs(z) > 2) {
      for (const y of [1, 5]) {
        v.set(-22, y, z, 0x63933c, 'leaves');
        v.set(-21.5, y, z, 0x92643b, 'plank', 0.17, 0.67, 1);
        if (Math.abs(z) % 6 === 1 || Math.abs(z) % 6 === 5) {
          v.set(-22, y + 1, z, 0x599b37, 'leaves', 0.2, 0.76, 0.2);
          v.set(-22, y + 1.5, z, P.flowerRed, 'solid', 0.53, 0.44, 0.53);
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let x = -34; x <= -24; x++) {
      const truss = x === -29;
      const dy = Math.abs(x + 29);
      for (let y = 1; y <= 16 - dy; y++) {
        const window = (dy === 2 || dy === 3) && (y % 4 === 2 || y % 4 === 3) && y < 9;
        if (window) v.set(x, y, s * 12, 0xffcd85, 'lamp');
        else if (truss || y % 4 === 0) v.set(x, y, s * 12, beams, truss ? 'log' : 'plank');
        else v.set(x, y, s * 12, y > 8 ? 0xa0744c : 0x97928d, y > 8 ? 'plank' : 'stoneBrick');
      }
    }
    v.fillBox(-36, 9, 13 * s, -22, 9, 13 * s, beams, 'plank');
    v.fillBox(-21, 1, s * 2, -21, 4, s * 2, beams, 'log');
  }
  // 四个屋面用深色木肋隔开，檐下通长横梁。
  for (let z = -14; z <= 14; z++)
    for (let dx = -8; dx <= 8; dx++) {
      const y = 17 - Math.abs(dx);
      const rib = z % 7 === 0 || Math.abs(dx) === 8 || !dx;
      v.set(-29 + dx, y, z, rib ? beams : roof, rib ? 'plank' : 'solid');
      if (rib || Math.abs(dx) === 8) v.set(-29 + dx, y - 1, z, 0x5b3926, 'plank');
    }
  for (let z = -3; z <= 3; z++) {
    const y = 7 - Math.abs(z);
    v.fillBox(-23, y, z, -20, y, z, beams, 'plank');
    if (y > 4) v.fillBox(-21, 4, z, -21, y - 1, z, 0xa8754a, 'plank');
  }
  v.set(-21, 5, 0, P.seaLantern, 'lamp');
  v.set(-21, 6, 0, 0xa1d6e6, 'glass');
  v.fillBox(-21, 4, -2, -21, 4, 2, beams, 'plank');
  for (const z of [-1.5, 1.5]) v.set(-20.5, 3, z, P.lantern, 'lamp', 0.38, 0.62, 0.4);
}

export function buildPavilion(v: VoxelBuilder) {
  for (let x = -1; x <= 1; x++)
    for (let z = 16; z <= 33; z++) {
      v.set(x, 0.5, z, P.oakPlank, 'plank', 1, 0.5, 1);
    }
  for (let x = -7; x <= 7; x++) {
    const edge = Math.abs(x);
    const start = edge > 5 ? 22 : 21;
    for (let z = start; z <= 28; z++) {
      const light = edge === 6 && z >= 23 && z <= 25;
      v.set(x, 1, z, light ? P.seaLantern : P.oakPlank, light ? 'lamp' : 'plank');
    }
    if (edge <= 6) {
      v.set(x, 2, 27, 0xaf7944, 'plank');
      v.set(x, 3, 27, 0xc79154, 'plank');
      v.set(x, 4, 27, 0xe1ae65, 'plank');
      if (edge < 5) v.set(x, 5, 27, 0xffce83, 'lamp');
    }
    for (let z = 21; z <= 28; z++) {
      if (edge > 5 && (z < 23 || z > 26)) continue;
      const y = 5 + Math.min(2, Math.floor((z - 21) / 2), Math.floor((28 - z) / 2), Math.floor((7 - edge) / 2));
      v.set(x, y, z, P.oakPlank, 'plank');
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [22, 27]) v.set(s * 4, 3, z, 0x9e6436, 'log', 0.42, 3, 0.42);
    v.fillBox(s * 3, 1, 20, s * 5, 1, 20, 0xbb824b, 'plank');
    v.tree(s * 5, 1, 30, 9, 0x935c30, 0x558841, 2);
    v.set(s * 5, 4, 29.5, P.lantern, 'lamp', 0.32, 0.66, 0.4);
  }
  v.fillBox(-1, 1, 20, 1, 1, 20, P.oakPlank, 'plank');
  v.fillBox(-1, 1, 29, 1, 1, 30, P.oakPlank, 'plank');
}
