import * as THREE from 'three';

export type VoxelKind =
  | 'grass'
  | 'dirt'
  | 'stone'
  | 'stoneBrick'
  | 'cobble'
  | 'log'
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

function makeCanvasTex(draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 16;
  const ctx = cv.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTextures() {
  const grassTop = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#5e9d3e';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const h = hash2(x, y);
        if (h < 42) {
          ctx.fillStyle = '#4e8a31';
          ctx.fillRect(x, y, 1, 1);
        } else if (h > 205) {
          ctx.fillStyle = '#73b34f';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });

  const dirtTex = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#7c573b';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const h = hash2(x + 3, y + 7);
        if (h < 38) {
          ctx.fillStyle = '#62422b';
          ctx.fillRect(x, y, 1, 1);
        } else if (h > 212) {
          ctx.fillStyle = '#946b4b';
          ctx.fillRect(x, y, 1, 1);
        } else if (h > 195 && h <= 212) {
          ctx.fillStyle = '#6e7278';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });

  const grassSide = makeCanvasTex((ctx) => {
    // 泥土底
    ctx.fillStyle = '#7c573b';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 3; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const h = hash2(x + 5, y + 11);
        if (h < 40) {
          ctx.fillStyle = '#62422b';
          ctx.fillRect(x, y, 1, 1);
        } else if (h > 215) {
          ctx.fillStyle = '#946b4b';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // 顶部草皮垂边
    for (let x = 0; x < 16; x++) {
      const drop = 2 + (hash2(x, 1) % 3);
      for (let y = 0; y < drop; y++) {
        ctx.fillStyle = y === drop - 1 ? '#4b862e' : '#5e9d3e';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const stone = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#eceef2';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const h = hash2(x * 2, y);
        if (h < 45) {
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.fillRect(x, y, 2, 1);
        } else if (h > 220) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });

  const stoneBrick = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#f2f3f5';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(7, 0, 1, 7);
    ctx.fillRect(15, 8, 1, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 8, 16, 1);
  });

  const cobble = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#eaecef';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const [rx, ry, rw, rh] of [
      [0, 0, 7, 5],
      [8, 0, 8, 6],
      [0, 6, 9, 5],
      [10, 7, 6, 4],
      [0, 12, 6, 4],
      [7, 12, 9, 4],
    ]) {
      ctx.strokeStyle = 'rgba(0,0,0,0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    }
  });

  const logSide = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#f3ede4';
    ctx.fillRect(0, 0, 16, 16);
    for (let x = 0; x < 16; x++) {
      if (x % 3 === 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x, 0, 1, 16);
      } else if (x % 4 === 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(x, 0, 1, 16);
      }
    }
  });

  const plank = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#f6efe6';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, 3, 16, 1);
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(0, 11, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(5, 0, 1, 3);
    ctx.fillRect(12, 4, 1, 3);
    ctx.fillRect(3, 8, 1, 3);
    ctx.fillRect(10, 12, 1, 3);
  });

  const leaves = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#edf5e8';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const h = hash2(x, y);
        if (h < 58) {
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(x, y, 1, 1);
        } else if (h > 210) {
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });

  const lamp = makeCanvasTex((ctx) => {
    // 精致海晶灯 / 灯笼框架纹理
    ctx.fillStyle = '#fff9eb';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(60, 45, 25, 0.35)';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillRect(0, 0, 2, 16);
    ctx.fillRect(14, 0, 2, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(4, 4, 8, 8);
  });

  const water = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#3d85e8';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(2, 3, 5, 1);
    ctx.fillRect(9, 8, 4, 1);
    ctx.fillRect(4, 13, 6, 1);
  });

  const glass = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#bde6fa';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillRect(3, 3, 2, 2);
    ctx.fillRect(4, 4, 2, 2);
  });

  const solid = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
  });

  return {
    grassTop,
    grassSide,
    dirtTex,
    stone,
    stoneBrick,
    cobble,
    logSide,
    plank,
    leaves,
    lamp,
    water,
    glass,
    solid,
  };
}

export interface CompiledVoxels {
  group: THREE.Group;
  lampMaterial: THREE.MeshStandardMaterial;
  totalBlocks: number;
}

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

  compile(): CompiledVoxels {
    const buckets: Record<VoxelKind, VoxelEntry[]> = {
      grass: [],
      dirt: [],
      stone: [],
      stoneBrick: [],
      cobble: [],
      log: [],
      plank: [],
      leaves: [],
      lamp: [],
      water: [],
      glass: [],
      solid: [],
    };

    for (const entry of this.map.values()) {
      buckets[entry.kind].push(entry);
    }

    const tex = createTextures();
    const group = new THREE.Group();
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    const grassSideMat = new THREE.MeshStandardMaterial({ map: tex.grassSide, roughness: 0.9 });
    const grassTopMat = new THREE.MeshStandardMaterial({ map: tex.grassTop, roughness: 0.9 });
    const grassBotMat = new THREE.MeshStandardMaterial({ map: tex.dirtTex, roughness: 0.95 });

    const lampMat = new THREE.MeshStandardMaterial({
      map: tex.lamp,
      roughness: 0.32,
      metalness: 0.05,
      emissive: new THREE.Color(0xffc978),
      emissiveIntensity: 0.25,
    });

    const matMap: Record<VoxelKind, THREE.Material | THREE.Material[]> = {
      grass: [grassSideMat, grassSideMat, grassTopMat, grassBotMat, grassSideMat, grassSideMat],
      dirt: new THREE.MeshStandardMaterial({ map: tex.dirtTex, roughness: 0.94 }),
      stone: new THREE.MeshStandardMaterial({ map: tex.stone, roughness: 0.88 }),
      stoneBrick: new THREE.MeshStandardMaterial({ map: tex.stoneBrick, roughness: 0.84 }),
      cobble: new THREE.MeshStandardMaterial({ map: tex.cobble, roughness: 0.9 }),
      log: new THREE.MeshStandardMaterial({ map: tex.logSide, roughness: 0.9 }),
      plank: new THREE.MeshStandardMaterial({ map: tex.plank, roughness: 0.86 }),
      leaves: new THREE.MeshStandardMaterial({ map: tex.leaves, roughness: 0.94 }),
      lamp: lampMat,
      water: new THREE.MeshStandardMaterial({
        map: tex.water,
        roughness: 0.14,
        metalness: 0.14,
        transparent: true,
        opacity: 0.8,
      }),
      glass: new THREE.MeshStandardMaterial({
        map: tex.glass,
        roughness: 0.12,
        metalness: 0.08,
        transparent: true,
        opacity: 0.48,
      }),
      solid: new THREE.MeshStandardMaterial({ map: tex.solid, roughness: 0.82 }),
    };

    const dummy = new THREE.Object3D();
    const colorObj = new THREE.Color();

    (Object.keys(buckets) as VoxelKind[]).forEach((kind) => {
      const list = buckets[kind];
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(boxGeo, matMap[kind], list.length);
      mesh.castShadow = kind !== 'water' && kind !== 'glass';
      mesh.receiveShadow = kind !== 'water' && kind !== 'glass';

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        dummy.position.set(b.x, b.y, b.z);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        // 草方块贴图自身带草绿与棕土双色，只做极轻微亮度抖动不覆写色相
        if (kind === 'grass' || kind === 'dirt' || kind === 'water') {
          colorObj.setHex(0xffffff);
        } else {
          colorObj.setHex(b.color);
        }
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
