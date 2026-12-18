import { hash3 } from '../../components/pixel-textures';
import { PALETTE as P } from '../main-city';
import { VoxelBuilder, adjustColor } from '../voxel-builder';
import type { Island } from '../../data/islands';

// 只铺地表和可见岩壳。每列与相邻最浅处相接，避免从斜下方看到空洞。
export function foundation(v: VoxelBuilder, island: Island, pyramid = false): void {
  const r = island.radius;
  const w = 2 * r + 5;
  const depth = new Int16Array(w * w);
  const at = (x: number, z: number) => (x + r + 2) * w + z + r + 2;
  for (let x = -r - 1; x <= r + 1; x++) {
    for (let z = -r - 1; z <= r + 1; z++) {
      const a = Math.atan2(z, x);
      const d = Math.hypot(x, z);
      const edge = r + Math.sin(a * 7) + 0.7 * Math.sin(a * 11 + 2) + hash3(x, z, 8) - 0.5;
      const square = Math.max(Math.abs(x), Math.abs(z));
      if (pyramid ? square > 12 : d > edge) continue;
      depth[at(x, z)] = pyramid
        ? 14 - square
        : 3 +
          Math.round(
            (1 - d / edge) ** 1.55 * r * 0.56 +
              1.6 * hash3(x, z, 4) +
              1.3 * Math.sin(0.8 * x) * Math.cos(0.6 * z)
          );
    }
  }
  for (let x = -r - 1; x <= r + 1; x++) {
    for (let z = -r - 1; z <= r + 1; z++) {
      const k = at(x, z),
        n = depth[k];
      if (!n) continue;
      const first = Math.min(n - 1, depth[k - 1], depth[k + 1], depth[k - w], depth[k + w]);
      v.set(x, 0, z, P.grass, 'grass');
      for (let y = Math.max(1, first); y <= n; y++) {
        const h = hash3(x + y, z, 41);
        if (pyramid && (y === 3 || y === 8 || y === 13)) v.set(x, -y, z, 0xe5ae51, 'stoneBrick');
        else if (y <= 2) v.set(x, -y, z, P.dirt, 'dirt');
        else if (y < 6 + h * 3)
          v.set(x, -y, z, adjustColor(P.stone, Math.floor(h * 38) - 20), h < 0.35 ? 'cobble' : 'stone');
        else v.set(x, -y, z, adjustColor(y > 13 ? 0x424150 : 0x636274, Math.floor(h * 25) - 10), 'deepslate');
      }
      if (!pyramid && n < 6 && hash3(x, z, 10) < 0.09) {
        v.set(x, 1, z, 0x7aa048, 'leaves', 0.65, 0.6, 0.7);
      }
      if (!pyramid && first < 1 && hash3(x, z, 18) < 0.12) {
        const length = Math.floor(hash3(x, z, 17) * 5) + 2;
        for (let y = 0; y < length; y++) v.set(x, -y, z, 0x4f913b, 'leaves');
      }
    }
  }
}

export function lantern(v: VoxelBuilder, x: number, z: number, y = 1) {
  v.set(x, y, z, P.stoneBrick, 'cobble');
  v.set(x, y + 1, z, P.darkOak, 'log', 0.45, 1.4, 0.45);
  v.set(x, y + 2, z, P.lantern, 'lamp', 0.78, 0.87, 0.78);
  v.set(x, y + 2.5, z, P.darkOak, 'plank', 1, 0.24, 1);
}

export function banner(v: VoxelBuilder, x: number, y: number, z: number, tint: number) {
  v.set(x, y + 1.5, z, P.darkOak, 'log', 0.36, 4, 0.36);
  v.set(x, y + 4, z, 0xffd974, 'solid', 0.65, 0.68, 0.65);
  for (let i = 1; i <= 4; i++) {
    v.set(x + i, y + 3 - (i === 4 ? 0.5 : 0), z + (i === 3 ? 0.5 : 0), tint, 'solid', 1, 2, 0.5);
  }
}

export function flowers(v: VoxelBuilder, x: number, z: number, r: number) {
  const colors = [0xffbab2, 0xffdb4e, 0xff7771, 0xfef8df, 0x959dff];
  for (let i = -r; i <= r; i++)
    for (let j = -r; j <= r; j++) {
      const h = hash3(x + i, z + j, 72);
      if (i * i + j * j > r * r || h < 0.5) continue;
      v.set(x + i, 1, z + j, 0x709c42, 'leaves', 0.42, 0.85, 0.42);
      v.set(x + i, 1.5, z + j, colors[Math.floor(h * 10) % 5], 'solid', 0.52, 0.47, 0.52);
    }
}
