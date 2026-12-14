import * as THREE from 'three';
import { VoxelBuilder } from './voxel-builder';
import { PALETTE } from './main-city';

export interface AnimatedVillageParts {
  windmillBlades: THREE.Group;
  smokePuffs: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[];
}

/**
 * 搭建一栋 MC 最新版「平原村庄」风格橡木+圆石民居
 */
function buildPlainsHouse(
  vb: VoxelBuilder,
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  doorSide: 'n' | 's' | 'e' | 'w',
  roofColor = PALETTE.oakPlank
): void {
  const hw = Math.floor(w / 2);
  const hd = Math.floor(d / 2);

  // 圆石基座
  vb.fillBox(cx - hw, 0, cz - hd, cx + hw, 1, cz + hd, PALETTE.cobble, 'solid');

  // 橡木角柱 + 白墙/橡木墙 + 亮灯窗户
  for (let y = 2; y <= h + 1; y++) {
    for (let dx = -hw; dx <= hw; dx++) {
      for (let dz = -hd; dz <= hd; dz++) {
        const isEdge = Math.abs(dx) === hw || Math.abs(dz) === hd;
        if (!isEdge) continue;
        const isCorner = Math.abs(dx) === hw && Math.abs(dz) === hd;

        // 门洞
        const isDoor =
          y <= 3 &&
          ((doorSide === 'n' && dz === -hd && dx === 0) ||
            (doorSide === 's' && dz === hd && dx === 0) ||
            (doorSide === 'e' && dx === hw && dz === 0) ||
            (doorSide === 'w' && dx === -hw && dz === 0));
        if (isDoor) continue;

        const isWin = y === 3 && !isCorner && (dx === 0 || dz === 0);
        if (isWin) {
          vb.set(cx + dx, y, cz + dz, PALETTE.lantern, 'lamp');
        } else {
          vb.set(cx + dx, y, cz + dz, isCorner ? PALETTE.oakLog : PALETTE.quartz, 'solid');
        }
      }
    }
  }

  // 阶梯坡屋顶
  const roofBase = h + 2;
  for (let step = 0; step <= hw; step++) {
    for (let dx = -hw + step - 1; dx <= hw - step + 1; dx++) {
      for (let dz = -hd - 1; dz <= hd + 1; dz++) {
        if (Math.abs(dx) === hw - step + 1 || step === hw) {
          vb.set(cx + dx, roofBase + step, cz + dz, roofColor, 'solid');
        }
      }
    }
  }
}

/**
 * 铺设从主城边缘通向四个平原村庄的草径
 */
function buildDirtPath(vb: VoxelBuilder, x1: number, z1: number, x2: number, z2: number): void {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1)) * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x1 + (x2 - x1) * t);
    const z = Math.round(z1 + (z2 - z1) * t);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        if (Math.hypot(ox, oz) <= 1.2) {
          vb.set(x + ox, 0, z + oz, PALETTE.grassPath, 'solid');
        }
      }
    }
  }
}

/**
 * 在主城外围四个方位搭建 MC 最新版平原村庄聚落，并返回可动画部件（风车叶、烟囱烟）
 */
