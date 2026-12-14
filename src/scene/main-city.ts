import { VoxelBuilder, adjustColor } from './voxel-builder';

export const PALETTE = {
  grass: 0xffffff,
  grassPath: 0xc8ad6d,
  dirt: 0x7b583d,
  stone: 0x858990,
  deepslate: 0x454952,
  bedrock: 0x262932,
  cobble: 0x7a7f86,
  stoneBrick: 0x959aa2,
  oakLog: 0x6f5132,
  oakPlank: 0xc5965d,
  darkOak: 0x523925,
  spruceRoof: 0x604332,
  birchLog: 0xe6e4dc,
  quartz: 0xf1ede4,
  sandstone: 0xe5d6a6,
  orangeStripe: 0xe07424,
  redCarpet: 0xc93532,
  water: 0xffffff,
  glass: 0x9cd6f5,
  seaLantern: 0xbff5eb,
  lantern: 0xffc057,
  ironLight: 0xd9dee4,
  ironDark: 0xa0a8b3,
  leafOak: 0x467f30,
  leafDark: 0x376726,
  cherryLeaf: 0xe88db4,
  mushroomRed: 0xc92c2a,
  mushroomWhite: 0xf4efe6,
  wheat: 0xe0b946,
  hay: 0xcf9f2e,
  lava: 0xf25b1d,
  flowerRed: 0xd93c36,
  flowerYellow: 0xf0cc3a,
};

