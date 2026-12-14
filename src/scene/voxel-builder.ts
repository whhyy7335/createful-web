import * as THREE from 'three';

export type VoxelKind = 'solid' | 'leaves' | 'lamp' | 'water' | 'glass';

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

/**
 * 生成 16x16 轻量 MC 像素边缘纹理，让同色相邻方块之间也有立体块感，
 * 避免一大片草地或木墙糊成平面色块。
 */
function createPixelBlockTexture(kind: 'solid' | 'leaves' | 'lamp'): THREE.CanvasTexture {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isEdge = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const hash = ((x * 73856093) ^ (y * 19349663)) & 255;

      if (kind === 'leaves') {
        if (hash < 45) {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(x, y, 1, 1);
        } else if (hash > 215) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(x, y, 1, 1);
        }
      } else if (kind === 'lamp') {
        if (isEdge) {
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.fillRect(x, y, 1, 1);
        } else if (x >= 4 && x <= 11 && y >= 4 && y <= 11) {
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fillRect(x, y, 1, 1);
        }
      } else {
        if (isEdge) {
          ctx.fillStyle = 'rgba(0,0,0,0.10)';
          ctx.fillRect(x, y, 1, 1);
        } else if (hash < 32) {
          ctx.fillStyle = 'rgba(0,0,0,0.06)';
          ctx.fillRect(x, y, 1, 1);
        } else if (hash > 228) {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CompiledVoxels {
  group: THREE.Group;
  lampMaterial: THREE.MeshStandardMaterial;
  totalBlocks: number;
}

/**
 * 批量体素收集器：使用 key 去重后编译成最多 5 个 THREE.InstancedMesh，
 * 用极少 Draw Call 渲染数千块体素，保证核显和手机都能流畅跑 60fps。
 */
export class VoxelBuilder {
  private map = new Map<string, VoxelEntry>();

  set(
    x: number,
    y: number,
    z: number,
    color: number,
    kind: VoxelKind = 'solid',
    sx = 1,
    sy = 1,
    sz = 1
  ): void {
    const rx = Math.round(x * 2) / 2;
    const ry = Math.round(y * 2) / 2;
    const rz = Math.round(z * 2) / 2;
    const key = `${rx},${ry},${rz},${sx},${sy},${sz}`;
    this.map.set(key, { x: rx, y: ry, z: rz, sx, sy, sz, color, kind });
  }

  has(x: number, y: number, z: number): boolean {
    const rx = Math.round(x * 2) / 2;
    const ry = Math.round(y * 2) / 2;
    const rz = Math.round(z * 2) / 2;
    return this.map.has(`${rx},${ry},${rz},1,1,1`);
  }

  remove(x: number, y: number, z: number): void {
    const rx = Math.round(x * 2) / 2;
    const ry = Math.round(y * 2) / 2;
    const rz = Math.round(z * 2) / 2;
    this.map.delete(`${rx},${ry},${rz},1,1,1`);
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

  /**
   * 放置一棵典型 MC 橡树 / 白桦 / 樱花树
   */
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
      this.set(cx, baseY + i, cz, trunkColor, 'solid');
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

  compile(): CompiledVoxels {
    const buckets: Record<VoxelKind, VoxelEntry[]> = {
      solid: [],
      leaves: [],
      lamp: [],
      water: [],
      glass: [],
    };

    for (const entry of this.map.values()) {
      buckets[entry.kind].push(entry);
    }

    const group = new THREE.Group();
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    const solidMat = new THREE.MeshStandardMaterial({
      map: createPixelBlockTexture('solid'),
      roughness: 0.88,
      metalness: 0.04,
    });

    const leavesMat = new THREE.MeshStandardMaterial({
      map: createPixelBlockTexture('leaves'),
      roughness: 0.94,
      metalness: 0.02,
    });

    const lampMat = new THREE.MeshStandardMaterial({
      map: createPixelBlockTexture('lamp'),
      roughness: 0.35,
      metalness: 0.05,
      emissive: new THREE.Color(0xffb84d),
      emissiveIntensity: 0.35,
    });

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.15,
      metalness: 0.05,
      transparent: true,
      opacity: 0.45,
    });

    const matMap: Record<VoxelKind, THREE.MeshStandardMaterial> = {
      solid: solidMat,
      leaves: leavesMat,
      lamp: lampMat,
      water: waterMat,
      glass: glassMat,
    };

    const dummy = new THREE.Object3D();
    const colorObj = new THREE.Color();

    (Object.keys(buckets) as VoxelKind[]).forEach((kind) => {
      const list = buckets[kind];
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(boxGeo, matMap[kind], list.length);
      mesh.castShadow = kind === 'solid' || kind === 'leaves';
      mesh.receiveShadow = kind !== 'water' && kind !== 'glass';

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        dummy.position.set(b.x, b.y, b.z);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        colorObj.setHex(b.color);
        mesh.setColorAt(i, colorObj);
      }

      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.name = `voxels-${kind}`;
      group.add(mesh);
    });

    return {
      group,
      lampMaterial: lampMat,
      totalBlocks: this.map.size,
    };
  }
}

export function adjustColor(hex: number, delta: number): number {
  const r = Math.min(255, Math.max(0, ((hex >> 16) & 255) + delta));
  const g = Math.min(255, Math.max(0, ((hex >> 8) & 255) + delta));
  const b = Math.min(255, Math.max(0, (hex & 255) + delta));
  return (r << 16) | (g << 8) | b;
}
