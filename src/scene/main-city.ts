import { VoxelBuilder, adjustColor } from './voxel-builder';

// MC 经典材质色板
export const PALETTE = {
  grass: 0x5d9941,
  grassLight: 0x6ca94a,
  grassPath: 0xc2a868,
  dirt: 0x7b583d,
  stone: 0x7d8084,
  deepslate: 0x3b3e46,
  bedrock: 0x1e2026,
  cobble: 0x707479,
  stoneBrick: 0x8a8f96,
  oakLog: 0x5d4329,
  oakPlank: 0xb88b55,
  darkOak: 0x452f1d,
  spruceRoof: 0x52392b,
  birchLog: 0xe6e4dc,
  quartz: 0xeeeae1,
  sandstone: 0xe1d3a2,
  orangeStripe: 0xe07424,
  redCarpet: 0xc93532,
  water: 0x377be0,
  glass: 0x9cd6f5,
  seaLantern: 0xbff5eb,
  lantern: 0xffb347,
  ironLight: 0xd4d9df,
  ironDark: 0x9aa2ad,
  leafOak: 0x3c6e29,
  leafDark: 0x2f5920,
  cherryLeaf: 0xe88db4,
  mushroomRed: 0xc92c2a,
  mushroomWhite: 0xf4efe6,
  wheat: 0xddb644,
  hay: 0xc99c2c,
  lava: 0xf25b1d,
  flowerRed: 0xd93c36,
  flowerYellow: 0xf0cc3a,
};

/**
 * 搭建创见服务器主城（完全依据真实主城俯瞰与8张截图元素还原）：
 * 1. 六边形城墙（西侧白色石英玻璃墙、南北木砖墙、东侧树篱灯柱）
 * 2. 中央四象限石英/砂岩出生点广场 + 石砖圈 + 环形水渠 + 4座木桥 + 4条橙色对角线
 * 3. 中央信标底座 + 空中悬浮木质海晶灯球体
 * 4. 东侧双层深色橡木公会大厅（红白格地毯 + 石板花径）
 * 5. 南侧巨型树桩屋 + 顶阁 + 樱花树 + 红白毒蘑菇 + 巨型斜插铁斧 + 巨型草地铁剑
 * 6. 北侧阶梯橡木凉亭（海晶灯嵌边）
 * 7. 西侧双生浮空瀑布小岛 + 螺旋上升彩色跑酷方块
 */