export function buildMainCity(vb: VoxelBuilder): void {
  const HEX_R = 29;

  // 1. 浮空地形盘（表面草方块 + 外缘清晰可见的泥土/石头/深板岩/基岩地质剖面）
  for (let x = -66; x <= 66; x++) {
    for (let z = -66; z <= 66; z++) {
      const dist = Math.hypot(x, z);
      const edgeNoise = Math.sin(x * 0.14) * 3.2 + Math.cos(z * 0.15) * 3.2;
      if (dist > 61 + edgeNoise) continue;

      vb.set(x, 0, z, PALETTE.grass, 'grass');

      if (dist > 56 + edgeNoise) {
        vb.set(x, -1, z, PALETTE.dirt, 'dirt');
        vb.set(x, -2, z, PALETTE.stone, 'stone');
        if (dist < 59 + edgeNoise) {
          vb.set(x, -3, z, PALETTE.deepslate, 'stone');
          if (((x + z) & 1) === 0) {
            vb.set(x, -4, z, PALETTE.bedrock, 'cobble');
          }
        }
      }
    }
  }

  // 2. 六边形城墙
  const hexVertices: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI / 3) * i + Math.PI / 6;
    hexVertices.push([Math.round(Math.cos(ang) * HEX_R), Math.round(Math.sin(ang) * HEX_R)]);
  }

  for (let i = 0; i < 6; i++) {
    const [x1, z1] = hexVertices[i];
    const [x2, z2] = hexVertices[(i + 1) % 6];
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1)) * 2;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const wx = Math.round(x1 + (x2 - x1) * t);
      const wz = Math.round(z1 + (z2 - z1) * t);
      if (Math.abs(wx) <= 2 || Math.abs(wz) <= 2) continue;

      const isWest = wx < -12;
      const isEast = wx > 16;

      if (isWest) {
        vb.set(wx, 1, wz, PALETTE.quartz, 'stoneBrick');
        vb.set(wx, 2, wz, PALETTE.glass, 'glass');
        vb.set(wx, 3, wz, s % 6 === 0 ? PALETTE.seaLantern : PALETTE.quartz, s % 6 === 0 ? 'lamp' : 'solid');
      } else if (isEast) {
        vb.set(wx, 1, wz, PALETTE.leafDark, 'leaves');
        vb.set(wx, 2, wz, PALETTE.leafOak, 'leaves');
        if (s % 7 === 0) {
          vb.set(wx, 3, wz, PALETTE.oakLog, 'log');
          vb.set(wx, 4, wz, PALETTE.lantern, 'lamp');
        }
      } else {
        vb.set(wx, 1, wz, PALETTE.stoneBrick, 'stoneBrick');
        vb.set(wx, 2, wz, PALETTE.oakPlank, 'plank');
        vb.set(wx, 3, wz, s % 5 === 0 ? PALETTE.lantern : PALETTE.oakLog, s % 5 === 0 ? 'lamp' : 'log');
      }
    }
  }

  // 3. 四条橙色对角步道
  for (let r = 10; r <= 26; r++) {
    vb.set(r, 0, r, PALETTE.orangeStripe, 'solid');
    vb.set(-r, 0, r, PALETTE.orangeStripe, 'solid');
    vb.set(r, 0, -r, PALETTE.orangeStripe, 'solid');
    vb.set(-r, 0, -r, PALETTE.orangeStripe, 'solid');
  }

  // 4. 中央圆环出生点广场 + 护城水渠 + 4木桥
  for (let x = -11; x <= 11; x++) {
    for (let z = -11; z <= 11; z++) {
      const d = Math.hypot(x, z);
      if (d <= 6.2) {
        const isQuadA = (x >= 0 && z >= 0) || (x < 0 && z < 0);
        const isCross = x === 0 || z === 0;
        const col = isCross ? PALETTE.stoneBrick : isQuadA ? PALETTE.quartz : PALETTE.sandstone;
        vb.set(x, 0, z, col, isCross ? 'stoneBrick' : 'solid');
      } else if (d <= 7.4) {
        vb.set(x, 1, z, PALETTE.stoneBrick, 'stoneBrick');
      } else if (d <= 9.8) {
        vb.set(x, 0, z, PALETTE.water, 'water');
      }
    }
  }

  for (const [lx, lz] of [
    [4, 4],
    [-4, 4],
    [4, -4],
    [-4, -4],
  ]) {
    vb.set(lx, 1, lz, PALETTE.seaLantern, 'lamp');
  }

  for (let i = 6; i <= 11; i++) {
    for (let w = -1; w <= 1; w++) {
      vb.set(i, 1, w, PALETTE.oakPlank, 'plank');
      vb.set(-i, 1, w, PALETTE.oakPlank, 'plank');
      vb.set(w, 1, i, PALETTE.oakPlank, 'plank');
      vb.set(w, 1, -i, PALETTE.oakPlank, 'plank');
    }
  }

  vb.fillBox(-1, 0, -1, 1, 0, 1, PALETTE.ironLight, 'solid');
  vb.set(0, 1, 0, PALETTE.seaLantern, 'lamp');

  // 5. 高空悬浮海晶灯球体
  const orbY = 26;
  const orbR = 4.2;
  for (let dx = -4; dx <= 4; dx++) {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dz = -4; dz <= 4; dz++) {
        const d = Math.hypot(dx, dy * 1.15, dz);
        if (d >= 2.9 && d <= orbR) {
          const isCrossLantern = dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz);
          vb.set(
            dx,
            orbY + dy,
            dz,
            isCrossLantern && Math.abs(dy) <= 2 ? PALETTE.seaLantern : PALETTE.darkOak,
            isCrossLantern && Math.abs(dy) <= 2 ? 'lamp' : 'plank'
          );
        }
      }
    }
  }

  // 6. 东侧：双层深色橡木公会主大厅
  for (let x = 12; x <= 17; x++) {
    for (let z = -1; z <= 1; z++) {
      vb.set(x, 0, z, ((x + z) & 1) === 0 ? PALETTE.stoneBrick : PALETTE.cobble, ((x + z) & 1) === 0 ? 'stoneBrick' : 'cobble');
    }
  }
  vb.set(14, 1, -2, PALETTE.flowerRed, 'solid');
  vb.set(15, 1, 2, PALETTE.flowerRed, 'solid');
  vb.set(13, 1, 2, PALETTE.flowerYellow, 'solid');
  for (let x = 16; x <= 18; x++) {
    for (let z = -1; z <= 1; z++) {
      vb.set(x, 0, z, ((x + z) & 1) === 0 ? PALETTE.redCarpet : PALETTE.quartz, 'solid');
    }
  }
  for (let x = 18; x <= 25; x++) {
    for (let z = -6; z <= 6; z++) {
      vb.set(x, 0, z, PALETTE.cobble, 'cobble');
      const isPerimeter = x === 18 || x === 25 || z === -6 || z === 6;
      const isBeam = (x === 18 || x === 25) && (z === -6 || z === 0 || z === 6);
      if (isPerimeter) {
        for (let y = 1; y <= 6; y++) {
          if (x === 18 && Math.abs(z) <= 1 && y <= 3) continue;
          const isWin = x === 18 && (Math.abs(z) === 3 || Math.abs(z) === 4) && (y === 2 || y === 5);
          if (isWin) {
            vb.set(x, y, z, PALETTE.lantern, 'lamp');
          } else {
            vb.set(x, y, z, isBeam ? PALETTE.darkOak : PALETTE.stoneBrick, isBeam ? 'log' : 'stoneBrick');
          }
        }
      }
    }
  }
  for (let step = 0; step <= 4; step++) {
    const ry = 7 + step;
    for (let z = -7; z <= 7; z++) {
      const xStart = 17 + step;
      const xEnd = 26 - step;
      if (xStart <= xEnd) {
        for (let x = xStart; x <= xEnd; x++) {
          const isTruss = z === -7 || z === 0 || z === 7;
          vb.set(x, ry, z, isTruss ? PALETTE.darkOak : PALETTE.spruceRoof, 'plank');
        }
      }
    }
  }
  vb.tree(19, 1, -11, 5, PALETTE.oakLog, PALETTE.leafDark, 3);
  vb.tree(19, 1, 11, 5, PALETTE.oakLog, PALETTE.leafDark, 3);

  // 7. 南侧：巨型树桩屋 + 顶阁 + 樱花树 + 蘑菇 + 铁斧 + 铁剑
  const sx0 = 0;
  const sz0 = 20;
  for (let dx = -5; dx <= 5; dx++) {
    for (let dz = -5; dz <= 5; dz++) {
      const d = Math.hypot(dx, dz);
      if (d <= 5.4 && d >= 3.9) {
        for (let y = 1; y <= 6; y++) {
          if (dz < -3 && Math.abs(dx) <= 1 && y <= 2) continue;
          if (dz < -3 && Math.abs(dx) <= 2 && (y === 4 || y === 5)) {
            vb.set(sx0 + dx, y, sz0 + dz, PALETTE.lantern, 'lamp');
          } else {
            vb.set(sx0 + dx, y, sz0 + dz, PALETTE.oakLog, 'log');
          }
        }
      } else if (d < 3.9) {
        vb.set(sx0 + dx, 6, sz0 + dz, PALETTE.oakPlank, 'plank');
      }
    }
  }
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      const isWall = Math.abs(dx) === 3 || Math.abs(dz) === 3;
      if (isWall) {
        for (let y = 7; y <= 9; y++) {
          const win = dz === -3 && Math.abs(dx) <= 1 && y === 8;
          vb.set(sx0 + dx, y, sz0 + dz, win ? PALETTE.lantern : PALETTE.oakPlank, win ? 'lamp' : 'plank');
        }
      }
    }
  }
  for (let step = 0; step <= 3; step++) {
    for (let dx = -4 + step; dx <= 4 - step; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        if (Math.abs(dx) === 4 - step || step === 3) {
          vb.set(sx0 + dx, 10 + step, sz0 + dz, PALETTE.stoneBrick, 'stoneBrick');
        }
      }
    }
  }
  vb.tree(6, 1, 20, 5, PALETTE.darkOak, PALETTE.cherryLeaf, 2);
  for (let y = 1; y <= 5; y++) vb.set(-6, y, 20, PALETTE.mushroomWhite, 'solid');
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
      const isDot = (dx + dz) % 2 === 0;
      vb.set(-6 + dx, 6, 20 + dz, isDot ? PALETTE.mushroomWhite : PALETTE.mushroomRed, 'solid');
      if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) {
        vb.set(-6 + dx, 7, 20 + dz, PALETTE.mushroomRed, 'solid');
      }
    }
  }
  for (let i = 0; i <= 7; i++) {
    vb.set(-4 - i, 2 + i, 17, PALETTE.darkOak, 'log');
  }
  for (let ax = -11; ax <= -8; ax++) {
    for (let ay = 6; ay <= 10; ay++) {
      vb.set(ax, ay, 17, ax === -11 ? PALETTE.ironLight : PALETTE.ironDark, 'stoneBrick');
    }
  }
  for (let i = 0; i <= 8; i++) {
    const col = i < 2 ? PALETTE.darkOak : i === 2 ? PALETTE.ironDark : PALETTE.ironLight;
    vb.set(-5 - i, 1, 13 + Math.round(i * 0.2), col, i < 2 ? 'plank' : 'stoneBrick');
    if (i === 2) {
      vb.set(-5 - i, 1, 12, PALETTE.ironDark, 'stoneBrick');
      vb.set(-5 - i, 1, 14, PALETTE.ironDark, 'stoneBrick');
    }
  }

  // 8. 北侧：海晶灯橡木凉亭
  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      vb.set(dx, 1, -20 + dz, PALETTE.oakPlank, 'plank');
    }
  }
  vb.set(-4, 1, -19, PALETTE.seaLantern, 'lamp');
  vb.set(-4, 1, -21, PALETTE.seaLantern, 'lamp');
  vb.set(4, 1, -19, PALETTE.seaLantern, 'lamp');
  vb.set(4, 1, -21, PALETTE.seaLantern, 'lamp');
  for (const [px, pz] of [
    [-3, -18],
    [3, -18],
    [-3, -22],
    [3, -22],
  ]) {
    for (let y = 2; y <= 4; y++) vb.set(px, y, pz, PALETTE.oakLog, 'log');
  }
  vb.fillBox(-4, 5, -23, 4, 5, -17, PALETTE.oakPlank, 'plank');
  vb.fillBox(-3, 6, -22, 3, 6, -18, PALETTE.oakPlank, 'plank');
  vb.tree(-4, 1, -25, 5, PALETTE.oakLog, PALETTE.leafOak, 2);
  vb.tree(4, 1, -25, 5, PALETTE.oakLog, PALETTE.leafOak, 2);

  // 9. 西侧：浮空瀑布双生岛 + 螺旋彩色跑酷方块
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (Math.hypot(dx, dz) <= 2.3) {
        vb.set(-18 + dx, 0, 7 + dz, PALETTE.water, 'water');
      }
    }
  }
  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      if (Math.hypot(dx * 0.9, dz * 1.1) <= 3.8) {
        vb.set(-18 + dx, 12, 2 + dz, PALETTE.grass, 'grass');
        vb.set(-18 + dx, 11, 2 + dz, PALETTE.dirt, 'dirt');
        if (Math.hypot(dx, dz) <= 2.0) {
          vb.set(-18 + dx, 10, 2 + dz, PALETTE.stone, 'stone');
        }
      }
    }
  }
  vb.tree(-19, 13, 1, 4, PALETTE.birchLog, PALETTE.leafOak, 2);
  for (let y = 1; y <= 12; y++) {
    vb.set(-18, y, 6, PALETTE.water, 'water');
    if (y >= 4 && y <= 11 && y % 2 === 0) {
      vb.set(-15, y, 2, PALETTE.leafOak, 'leaves');
    }
  }

  const parkourColors = [0xe874b6, 0x65c93a, 0xf2c938, 0x33a6e0, 0x8b44c9, 0xd63636, 0xeb8428, 0x56c7b8];
  const steps = 22;
  for (let i = 0; i < steps; i++) {
    const angle = 2.3 + i * 0.42;
    const radius = 12 - i * 0.36;
    const px = Math.round(Math.cos(angle) * radius);
    const pz = Math.round(Math.sin(angle) * radius);
    const py = 1 + i * 1.05;
    vb.set(px, py, pz, parkourColors[i % parkourColors.length], 'solid', 1.5, 0.7, 1.5);
  }

  for (const [tx, tz] of [
    [-20, -14],
    [-21, 16],
    [13, -18],
    [15, 17],
  ]) {
    vb.tree(tx, 1, tz, 4, PALETTE.oakLog, adjustColor(PALETTE.leafOak, -8), 2);
  }
}