export function buildSurroundingVillages(vb: VoxelBuilder): AnimatedVillageParts {
  // 连接道路（从主城四门向外延伸至各聚落）
  buildDirtPath(vb, 29, 0, 46, 13);
  buildDirtPath(vb, 0, 29, -13, 47);
  buildDirtPath(vb, -29, 0, -47, -11);
  buildDirtPath(vb, 0, -29, 12, -46);

  // ========== 1. 东郊 · 橡木钟楼村 (48, 14) ==========
  // 钟楼集市广场
  vb.fillBox(44, 0, 10, 52, 0, 18, PALETTE.cobble, 'solid');
  for (let y = 1; y <= 3; y++) {
    vb.set(47, y, 13, PALETTE.oakLog, 'solid');
    vb.set(49, y, 13, PALETTE.oakLog, 'solid');
  }
  vb.fillBox(47, 4, 13, 49, 4, 13, PALETTE.stoneBrick, 'solid');
  vb.set(48, 3, 13, 0xf2c938, 'lamp'); // 集市金钟
  // 两栋橡木民居 + 干草堆
  buildPlainsHouse(vb, 47, 6, 5, 5, 3, 's');
  buildPlainsHouse(vb, 54, 16, 5, 6, 3, 'w', PALETTE.spruceRoof);
  vb.fillBox(43, 1, 16, 44, 2, 17, PALETTE.hay, 'solid');
  vb.tree(53, 1, 8, 4, PALETTE.oakLog, PALETTE.leafOak, 2);

  // ========== 2. 南郊 · 麦田风车村 (-14, 50) ==========
  // 风车塔楼
  vb.fillBox(-16, 0, 48, -12, 0, 52, PALETTE.cobble, 'solid');
  for (let y = 1; y <= 9; y++) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) === 2 || Math.abs(dz) === 2) {
          const isLamp = y === 5 && dx === 0 && dz === -2;
          vb.set(-14 + dx, y, 50 + dz, isLamp ? PALETTE.lantern : y <= 2 ? PALETTE.cobble : PALETTE.oakPlank, isLamp ? 'lamp' : 'solid');
        }
      }
    }
  }
  vb.fillBox(-16, 10, 48, -12, 10, 52, PALETTE.spruceRoof, 'solid');
  vb.fillBox(-15, 11, 49, -13, 11, 51, PALETTE.spruceRoof, 'solid');

  // 农舍 + 金黄麦田与灌溉水渠
  buildPlainsHouse(vb, -6, 51, 5, 5, 3, 'w');
  for (let x = -22; x <= -18; x++) {
    for (let z = 45; z <= 53; z++) {
      vb.set(x, 0, z, x === -20 ? PALETTE.water : PALETTE.dirt, x === -20 ? 'water' : 'solid');
      if (x !== -20) {
        vb.set(x, 1, z, PALETTE.wheat, 'solid', 0.9, 0.7, 0.9);
      }
    }
  }

  // ========== 3. 西郊 · 铁匠工坊村 (-50, -12) ==========
  // 铁匠铺（圆石高炉 + 熔岩槽 + 烟囱）
  buildPlainsHouse(vb, -51, -15, 6, 5, 3, 's', PALETTE.cobble);
  // 室外铁砧 & 熔岩锻造区
  vb.fillBox(-47, 0, -16, -45, 1, -13, PALETTE.cobble, 'solid');
  vb.set(-46, 1, -14, PALETTE.lava, 'lamp');
  // 高烟囱 (-53, -15)
  for (let y = 4; y <= 8; y++) {
    vb.set(-53, y, -16, PALETTE.cobble, 'solid');
  }
  buildPlainsHouse(vb, -49, -6, 5, 5, 3, 'n');
  vb.set(-46, 1, -10, PALETTE.lantern, 'lamp');
  vb.tree(-55, 1, -8, 4, PALETTE.oakLog, PALETTE.leafOak, 2);

  // ========== 4. 北郊 · 图书牧场村 (12, -49) ==========
  buildPlainsHouse(vb, 11, -51, 6, 6, 4, 's', PALETTE.spruceRoof);
  buildPlainsHouse(vb, 19, -46, 5, 5, 3, 'w');
  // 木栅栏牧场
  for (let x = 2; x <= 7; x++) {
    vb.set(x, 1, -46, PALETTE.oakPlank, 'solid', 0.35, 1, 0.35);
    vb.set(x, 1, -52, PALETTE.oakPlank, 'solid', 0.35, 1, 0.35);
  }
  for (let z = -52; z <= -46; z++) {
    vb.set(2, 1, z, PALETTE.oakPlank, 'solid', 0.35, 1, 0.35);
    vb.set(7, 1, z, PALETTE.oakPlank, 'solid', 0.35, 1, 0.35);
  }
  vb.set(4, 1, -49, 0xf2ece1, 'solid', 0.9, 0.9, 1.2); // 方块小羊
  vb.set(6, 1, -50, 0x9c6540, 'solid', 0.8, 0.8, 1.1); // 小牛
  vb.tree(4, 1, -54, 4, PALETTE.birchLog, PALETTE.leafOak, 2);

  // 沿聚落路径的像素灯柱
  for (const [lx, lz] of [
    [37, 6],
    [-6, 38],
    [-38, -6],
    [6, -38],
  ]) {
    vb.set(lx, 1, lz, PALETTE.oakLog, 'solid');
    vb.set(lx, 2, lz, PALETTE.oakLog, 'solid');
    vb.set(lx, 3, lz, PALETTE.lantern, 'lamp');
  }

  // ========== 动态部件：风车旋转叶片 & 铁匠铺烟尘 ==========
  const windmillBlades = new THREE.Group();
  windmillBlades.position.set(-14, 8.5, 47.2);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85 });
  const armMat = new THREE.MeshStandardMaterial({ color: PALETTE.oakLog, roughness: 0.9 });

  for (let i = 0; i < 4; i++) {
    const armGroup = new THREE.Group();
    armGroup.rotation.z = (i * Math.PI) / 2;

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), armMat);
    beam.position.set(0, 2.6, 0);
    armGroup.add(beam);

    const sail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.8, 0.2), bladeMat);
    sail.position.set(0.8, 3.1, 0);
    armGroup.add(sail);

    windmillBlades.add(armGroup);
  }

  const smokePuffs: AnimatedVillageParts['smokePuffs'] = [];
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2d9,
    transparent: true,
    opacity: 0.55,
    roughness: 1,
  });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), smokeMat);
    puff.position.set(-53 + (i % 2) * 0.2, 9 + i * 1.4, -16);
    smokePuffs.push({
      mesh: puff,
      baseY: 9,
      speed: 1.1 + i * 0.15,
      phase: i * 1.3,
    });
  }

  return { windmillBlades, smokePuffs };
}
