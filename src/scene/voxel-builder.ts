import * as THREE from 'three';

import { getTextures } from '../components/pixel-textures';

export type VoxelKind =
  | 'deepslate'
  | 'grass'
  | 'dirt'
  | 'stone'
  | 'stoneBrick'
  | 'cobble'
  | 'log'
  | 'cutLog'
  | 'target'
  | 'plank'
  | 'leaves'
  | 'lamp'
  | 'water'
  | 'glass'
  | 'solid';

interface VoxelEntry {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: number;
  kind: VoxelKind;
}

function hash2(x: number, y: number): number {
  return ((x * 73856093) ^ (y * 19349663)) & 255;
}

// 共用浅层房间和矿道的 16px 贴图。保留明暗纹理，木石的色相由方块控制。
function createAtlas(winter = false) {
  const pixels = getTextures();
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 128;
  const ctx = atlas.getContext('2d')!;
  const tile = (index: number, name: string, tint = false) => {
    const x = (index % 4) * 32,
      y = Math.floor(index / 4) * 32;
    ctx.drawImage(pixels[name], x + 8, y + 8);
    if (tint) {
      const data = ctx.getImageData(x + 8, y + 8, 16, 16);
      let sum = 0;
      for (let i = 0; i < data.data.length; i += 4) sum += data.data[i + 1];
      for (let i = 0; i < data.data.length; i += 4) {
        const value = 223 + (data.data[i + 1] - sum / 256) * 1.14;
        data.data[i] = data.data[i + 1] = data.data[i + 2] = value;
      }
      ctx.putImageData(data, x + 8, y + 8);
    }
  };
  tile(0, winter ? 'snowyGrass' : 'grass');
  tile(1, 'dirt');
  tile(2, 'stone', true);
  tile(3, 'stoneBricks', true);
  tile(4, 'cobble', true);
  tile(5, 'oak', true);
  tile(6, 'log', true);
  tile(7, 'deepslate', true);
  tile(14, 'target');
  const dot = (id: number, x: number, y: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect((id % 4) * 32 + 8 + x, Math.floor(id / 4) * 32 + 8 + y, 1, 1);
  };
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 16; y++) {
      const h = hash2(x, y),
        edge = x === 0 || y === 0 || x === 15 || y === 15;
      if (winter) {
        dot(8, x, y, h < 34 ? '#d9eaf8' : h < 160 ? '#eff7ff' : '#ffffff');
        dot(9, x, y, h < 56 ? '#d4e5e8' : h > 180 ? '#ffffff' : '#ebf5fa');
        dot(
          11,
          x,
          y,
          edge
            ? '#c8ecff'
            : (x + y) % 7 === 2 || (x + y) % 11 === 6
              ? '#f2fbff'
              : h < 70
                ? '#8acaf2'
                : '#a1dbfc'
        );
      } else {
        dot(8, x, y, h < 40 ? '#79ad41' : h < 202 ? '#8cbc52' : '#a5c85e');
        dot(9, x, y, h < 66 ? '#c0cec1' : h > 193 ? '#fffcec' : '#e5edd8');
        dot(11, x, y, h < 24 ? '#74e2ed' : '#3598d4');
      }
      dot(10, x, y, edge ? '#ad9276' : '#fffbe7');
      dot(12, x, y, edge || x === y ? '#ffffff' : '#b8e3fc');
      dot(13, x, y, edge ? '#f0f0f0' : '#ffffff');
      const ring = Math.min(x, y, 15 - x, 15 - y);
      dot(15, x, y, ring < 2 ? '#755136' : ring % 2 ? '#b48550' : '#dca96c');
    }
  // 边缘扩展让缩小后的岛屿不会串色。
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * 32,
      y = Math.floor(i / 4) * 32;
    for (const off of [0, 24]) {
      const inner = off === 0 ? 8 : 23;
      ctx.drawImage(atlas, x + inner, y + 8, 1, 16, x + off, y + 8, 8, 16);
      ctx.drawImage(atlas, x, y + inner, 32, 1, x, y + off, 32, 8);
    }
  }
  const map = new THREE.CanvasTexture(atlas);
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestMipmapLinearFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

