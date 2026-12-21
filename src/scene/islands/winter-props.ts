import * as THREE from 'three';
import { VoxelBuilder, type createVoxelMaterials } from '../voxel-builder';
import { PALETTE as P } from '../main-city';
import { ISLANDS } from '../../data/islands';

function addBox(
  parent: THREE.Object3D,
  geo: THREE.BoxGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}

// 将同一组中的方块按材质合批。雪橇和星星各自保留独立的动画坐标系。
function batchBoxes(group: THREE.Group, geo: THREE.BoxGeometry): void {
  const batches = new Map<THREE.Material, THREE.Matrix4[]>();
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  group.traverse((box) => {
    if (!(box instanceof THREE.Mesh) || box.geometry !== geo) return;
    const matrices = batches.get(box.material) ?? [];
    matrices.push(new THREE.Matrix4().multiplyMatrices(inverse, box.matrixWorld));
    batches.set(box.material, matrices);
  });
  group.clear();
  for (const [material, matrices] of batches) {
    const mesh = new THREE.InstancedMesh(geo, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    group.add(mesh);
  }
}

/** 雪橇整体沿 +X 飞行。使用同一批实例和分块配色，远景也能分清帽檐、胡须和鹿角。 */
function buildSleigh(geo: THREE.BoxGeometry) {
  const pieces: [number, number, number, number, number, number, number][] = [];
  function box(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    pieces.push([color, x, y, z, w, h, d]);
  }
  const red = 0xea253e, shade = 0x9d1634, gold = 0xffc046, white = 0xfff9e9;
  const skin = 0xffb187, dark = 0x361c26, fur = 0xbb6931, antler = 0xffce8a;

  // 红车厢、翘起的金滑板、车尾的包裹。
  box(shade, 0, 0, 0, 5.6, 1.6, 2.6);
  box(red, -2.5, 1, 0, 0.75, 1.2, 2.6);
  box(red, 2.5, 0.86, 0, 0.65, 0.8, 2.6);
  box(0x138b65, -1.56, 1.48, 0, 1.42, 1.48, 1.86);
  box(gold, -1.56, 1.5, 0, 0.36, 1.54, 1.92);
  for (const side of [-1, 1]) {
    box(red, 0, 0, side * 1.3, 5.6, 1, 0.2);
    box(gold, 0, 0.6, side * 1.32, 5.8, 0.28, 0.24);
    for (const x of [-1.8, 1.8]) box(gold, x, -1, side * 1.1, 0.4, 0.62, 0.4);
    box(gold, 0, -1.44, side * 1.1, 6.6, 0.34, 0.36);
    box(gold, 3.37, -1.12, side * 1.1, 0.4, 0.88, 0.36);
  }

  // 坐在车头的圣诞老人，帽尖向后，白眉和胡须在两侧都可见。
  box(red, 0.32, 1.6, 0, 2.05, 2, 1.96);
  box(dark, 0.32, 1.06, 0, 2.12, 0.36, 2.04);
  box(skin, 0.52, 3.1, 0, 1.95, 1.62, 2.06);
  box(skin, 1.56, 3, 0, 0.55, 0.54, 0.82);
  box(white, 1.08, 2.47, 0, 1.4, 0.84, 2.16);
  box(white, 1.23, 1.92, 0, 0.82, 0.56, 1.42);
  box(white, -0.26, 2.97, 0, 0.58, 1.36, 2.16);
  box(white, 0.44, 3.9, 0, 2.54, 0.48, 2.42);
  box(red, 0.22, 4.62, 0, 2.06, 1, 2);
  box(red, -0.58, 5.34, 0, 1.72, 0.56, 1.36);
  box(red, -1.35, 5, 0, 0.7, 0.6, 0.8);
  box(white, -1.76, 4.62, 0, 0.86, 0.86, 0.86);
  for (const side of [-1, 1]) {
    box(dark, 1.08, 3.28, side * 1.05, 0.32, 0.36, 0.12);
    box(red, 1, 1.72, side * 1.1, 1.7, 0.62, 0.62);
    box(white, 1.74, 1.72, side * 1.1, 0.36, 0.69, 0.7);
    box(dark, 2.14, 1.7, side * 1.1, 0.52, 0.54, 0.54);
    box(gold, 7.5, 1.57, side * 0.93, 10.46, 0.14, 0.14);
  }

  // 前后两只驯鹿采用相反的跨步姿势。
  for (const [i, x] of [6.5, 12.2].entries()) {
    box(fur, x, 1.42, 0, 3.24, 1.52, 1.72);
    box(white, x - 1.65, 1.92, 0, 0.56, 0.54, 0.8);
    box(gold, x + 0.74, 1.44, 0, 0.4, 1.62, 1.82);
    box(fur, x + 1.33, 2.3, 0, 0.96, 1.62, 1.24);
    box(fur, x + 1.8, 3.15, 0, 1.62, 1.38, 1.56);
    box(antler, x + 2.64, 2.94, 0, 0.7, 0.74, 1.24);
    box(i ? 0xff213c : dark, x + 3.06, 3.08, 0, 0.58, 0.58, 0.76);
    for (const side of [-1, 1]) {
      box(dark, x + 2.1, 3.4, side * 0.8, 0.28, 0.3, 0.1);
      box(antler, x + 1.32, 4.27, side * 0.56, 0.32, 1.22, 0.32);
      box(antler, x + 0.82, 4.38, side * 0.56, 1.14, 0.32, 0.32);
      box(antler, x + 0.38, 4.8, side * 0.56, 0.32, 0.66, 0.32);
      for (const leg of [-1, 1]) {
        const foot = x + leg * (1.07 + (i ? -side : side) * 0.55);
        box(fur, x + leg * 1.05, 0.55, side * 0.58, 0.62, 0.74, 0.46);
        box(fur, foot, 0.04, side * 0.58, 0.62, 0.72, 0.46);
        box(dark, foot, -0.42, side * 0.58, 0.66, 0.36, 0.5);
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    const size = 0.39 - i * 0.055;
    box(0xffe293, -4.3 - i * 1.25, (i % 2) * 0.64 - 1, 0, size, size, size);
  }

  const sleigh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), pieces.length);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  pieces.forEach(([color, x, y, z, w, h, d], i) => {
    sleigh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    sleigh.setColorAt(i, tint.setHex(color));
  });
  sleigh.visible = false;
  return sleigh;
}

function addCandyCane(
  parent: THREE.Object3D,
  geo: THREE.BoxGeometry,
  redMat: THREE.Material,
  whiteMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  yaw = 0
): void {
  const cane = new THREE.Group();
  cane.position.set(x, y, z);
  cane.rotation.y = yaw;
  for (let i = 0; i < 6; i++) {
    addBox(cane, geo, i % 2 === 0 ? redMat : whiteMat, 0, i * 0.42 - 0.3, 0, 0.32, 0.42, 0.32);
  }
  addBox(cane, geo, redMat, 0.28, 2.04, 0, 0.36, 0.32, 0.32);
  addBox(cane, geo, whiteMat, 0.56, 1.88, 0, 0.32, 0.38, 0.32);
  addBox(cane, geo, redMat, 0.56, 1.54, 0, 0.3, 0.3, 0.3);
  parent.add(cane);
}

function addGiftBox(
  parent: THREE.Object3D,
  geo: THREE.BoxGeometry,
  boxMat: THREE.Material,
  ribbonMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  size = 0.85
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addBox(g, geo, boxMat, 0, size * 0.5 - 0.5, 0, size, size, size);
  addBox(g, geo, ribbonMat, 0, size * 0.5 - 0.5, 0, size + 0.05, size + 0.04, size * 0.24);
  addBox(g, geo, ribbonMat, 0, size * 0.5 - 0.5, 0, size * 0.24, size + 0.04, size + 0.05);
  addBox(g, geo, ribbonMat, 0, size - 0.42, 0, size * 0.44, size * 0.18, size * 0.18);
  parent.add(g);
}

function addMiniTree(
  v: VoxelBuilder,
  bulbs: THREE.Object3D,
  unitGeo: THREE.BoxGeometry,
  bulbMats: THREE.MeshBasicMaterial[],
  starMat: THREE.MeshBasicMaterial,
  ox: number,
  oz: number,
  wx: number,
  wy: number,
  wz: number
): void {
  const px = ox + wx;
  const pz = oz + wz;
  v.set(px, wy, pz, P.spruceRoof, 'log', 0.65, 1.2, 0.65);
  for (let i = 0; i < 4; i++) {
    const w = 3.2 - i * 0.72;
    v.set(px, wy + 1 + i, pz, i % 2 ? 0x2f5a4b : 0x3b6e5c, 'leaves', w, 1, w);
    v.set(px, wy + 1.5 + i, pz, 0xf2f9ff, 'solid', w - 0.18, 0.14, w - 0.18);
  }
  const ring: [number, number, number, number][] = [
    [1.62, wy + 1.1, 0, 0],
    [-1.62, wy + 1.1, 0, 1],
    [0, wy + 1.1, 1.62, 2],
    [0, wy + 1.1, -1.62, 3],
    [1.26, wy + 2.1, 1.0, 1],
    [-1.26, wy + 2.1, -1.0, 0],
    [1.26, wy + 2.1, -1.0, 3],
    [-1.26, wy + 2.1, 1.0, 2],
    [0.92, wy + 3.1, 0, 2],
    [-0.92, wy + 3.1, 0, 0],
    [0, wy + 3.1, 0.92, 1],
    [0, wy + 3.1, -0.92, 3],
  ];
  for (const [dx, dy, dz, c] of ring) {
    addBox(bulbs, unitGeo, bulbMats[c], px + dx, dy, pz + dz, 0.28, 0.28, 0.28);
  }
  addBox(bulbs, unitGeo, starMat, px, wy + 5.15, pz, 0.44, 0.44, 0.44);
  addBox(bulbs, unitGeo, starMat, px, wy + 5.15, pz, 0.84, 0.2, 0.2);
  addBox(bulbs, unitGeo, starMat, px, wy + 5.15, pz, 0.2, 0.2, 0.84);
}

/**
 * 创见群岛冬日摆件：
 * - winterGroup：整个冬日季（12~2月）始终显现（素面雪人 + 覆雪冷杉）；
 * - festiveGroup：仅在 12月21日~26日 静默激活（圣诞帽、彩灯、花环、礼盒、拐杖糖、雪橇麋鹿）。
 */
export function buildWinterProps(materials: ReturnType<typeof createVoxelMaterials>, glow: THREE.Texture) {
  // ---------- 1. 纯冬日摆件（整个冬日季常驻） ----------
  const winterVb = new VoxelBuilder();
  const sx = 5;
  const sz = 3;
  winterVb.set(sx, 1.0, sz, 0xf4f9ff, 'solid', 1.25, 1.15, 1.25);
  winterVb.set(sx, 2.0, sz, 0xf8fbff, 'solid', 1.02, 1.02, 1.02);
  winterVb.set(sx, 2.5, sz, 0x3b82b8, 'solid', 1.12, 0.22, 1.12);
  winterVb.set(sx + 0.5, 2.5, sz + 0.5, 0x2c6a9a, 'solid', 0.2, 0.58, 0.24);
  winterVb.set(sx, 3.0, sz, 0xe07824, 'solid', 0.94, 0.94, 0.94);
  winterVb.set(sx, 3.5, sz, 0x5c7c32, 'solid', 0.22, 0.24, 0.22);
  winterVb.set(sx, 2.0, sz - 1.0, P.darkOak, 'log', 0.16, 0.16, 0.96);
  winterVb.set(sx, 2.0, sz + 1.0, P.darkOak, 'log', 0.16, 0.16, 0.96);
  winterVb.set(sx, 2.5, sz - 1.5, P.darkOak, 'log', 0.14, 0.42, 0.14);
  winterVb.set(sx, 2.5, sz + 1.5, P.darkOak, 'log', 0.14, 0.42, 0.14);

  const tx = 22;
  const tz = 16;
  const crown = [4, 4, 3, 2, 3, 3, 2, 1, 2, 2, 1, 1, 0];
  winterVb.fillBox(tx, 1, tz, tx, 2, tz, P.spruceRoof, 'log');
  crown.forEach((r, level) => {
    const y = 3 + level;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.hypot(dx, dz) > r + 0.35) continue;
        const shade = (dx + dz + y) % 2 === 0 ? 0x16583f : 0x237451;
        winterVb.set(tx + dx, y, tz + dz, shade);
      }
    }
  });

  const winterGroup = winterVb.compile(materials, { snowCaps: true });
  // 此组只在冬天出现，雪层跟随父级显隐。
  winterGroup.children.forEach((mesh) => { mesh.visible = true; });
  winterGroup.name = 'winter-props';

  const unitGeo = new THREE.BoxGeometry(1, 1, 1);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe99c, toneMapped: false });
  const smileMat = new THREE.MeshBasicMaterial({ color: 0xffc852, toneMapped: false });
  const faceCoords: [number, number, number, THREE.MeshBasicMaterial][] = [
    [sx + 0.48, 3.16, sz - 0.2, eyeMat],
    [sx + 0.48, 3.16, sz + 0.2, eyeMat],
    [sx + 0.48, 2.86, sz - 0.2, smileMat],
    [sx + 0.48, 2.8, sz, smileMat],
    [sx + 0.48, 2.86, sz + 0.2, smileMat],
  ];
  for (const [fx, fy, fz, mat] of faceCoords) {
    addBox(winterGroup, unitGeo, mat, fx, fy, fz, 0.08, 0.16, 0.16);
  }
  winterGroup.visible = false;

  // ---------- 2. 静默节日摆件（仅 12.21 ~ 12.26 显现，无任何 UI 开关与文案） ----------
  const festiveVb = new VoxelBuilder();
  const festiveGroup = new THREE.Group();
  festiveGroup.name = 'winter-extra';

  const redMat = new THREE.MeshLambertMaterial({ color: 0xdc2f3f });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf9fcff });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xffcf4a });
  const greenMat = new THREE.MeshLambertMaterial({ color: 0x267a4d });
  const blueMat = new THREE.MeshLambertMaterial({ color: 0x2c9be0 });
  const berryMat = new THREE.MeshBasicMaterial({ color: 0xff4959, toneMapped: false });
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe573, toneMapped: false });
  const colors = [0xff2848, 0xffce45, 0x35ed95, 0xfff0b4];
  const bulbMats = colors.map((color) => new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const lightPositions: number[] = [];
  const lightColors: number[] = [];
  function bulb(x: number, y: number, z: number, index: number, size: number) {
    const mat = bulbMats[index % bulbMats.length];
    addBox(festiveGroup, unitGeo, mat, x, y, z, size, size, size);
    lightPositions.push(x, y, z);
    lightColors.push(mat.color.r, mat.color.g, mat.color.b);
  }

  // Hub：雪人红白圣诞帽 + 树顶旋转金星 + 彩灯 + 礼盒 + 拐杖糖
  addBox(festiveGroup, unitGeo, whiteMat, sx, 3.56, sz, 1.12, 0.22, 1.12);
  addBox(festiveGroup, unitGeo, redMat, sx, 3.84, sz, 0.88, 0.36, 0.88);
  addBox(festiveGroup, unitGeo, redMat, sx - 0.16, 4.12, sz, 0.54, 0.28, 0.54);
  addBox(festiveGroup, unitGeo, whiteMat, sx - 0.44, 4.24, sz, 0.26, 0.26, 0.26);
  addBox(festiveGroup, unitGeo, redMat, sx, 2.52, sz, 1.24, 0.24, 1.24);
  addBox(festiveGroup, unitGeo, redMat, sx + 0.54, 2.26, sz + 0.2, 0.2, 0.58, 0.24);

  // 与针叶轮廓共用半径，灯挂在最外侧方块的侧面，避免陷入枝叶。
  let color = 0;
  for (const level of [0, 4, 8, 11]) {
    const r = crown[level];
    for (let i = 1 - r; i < r; i += 2) {
      const edge = Math.floor(Math.sqrt((r + 0.35) ** 2 - i * i)) + 0.62;
      const y = 3 + level + Math.abs(i) * 0.28;
      for (const sign of [-1, 1]) {
        bulb(tx + i, y, tz + sign * edge, color, 0.68);
        bulb(tx + sign * edge, y, tz + i, color + 1, 0.68);
      }
      color++;
    }
  }
  const starGroup = new THREE.Group();
  starGroup.position.set(tx, 17.25, tz);
  addBox(starGroup, unitGeo, starMat, 0, 0, 0, 1.38, 1.38, 1.38);
  addBox(starGroup, unitGeo, starMat, 0, 0, 0, 3.2, 0.54, 0.54);
  addBox(starGroup, unitGeo, starMat, 0, 0, 0, 0.54, 0.54, 3.2);
  addBox(starGroup, unitGeo, starMat, 0, 0, 0, 0.54, 3.5, 0.54);
  addGiftBox(festiveGroup, unitGeo, redMat, goldMat, tx + 2, 1.125, tz + 4, 2);
  addGiftBox(festiveGroup, unitGeo, greenMat, redMat, tx - 1, 1.125, tz + 4, 1.45);
  addGiftBox(festiveGroup, unitGeo, blueMat, whiteMat, tx + 4, 1.125, tz + 1, 1.6);
  addCandyCane(festiveGroup, unitGeo, redMat, whiteMat, 5, 1, -4, Math.PI * 0.25);
  addCandyCane(festiveGroup, unitGeo, redMat, whiteMat, -5, 1, 4, -Math.PI * 0.25);
  addCandyCane(festiveGroup, unitGeo, redMat, whiteMat, -5, 1, -4, Math.PI * 0.75);
  addGiftBox(festiveGroup, unitGeo, redMat, whiteMat, -4, 1, -3, 0.72);

  // Villager 村保岛：正门花环、城墙彩灯串、迷你圣诞树、礼盒与门口拐杖糖
  const [vx, vy, vz] = ISLANDS.villager.origin;
  const wreath = new THREE.Group();
  wreath.position.set(vx, vy + 7.0, vz + 12.68);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.round(Math.cos(a) * 1.15 * 4) / 4;
    const ry = Math.round(Math.sin(a) * 1.15 * 4) / 4;
    addBox(wreath, unitGeo, greenMat, rx, ry, 0, 0.56, 0.56, 0.3);
    if (i % 2 === 0) addBox(wreath, unitGeo, berryMat, rx * 0.9, ry * 0.9, 0.17, 0.22, 0.22, 0.16);
  }
  addBox(wreath, unitGeo, redMat, 0, 1.12, 0.18, 0.88, 0.34, 0.24);
  addBox(wreath, unitGeo, redMat, -0.22, 0.8, 0.18, 0.24, 0.44, 0.2);
  addBox(wreath, unitGeo, redMat, 0.22, 0.8, 0.18, 0.24, 0.44, 0.2);
  festiveGroup.add(wreath);

  // 两座屋脊的灯带沿台阶起伏，正面的围墙每八格挂一个红结。
  const hallWreath = wreath.clone();
  hallWreath.position.set(-29, 12, 12.8);
  hallWreath.scale.setScalar(1.85);
  festiveGroup.add(hallWreath);
  for (let i = -8; i <= 8; i++) {
    bulb(-29 + i, 16.6 - Math.abs(i), 14.68, i + 8, 0.64);
    bulb(i, 18.8 - Math.abs(i) / 2, -20.32, i + 10, 0.56);
  }
  for (let i = -24; i <= 24; i++) {
    const z = Math.round(Math.sqrt(39 ** 2 - i ** 2)) + 0.87;
    const y = 3.5 + Math.cos(i * Math.PI / 4) * 0.55;
    addBox(festiveGroup, unitGeo, greenMat, i, y, z, 1.03, 0.65, 0.62);
    if (i % 8 === 0) {
      for (const side of [-1, 1]) {
        addBox(festiveGroup, unitGeo, redMat, i + side * 0.6, y, z + 0.43, 0.8, 1.2, 0.48);
      }
      bulb(i, y, z + 0.6, 1, 0.64);
    } else if (i % 2 === 0) {
      bulb(i, y - 0.18, z + 0.35, (i + 24) / 2, 0.48);
    }
  }

  for (let i = -4; i <= 4; i++) {
    addBox(festiveGroup, unitGeo, bulbMats[(i + 4) % 4], vx + i, vy + 7.62, vz + 13.56, 0.28, 0.28, 0.28);
  }
  for (const x of [-9, -7, -5, 5, 7, 9]) {
    addBox(festiveGroup, unitGeo, bulbMats[Math.abs(x) % 4], vx + x, vy + 5.45, vz + 12.58, 0.3, 0.3, 0.3);
  }
  addMiniTree(festiveVb, festiveGroup, unitGeo, bulbMats, starMat, vx, vz, 9, vy + 1, 15);
  addGiftBox(festiveGroup, unitGeo, redMat, goldMat, vx + 7.4, vy + 1, vz + 16.4, 0.9);
  addGiftBox(festiveGroup, unitGeo, greenMat, whiteMat, vx + 10.6, vy + 1, vz + 16.2, 0.76);
  addCandyCane(festiveGroup, unitGeo, redMat, whiteMat, vx - 4, vy + 1, vz + 16, Math.PI);
  addCandyCane(festiveGroup, unitGeo, redMat, whiteMat, vx + 4, vy + 1, vz + 16, 0);

  // Survival2 生存岛：门廊旁圣诞树 + 屋檐彩灯串
  const [s2x, s2y, s2z] = ISLANDS.survival2.origin;
  addMiniTree(festiveVb, festiveGroup, unitGeo, bulbMats, starMat, s2x, s2z, -11, s2y + 1, 2);
  addGiftBox(festiveGroup, unitGeo, redMat, goldMat, s2x - 12.6, s2y + 1, s2z + 3.4, 0.85);
  addGiftBox(festiveGroup, unitGeo, blueMat, whiteMat, s2x - 9.4, s2y + 1, s2z + 3.4, 0.74);
  for (let i = -12; i <= 0; i += 2) {
    addBox(festiveGroup, unitGeo, bulbMats[Math.abs(i / 2) % 4], s2x + i, s2y + 5.2, s2z + 0.65, 0.32, 0.32, 0.32);
  }
  for (let i = -8; i <= -4; i++) {
    addBox(festiveGroup, unitGeo, bulbMats[Math.abs(i) % 4], s2x + i, s2y + 4.6, s2z + 2.65, 0.28, 0.28, 0.28);
  }

  // OneBlock 单方块岛：中央悬浮 7×7×7 大草块系上巨型红丝带蝴蝶结（化身悬浮大礼盒！）
  const [ox, oy, oz] = ISLANDS.oneblock.origin;
  addBox(festiveGroup, unitGeo, redMat, ox, oy + 12, oz, 1.15, 7.32, 7.22);
  addBox(festiveGroup, unitGeo, redMat, ox, oy + 12, oz, 7.22, 7.32, 1.15);
  addBox(festiveGroup, unitGeo, goldMat, ox, oy + 15.85, oz, 1.8, 0.42, 1.8);
  addBox(festiveGroup, unitGeo, redMat, ox + 1.25, oy + 16.0, oz, 1.4, 0.66, 0.66);
  addBox(festiveGroup, unitGeo, redMat, ox - 1.25, oy + 16.0, oz, 1.4, 0.66, 0.66);
  addBox(festiveGroup, unitGeo, redMat, ox, oy + 16.0, oz + 1.25, 0.66, 0.66, 1.4);
  addBox(festiveGroup, unitGeo, redMat, ox, oy + 16.0, oz - 1.25, 0.66, 0.66, 1.4);
  for (const px of [-7, 7]) {
    for (const pz of [-7, 7]) {
      addBox(festiveGroup, unitGeo, bulbMats[(px > 0 ? 1 : 0) + (pz > 0 ? 2 : 0)], ox + px, oy + 6.3, oz + pz + Math.sign(pz) * 0.62, 0.36, 0.36, 0.36);
      addBox(festiveGroup, unitGeo, bulbMats[(px > 0 ? 2 : 1) + (pz > 0 ? 0 : 1)], ox + px + Math.sign(px) * 0.62, oy + 6.3, oz + pz, 0.36, 0.36, 0.36);
    }
  }

  // Minigames 小游戏岛：四角礼盒堆 + 塔顶彩灯 + 门口拐杖糖
  const [mx, my, mz] = ISLANDS.minigames.origin;
  for (const gx of [-5, 5]) {
    for (const gz of [-5, 5]) {
      addGiftBox(festiveGroup, unitGeo, gx > 0 ? redMat : greenMat, goldMat, mx + gx, my + 1, mz + gz, 1.05);
      addGiftBox(festiveGroup, unitGeo, gz > 0 ? blueMat : redMat, whiteMat, mx + gx + Math.sign(gx) * 0.9, my + 1, mz + gz - Math.sign(gz) * 0.5, 0.72);
    }
  }
  for (const tx2 of [-13, 13]) {
    for (const tz2 of [-13, 13]) {
      addBox(festiveGroup, unitGeo, bulbMats[0], mx + tx2 + 1.65, my + 11.4, mz + tz2, 0.36, 0.36, 0.36);
      addBox(festiveGroup, unitGeo, bulbMats[1], mx + tx2 - 1.65, my + 11.4, mz + tz2, 0.36, 0.36, 0.36);
      addBox(festiveGroup, unitGeo, bulbMats[2], mx + tx2, my + 11.4, mz + tz2 + 1.65, 0.36, 0.36, 0.36);
      addBox(festiveGroup, unitGeo, bulbMats[3], mx + tx2, my + 11.4, mz + tz2 - 1.65, 0.36, 0.36, 0.36);
    }
  }
  addCandyCane(festiveGroup, unitGeo, redMat, whiteMat, mx - 3, my + 1, mz + 13, Math.PI);
  addCandyCane(festiveGroup, unitGeo, redMat, whiteMat, mx + 3, my + 1, mz + 13, 0);

  const sleigh = buildSleigh(unitGeo);
  let sleighHeight = 94;
  batchBoxes(festiveGroup, unitGeo);
  batchBoxes(starGroup, unitGeo);
  festiveGroup.add(starGroup, sleigh);

  const halos = new THREE.BufferGeometry();
  halos.setAttribute('position', new THREE.Float32BufferAttribute(lightPositions, 3));
  halos.setAttribute('color', new THREE.Float32BufferAttribute(lightColors, 3));
  const haloMat = new THREE.PointsMaterial({
    map: glow, size: 5, vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  festiveGroup.add(new THREE.Points(halos, haloMat));
  const starHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glow, color: 0xffbc35, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  starHalo.scale.set(8, 8, 1);
  starGroup.add(starHalo);

  const festiveMeshes = festiveVb.compile(materials);
  festiveGroup.add(festiveMeshes);
  festiveGroup.visible = false;

  const treeLight = new THREE.PointLight(0xffcb78, 0, 24, 1.5);
  treeLight.position.set(tx + 3, 8, tz + 4);

  return {
    winterGroup,
    festiveGroup,
    treeLight,
    // 随全景镜头的取景距离调整航线，给浮岛名称留出空间。
    frameSleigh(distance: number, aspect: number) {
      sleighHeight = distance * (aspect > 1.4 ? 0.31 : 0.29);
      sleigh.position.z = aspect < 0.9 ? -0.08 * distance : -2;
      sleigh.scale.setScalar(THREE.MathUtils.clamp(distance * 0.006, 2.35, 4));
    },
    update(festive: boolean, night: number, nowSec: number, reduce: boolean) {
      // 仅在夜空中横穿群岛。白天、黄昏和减少动态效果时都不显示雪橇。
      sleigh.visible = festive && night >= 0.95 && !reduce;
      if (!festive) {
        treeLight.intensity = 0;
        return;
      }
      treeLight.intensity = 10 + 26 * night;
      haloMat.opacity = 0.35 + night * 0.6;
      for (let i = 0; i < bulbMats.length; i++) {
        const pulse = reduce ? 1 : 0.9 + 0.2 * Math.sin(nowSec * 2 + i * 1.7);
        bulbMats[i].color.setHex(colors[i]).multiplyScalar(pulse);
      }
      starGroup.rotation.y = reduce ? 0 : nowSec * 0.55;
      if (sleigh.visible) {
        const x = ((nowSec + 22) % 54 - 27) * 15;
        sleigh.position.x = x;
        sleigh.position.y = sleighHeight + 1.6 * Math.sin(nowSec * 0.65);
        sleigh.rotation.z = Math.cos(nowSec * 0.65) * 0.08;
      }
    },
  };
}