export function buildMainCity(vb: VoxelBuilder): void {
  const HEX_R = 29;

  // 1. 基础地形盘（草地表面 y=0，并向下延伸出地层剖面边缘，呼应地下深潜主题）
  for (let x = -66; x <= 66; x++) {
    for (let z = -66; z <= 66; z++) {
      const dist = Math.hypot(x, z);
      // 柔和的有机浮空大陆轮廓
      const edgeNoise = Math.sin(x * 0.14) * 3.2 + Math.cos(z * 0.15) * 3.2;
      if (dist > 61 + edgeNoise) continue;

      const isGrassAlt = ((x * 13 + z * 29) & 3) === 0;
      vb.set(x, 0, z, isGrassAlt ? PALETTE.grassLight : PALETTE.grass, 'solid');

      // 只在大陆最外缘铺设地层剖面裙边，大幅节省体素数量同时做出地质分层美感
      if (dist > 56 + edgeNoise) {
        vb.set(x, -1, z, PALETTE.dirt, 'solid');
        vb.set(x, -2, z, PALETTE.stone, 'solid');
        if (dist < 59 + edgeNoise) {
          vb.set(x, -3, z, PALETTE.deepslate, 'solid');
          if (((x + z) & 1) === 0) {
            vb.set(x, -4, z, PALETTE.bedrock, 'solid');
          }
        }
      }
    }
  }

  // 2. 六边形城墙（匹配俯视图：西边呈白色石英弧/折墙，其余边为橡木砖墙+树篱）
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

      // 留出四个正方向聚落道路出口
      if (Math.abs(wx) <= 2 || Math.abs(wz) <= 2) continue;

      const isWest = wx < -12;
      const isEast = wx > 16;

      if (isWest) {
        vb.set(wx, 1, wz, PALETTE.quartz, 'solid');
        vb.set(wx, 2, wz, PALETTE.glass, 'glass');
        vb.set(wx, 3, wz, s % 6 === 0 ? PALETTE.seaLantern : PALETTE.quartz, s % 6 === 0 ? 'lamp' : 'solid');
      } else if (isEast) {
        vb.set(wx, 1, wz, PALETTE.leafDark, 'leaves');
        vb.set(wx, 2, wz, PALETTE.leafOak, 'leaves');
        if (s % 7 === 0) {
          vb.set(wx, 3, wz, PALETTE.oakLog, 'solid');
          vb.set(wx, 4, wz, PALETTE.lantern, 'lamp');
        }
      } else {
        vb.set(wx, 1, wz, PALETTE.stoneBrick, 'solid');
        vb.set(wx, 2, wz, PALETTE.oakPlank, 'solid');
        vb.set(wx, 3, wz, s % 5 === 0 ? PALETTE.lantern : PALETTE.oakLog, s % 5 === 0 ? 'lamp' : 'solid');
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
        // 四象限石英与砂岩交替
        const isQuadA = (x >= 0 && z >= 0) || (x < 0 && z < 0);
        const isCross = x === 0 || z === 0;
        const col = isCross ? PALETTE.stoneBrick : isQuadA ? PALETTE.quartz : PALETTE.sandstone;
        vb.set(x, 0, z, col, 'solid');
      } else if (d <= 7.4) {
        vb.set(x, 1, z, PALETTE.stoneBrick, 'solid');
      } else if (d <= 9.8) {
        vb.set(x, 0, z, PALETTE.water, 'water');
      }
    }
  }

  // 出生点广场四个象限角落的微型照明柱
  for (const [lx, lz] of [
    [4, 4],
    [-4, 4],
    [4, -4],
    [-4, -4],
  ]) {
    vb.set(lx, 1, lz, PALETTE.seaLantern, 'lamp');
  }

  // 四向木桥
  for (let i = 6; i <= 11; i++) {
    for (let w = -1; w <= 1; w++) {
      vb.set(i, 1, w, PALETTE.oakPlank, 'solid');
      vb.set(-i, 1, w, PALETTE.oakPlank, 'solid');
      vb.set(w, 1, i, PALETTE.oakPlank, 'solid');
      vb.set(w, 1, -i, PALETTE.oakPlank, 'solid');
    }
  }

  // 中央信标基座
  vb.fillBox(-1, 0, -1, 1, 0, 1, PALETTE.ironLight, 'solid');
  vb.set(0, 1, 0, PALETTE.seaLantern, 'lamp');

  // 5. 高空悬浮海晶灯球体（y=26, x=0, z=0，带十字海晶灯纹路）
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
            isCrossLantern && Math.abs(dy) <= 2 ? 'lamp' : 'solid'
          );
        }
      }
    }
  }

  // 6. 东侧：双层深色橡木公会主大厅（x=18..25, z=-6..6）
  // 石砖门前花径
  for (let x = 12; x <= 17; x++) {
    for (let z = -1; z <= 1; z++) {
      vb.set(x, 0, z, ((x + z) & 1) === 0 ? PALETTE.stoneBrick : PALETTE.cobble, 'solid');
    }
  }
  vb.set(14, 1, -2, PALETTE.flowerRed, 'solid');
  vb.set(15, 1, 2, PALETTE.flowerRed, 'solid');
  vb.set(13, 1, 2, PALETTE.flowerYellow, 'solid');
  // 红白格迎宾地毯
  for (let x = 16; x <= 18; x++) {
    for (let z = -1; z <= 1; z++) {
      vb.set(x, 0, z, ((x + z) & 1) === 0 ? PALETTE.redCarpet : PALETTE.quartz, 'solid');
    }
  }
  // 主大厅墙体与双层结构
  for (let x = 18; x <= 25; x++) {
    for (let z = -6; z <= 6; z++) {
      vb.set(x, 0, z, PALETTE.cobble, 'solid');
      const isPerimeter = x === 18 || x === 25 || z === -6 || z === 6;
      const isBeam = (x === 18 || x === 25) && (z === -6 || z === 0 || z === 6);
      if (isPerimeter) {
        for (let y = 1; y <= 6; y++) {
          // 门洞
          if (x === 18 && Math.abs(z) <= 1 && y <= 3) continue;
          // 发光窗户
          const isWin = x === 18 && (Math.abs(z) === 3 || Math.abs(z) === 4) && (y === 2 || y === 5);
          if (isWin) {
            vb.set(x, y, z, PALETTE.lantern, 'lamp');
          } else {
            vb.set(x, y, z, isBeam ? PALETTE.darkOak : PALETTE.stoneBrick, 'solid');
          }
        }
      }
    }
  }
  // 人字形深色坡屋顶
  for (let step = 0; step <= 4; step++) {
    const ry = 7 + step;
    for (let z = -7; z <= 7; z++) {
      const xStart = 17 + step;
      const xEnd = 26 - step;
      if (xStart <= xEnd) {
        for (let x = xStart; x <= xEnd; x++) {
          const isTruss = z === -7 || z === 0 || z === 7;
          vb.set(x, ry, z, isTruss ? PALETTE.darkOak : PALETTE.spruceRoof, 'solid');
        }
      }
    }
  }
  // 大厅两侧大树
  vb.tree(19, 1, -11, 5, PALETTE.oakLog, PALETTE.leafDark, 3);
  vb.tree(19, 1, 11, 5, PALETTE.oakLog, PALETTE.leafDark, 3);

  // 7. 南侧：巨型树桩屋 + 顶阁 + 樱花树 + 红白蘑菇 + 巨型斜插铁斧 + 巨型铁剑（z=20, x=0）
  const sx0 = 0;
  const sz0 = 20;
  for (let dx = -5; dx <= 5; dx++) {
    for (let dz = -5; dz <= 5; dz++) {
      const d = Math.hypot(dx, dz);
      if (d <= 5.4 && d >= 3.9) {
        for (let y = 1; y <= 6; y++) {
          // 正面大窗与入口门
          if (dz < -3 && Math.abs(dx) <= 1 && y <= 2) continue;
          if (dz < -3 && Math.abs(dx) <= 2 && (y === 4 || y === 5)) {
            vb.set(sx0 + dx, y, sz0 + dz, PALETTE.lantern, 'lamp');
          } else {
            vb.set(sx0 + dx, y, sz0 + dz, PALETTE.oakLog, 'solid');
          }
        }
      } else if (d < 3.9) {
        vb.set(sx0 + dx, 6, sz0 + dz, PALETTE.oakPlank, 'solid');
      }
    }
  }
  // 树桩顶部木阁楼（y=7..11）
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      const isWall = Math.abs(dx) === 3 || Math.abs(dz) === 3;
      if (isWall) {
        for (let y = 7; y <= 9; y++) {
          const win = dz === -3 && Math.abs(dx) <= 1 && y === 8;
          vb.set(sx0 + dx, y, sz0 + dz, win ? PALETTE.lantern : PALETTE.oakPlank, win ? 'lamp' : 'solid');
        }
      }
    }
  }
  // 顶阁石砖屋顶
  for (let step = 0; step <= 3; step++) {
    for (let dx = -4 + step; dx <= 4 - step; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        if (Math.abs(dx) === 4 - step || step === 3) {
          vb.set(sx0 + dx, 10 + step, sz0 + dz, PALETTE.stoneBrick, 'solid');
        }
      }
    }
  }
  // 樱花树（树桩东侧）
  vb.tree(6, 1, 20, 5, PALETTE.darkOak, PALETTE.cherryLeaf, 2);
  // 红白毒蘑菇（树桩西侧）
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
  // 巨型斜插铁斧
  for (let i = 0; i <= 7; i++) {
    vb.set(-4 - i, 2 + i, 17, PALETTE.darkOak, 'solid');
  }
  for (let ax = -11; ax <= -8; ax++) {
    for (let ay = 6; ay <= 10; ay++) {
      vb.set(ax, ay, 17, ax === -11 ? PALETTE.ironLight : PALETTE.ironDark, 'solid');
    }
  }
  // 巨型草地铁剑（平铺于草地）
  for (let i = 0; i <= 8; i++) {
    const col = i < 2 ? PALETTE.darkOak : i === 2 ? PALETTE.ironDark : PALETTE.ironLight;
    vb.set(-5 - i, 1, 13 + Math.round(i * 0.2), col, 'solid');
    if (i === 2) {
      vb.set(-5 - i, 1, 12, PALETTE.ironDark, 'solid');
      vb.set(-5 - i, 1, 14, PALETTE.ironDark, 'solid');
    }
  }

  // 8. 北侧：海晶灯橡木凉亭（z=-20, x=0）
  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      vb.set(dx, 1, -20 + dz, PALETTE.oakPlank, 'solid');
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
    for (let y = 2; y <= 4; y++) vb.set(px, y, pz, PALETTE.oakLog, 'solid');
  }
  vb.fillBox(-4, 5, -23, 4, 5, -17, PALETTE.oakPlank, 'solid');
  vb.fillBox(-3, 6, -22, 3, 6, -18, PALETTE.oakPlank, 'solid');
  vb.tree(-4, 1, -25, 5, PALETTE.oakLog, PALETTE.leafOak, 2);
  vb.tree(4, 1, -25, 5, PALETTE.oakLog, PALETTE.leafOak, 2);

  // 9. 西侧：浮空瀑布双生岛 + 螺旋彩色跑酷方块
  // 地面接水池
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (Math.hypot(dx, dz) <= 2.3) {
        vb.set(-18 + dx, 0, 7 + dz, PALETTE.water, 'water');
      }
    }
  }
  // 浮空岛底座（y=11..12）
  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      if (Math.hypot(dx * 0.9, dz * 1.1) <= 3.8) {
        vb.set(-18 + dx, 12, 2 + dz, PALETTE.grass, 'solid');
        vb.set(-18 + dx, 11, 2 + dz, PALETTE.dirt, 'solid');
        if (Math.hypot(dx, dz) <= 2.0) {
          vb.set(-18 + dx, 10, 2 + dz, PALETTE.stone, 'solid');
        }
      }
    }
  }
  // 浮空岛白桦树 & 垂落瀑布
  vb.tree(-19, 13, 1, 4, PALETTE.birchLog, PALETTE.leafOak, 2);
  for (let y = 1; y <= 12; y++) {
    vb.set(-18, y, 6, PALETTE.water, 'water');
    if (y >= 4 && y <= 11 && y % 2 === 0) {
      vb.set(-15, y, 2, PALETTE.leafOak, 'leaves');
    }
  }

  // 螺旋彩色跑酷方块（沿中心向上螺旋攀升到球体）
  const parkourColors = [
    0xe874b6, // 粉
    0x65c93a, // 绿
    0xf2c938, // 黄
    0x33a6e0, // 蓝
    0x8b44c9, // 紫
    0xd63636, // 红
    0xeb8428, // 橙
    0x56c7b8, // 青
  ];
  const steps = 22;
  for (let i = 0; i < steps; i++) {
    const angle = 2.3 + i * 0.42;
    const radius = 12 - i * 0.36;
    const px = Math.round(Math.cos(angle) * radius);
    const pz = Math.round(Math.sin(angle) * radius);
    const py = 1 + i * 1.05;
    const col = parkourColors[i % parkourColors.length];
    vb.set(px, py, pz, col, 'solid', 1.5, 0.7, 1.5);
  }

  // 四角额外绿化点缀
  for (const [tx, tz] of [
    [-20, -14],
    [-21, 16],
    [13, -18],
    [15, 17],
  ]) {
    vb.tree(tx, 1, tz, 4, PALETTE.oakLog, adjustColor(PALETTE.leafOak, -8), 2);
  }
}