const tiles: Record<VoxelKind, number> = {
  grass: 0,
  dirt: 1,
  stone: 2,
  stoneBrick: 3,
  cobble: 4,
  plank: 5,
  log: 6,
  cutLog: 6,
  target: 14,
  deepslate: 7,
  leaves: 9,
  lamp: 10,
  water: 11,
  glass: 12,
  solid: 13,
};

export function createVoxelMaterials() {
  const atlases = {
    default: createAtlas(false),
    winter: createAtlas(true),
  };
  const block = new THREE.MeshLambertMaterial({ map: atlases.default, vertexColors: true });
  const leaves = new THREE.MeshLambertMaterial({
    map: atlases.default,
    vertexColors: true,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const lamp = new THREE.MeshLambertMaterial({
    map: atlases.default,
    vertexColors: true,
    emissive: 0xffbe64,
    emissiveIntensity: 0.35,
  });
  const glass = new THREE.MeshLambertMaterial({
    map: atlases.default,
    vertexColors: true,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const water = new THREE.MeshLambertMaterial({
    map: atlases.default,
    vertexColors: true,
    transparent: true,
    opacity: 0.87,
  });
  const snowCap = new THREE.MeshLambertMaterial({
    map: atlases.winter,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return {
    atlases,
    block,
    leaves,
    lamp,
    glass,
    water,
    snowCap,
    setWinter(winter: boolean) {
      const nextMap = winter ? atlases.winter : atlases.default;
      for (const mat of [block, leaves, lamp, glass, water]) {
        if (mat.map !== nextMap) {
          mat.map = nextMap;
          mat.needsUpdate = true;
        }
      }
      water.opacity = winter ? 0.94 : 0.87;
      leaves.color.setHex(winter ? 0xe6f4ff : 0xffffff);
      leaves.emissive.setHex(winter ? 0xc8e7ff : 0x000000);
    },
  };
}

export class VoxelBuilder {
  private map = new Map<string, VoxelEntry>();

  constructor(private readonly tint: { grass?: number; water?: number } = {}) {}

  set(x: number, y: number, z: number, color: number, kind: VoxelKind = 'solid', sx = 1, sy = 1, sz = 1): void {
    const rx = Math.round(x * 2) / 2;
    const ry = Math.round(y * 2) / 2;
    const rz = Math.round(z * 2) / 2;
    const key = `${rx},${ry},${rz},${sx},${sy},${sz}`;
    this.map.set(key, { x: rx, y: ry, z: rz, sx, sy, sz, color, kind });
  }

  fillBox(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    color: number | ((x: number, y: number, z: number) => number),
    kind: VoxelKind = 'solid'
  ): void {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    const minZ = Math.min(z1, z2);
    const maxZ = Math.max(z1, z2);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          const c = typeof color === 'function' ? color(x, y, z) : color;
          this.set(x, y, z, c, kind);
        }
      }
    }
  }

  tree(
    cx: number,
    baseY: number,
    cz: number,
    height: number,
    trunkColor: number,
    leafColor: number,
    crownRadius = 2
  ): void {
    for (let i = 0; i < height; i++) {
      this.set(cx, baseY + i, cz, trunkColor, 'log');
    }
    const topY = baseY + height - 1;
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy >= 1 ? Math.max(1, crownRadius - 1) : crownRadius;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && (dy !== 0 || (dx + dz) % 2 === 0)) {
            continue;
          }
          if (dx === 0 && dz === 0 && dy <= 0) continue;
          const tint = ((dx * 17 + dz * 31 + dy * 13) & 1) === 0 ? leafColor : adjustColor(leafColor, -10);
          this.set(cx + dx, topY + dy, cz + dz, tint, 'leaves');
        }
      }
    }
  }

  /** 主城和跑酷分开绘制，但共用一张天空遮挡表。半格精度兼容错层屋顶和跨格踏板。 */
  static snowSurface(layers: VoxelBuilder[], minHeight = 1): Set<VoxelEntry> {
    const tops = new Map<string, number>();
    const exposed = new Set<VoxelEntry>();
    // 先记下每个半格的最高点。玻璃、半砖和小摆件也会挡住下方的雪。
    for (const layer of layers) {
      for (const b of layer.map.values()) {
        const top = b.y + b.sy / 2;
        for (let x = Math.floor(2 * b.x - b.sx); x < 2 * b.x + b.sx; x++) {
          for (let z = Math.floor(2 * b.z - b.sz); z < 2 * b.z + b.sz; z++) {
            const key = x + ',' + z;
            if (top > (tops.get(key) ?? -Infinity)) tops.set(key, top);
          }
        }
      }
    }
    for (const layer of layers) {
      blocks: for (const b of layer.map.values()) {
        if (b.kind === 'glass' || b.kind === 'water' || b.sx < 1 || b.sz < 1 || b.sy < minHeight) continue;
        const top = b.y + b.sy / 2;
        for (let x = Math.floor(2 * b.x - b.sx); x < 2 * b.x + b.sx; x++) {
          for (let z = Math.floor(2 * b.z - b.sz); z < 2 * b.z + b.sz; z++) {
            if (tops.get(x + ',' + z)! > top) continue blocks;
          }
        }
        exposed.add(b);
      }
    }
    return exposed;
  }

  /** 每座岛按材质合并静态面，剔除相邻整方块之间不可见的面。 */
  compile(
    materials: ReturnType<typeof createVoxelMaterials>,
    options?: { snowCaps?: boolean | ReadonlySet<VoxelEntry> }
  ): THREE.Group {
    const batch = () => ({
      pos: [] as number[],
      norm: [] as number[],
      uv: [] as number[],
      colors: [] as number[],
      indices: [] as number[],
    });
    const snowSurface = options?.snowCaps === true ? VoxelBuilder.snowSurface([this]) : options?.snowCaps;
    const batches = { block: batch(), leaves: batch(), lamp: batch(), glass: batch(), water: batch() };
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const { position, normal, uv } = cube.attributes;
    const group = new THREE.Group();
    const color = new THREE.Color();
    for (const b of this.map.values()) {
      const { x, y, z, kind, sx, sy, sz } = b;
      const target =
        batches[kind === 'glass' || kind === 'water' || kind === 'lamp' || kind === 'leaves' ? kind : 'block'];
      color.setHex(
        kind === 'grass' || kind === 'water'
          ? (this.tint[kind] ?? 0xffffff)
          : kind === 'dirt'
            ? 0xffffff
            : b.color
      );
      const whole = sx === 1 && sy === 1 && sz === 1;
      for (let side = 0; side < 6; side++) {
        const start = side * 4;
        const nx = normal.getX(start),
          ny = normal.getY(start),
          nz = normal.getZ(start);
        if (whole) {
          const adjacent = this.map.get([x + nx, y + ny, z + nz, 1, 1, 1].join(','));
          if (adjacent && (adjacent.kind === kind || (adjacent.kind !== 'glass' && adjacent.kind !== 'water')))
            continue;
        }
        const id = kind === 'grass' && ny !== 0 ? (ny > 0 ? 8 : 1) : tiles[kind];
        const cut = kind === 'cutLog' && ny !== 0;
        const tileId = cut ? 15 : id;
        const base = target.pos.length / 3;
        const light =
          (ny < 0 ? 0.76 : nx !== 0 ? 0.92 : 1) *
          (kind === 'lamp' ? 1 : 0.96 + hash2(x + z * 3, y + z) * 0.00034);
        for (let i = start; i < start + 4; i++) {
          target.pos.push(x + sx * position.getX(i), y + sy * position.getY(i), z + sz * position.getZ(i));
          target.norm.push(nx, ny, nz);
          target.uv.push(
            ((tileId % 4) * 32 + 8 + 16 * uv.getX(i)) / 128,
            1 - (Math.floor(tileId / 4) * 32 + 8 + 16 * (1 - uv.getY(i))) / 128
          );
          if (cut) target.colors.push(light, light, light);
          else target.colors.push(color.r * light, color.g * light, color.b * light);
        }
        for (let i = side * 6; i < side * 6 + 6; i++) target.indices.push(base + cube.index!.getX(i) - start);
      }
    }
    if (snowSurface) {
      const snow = batch();
      const h = 1 / 8;
      for (const b of this.map.values()) {
        if (!snowSurface.has(b)) continue;
        const { x, y, z, sx, sy, sz } = b;
        const cy = y + (sy + h) / 2;
        for (let side = 0; side < 6; side++) {
          const start = side * 4;
          const nx = normal.getX(start),
            ny = normal.getY(start),
            nz = normal.getZ(start);
          if (ny < 0) continue;
          // 连片雪面不生成内部侧壁。
          if (!ny && sx === 1 && sy === 1 && sz === 1) {
            const neighbor = this.map.get([x + nx, y, z + nz, 1, 1, 1].join(','));
            if (neighbor && snowSurface.has(neighbor)) continue;
          }
          const base = snow.pos.length / 3;
          const cr = ny > 0 ? 1 : nx !== 0 ? 0.9 : 0.94;
          const cg = ny > 0 ? 1 : nx !== 0 ? 0.94 : 0.97;
          const cb = ny > 0 ? 1 : nx !== 0 ? 0.99 : 1;
          for (let i = start; i < start + 4; i++) {
            snow.pos.push(x + sx * position.getX(i), cy + h * position.getY(i), z + sz * position.getZ(i));
            snow.norm.push(nx, ny, nz);
            snow.uv.push(
              (8 + 16 * uv.getX(i)) / 128,
              1 - (72 + 16 * (1 - uv.getY(i))) / 128
            );
            snow.colors.push(cr, cg, cb);
          }
          for (let i = side * 6; i < side * 6 + 6; i++) snow.indices.push(base + cube.index!.getX(i) - start);
        }
      }
      if (snow.pos.length) {
        const snowGeo = new THREE.BufferGeometry();
        snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(snow.pos, 3));
        snowGeo.setAttribute('normal', new THREE.Float32BufferAttribute(snow.norm, 3));
        snowGeo.setAttribute('uv', new THREE.Float32BufferAttribute(snow.uv, 2));
        snowGeo.setAttribute('color', new THREE.Float32BufferAttribute(snow.colors, 3));
        snowGeo.setIndex(snow.indices);
        const snowMesh = new THREE.Mesh(snowGeo, materials.snowCap);
        snowMesh.castShadow = false;
        snowMesh.receiveShadow = true;
        snowMesh.visible = false;
        snowMesh.name = 'snowCap';
        group.add(snowMesh);
      }
    }
    cube.dispose();
    for (const key of Object.keys(batches) as (keyof typeof batches)[]) {
      const b = batches[key];
      if (!b.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.colors, 3));
      geo.setIndex(b.indices);
      const mesh = new THREE.Mesh(geo, materials[key]);
      mesh.castShadow = key === 'block' || key === 'leaves';
      mesh.receiveShadow = key === 'block' || key === 'leaves';
      mesh.name = key;
      group.add(mesh);
    }
    return group;
  }
}

export function adjustColor(hex: number, delta: number): number {
  const r = Math.min(255, Math.max(0, ((hex >> 16) & 255) + delta));
  const g = Math.min(255, Math.max(0, ((hex >> 8) & 255) + delta));
  const b = Math.min(255, Math.max(0, (hex & 255) + delta));
  return (r << 16) | (g << 8) | b;
}
