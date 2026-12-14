export type SettlementKind = 'city' | 'village';

export interface LandmarkData {
  id: string;
  name: string;
  shortLabel: string;
  kind: SettlementKind;
  badge: string;
  coords: [number, number, number]; // 3D world focus target [x, y, z]
  cameraOffset: [number, number, number]; // Camera offset from focus target
  hitbox: {
    center: [number, number, number];
    size: [number, number, number];
  };
  summary: string;
  description: string;
  builders: string;
  tpCommand: string;
  tags: string[];
  image: string;
  gallery?: string[];
}

/**
 * 3D 世界地标与外围聚落配置（数据驱动）。
 * 后续拿到真实玩家聚落名单与截图后，可直接在此补充或替换 village 条目。
 */
export const LANDMARKS: LandmarkData[] = [
  {
    id: 'spawn',
    name: '创见主城 · 出生点广场',
    shortLabel: '主城广场',
    kind: 'city',
    badge: '主城核心 · SPAWN',
    coords: [0, 3, 0],
    cameraOffset: [26, 20, 26],
    hitbox: { center: [0, 5, 0], size: [18, 12, 18] },
    summary: '四象限圆环出生点、护城水渠、信标光柱与空中海晶灯球体。',
    description:
      '所有冒险的起点。六边形城墙合围出整片主城绿地，四条橙色对角步道与木桥将访客引向中央的石英砂岩圆环广场。中央信标光柱直冲天际，连接着悬在半空的木构海晶灯球体。',
    builders: 'CREATEFUL 建筑组 & 玩家共创',
    tpCommand: '/spawn',
    tags: ['1.16.5+', '出生点', '信标核心', '全服枢纽'],
    image: './images/lobby-aerial.webp',
    gallery: ['./images/lobby-aerial.webp', './images/lobby.webp'],
  },
  {
    id: 'hall',
    name: '东侧 · 橡木公会主大厅',
    shortLabel: '公会大厅',
    kind: 'city',
    badge: '主城建筑 · HALL',
    coords: [21, 5, 0],
    cameraOffset: [-18, 13, 18],
    hitbox: { center: [21, 5, 0], size: [14, 12, 18] },
    summary: '双层深色橡木坡顶大厅、红白格迎宾地毯与石板花径。',
    description:
      '位于主城东翼的标志性公会大厅，采用深色橡木桁架与高坡屋顶。门前铺设着石砖与红花小径，推开大门便是红白格地毯迎宾区，承担跨服传送指南与社区公告职能。',
    builders: 'CREATEFUL 建筑组',
    tpCommand: '/warp hall',
    tags: ['双层木构', '迎宾大厅', '主城东翼'],
    image: './images/lobby-hall.webp',
  },
  {
    id: 'stump',
    name: '南侧 · 巨型树桩与铁斧奇观',
    shortLabel: '树桩奇观',
    kind: 'city',
    badge: '主城建筑 · LANDMARK',
    coords: [0, 6, 20],
    cameraOffset: [16, 13, -20],
    hitbox: { center: [0, 6, 20], size: [18, 14, 16] },
    summary: '中空巨型原木树屋、石砖顶阁、红白巨菇、斜插铁斧与草地巨剑。',
    description:
      '创见主城最具辨识度的建筑群：一截参天巨木桩被改造成两层木屋，树顶加建了深板岩与橡木阁楼；一旁点缀着樱花树与红白毒蘑菇，一柄斜插树桩的巨型铁斧与平躺草地的铁剑构成了新老玩家必打卡的奇观。',
    builders: '创见社区玩家共创',
    tpCommand: '/warp stump',
    tags: ['巨型树屋', '武器雕塑', '打卡地标'],
    image: './images/lobby-stump.webp',
  },
  {
    id: 'parkour',
    name: '西侧 · 螺旋跑酷与空岛瀑布',
    shortLabel: '跑酷空岛',
    kind: 'city',
    badge: '主城挑战 · PARKOUR',
    coords: [-17, 10, 2],
    cameraOffset: [18, 12, 18],
    hitbox: { center: [-17, 9, 2], size: [16, 16, 16] },
    summary: '双生浮空草岛、垂落瀑布与盘旋直上的彩色混凝土跑酷天梯。',
    description:
      '主城西侧的立体试炼区：从草地上的粉、绿、黄、蓝彩色方块起跳，沿螺旋上升的空中跑酷轨道一路攀升，途中还能跃过悬空瀑布白桦小岛，最终登顶海晶灯悬空球体俯瞰全城。',
    builders: 'CREATEFUL 玩法组',
    tpCommand: '/warp parkour',
    tags: ['空中跑酷', '浮空瀑布', '登顶挑战'],
    image: './images/lobby-parkour.webp',
  },
  {
    id: 'pavilion',
    name: '北侧 · 海晶灯木凉亭',
    shortLabel: '北翼凉亭',
    kind: 'city',
    badge: '主城建筑 · PAVILION',
    coords: [0, 4, -20],
    cameraOffset: [15, 11, 17],
    hitbox: { center: [0, 4, -20], size: [14, 9, 14] },
    summary: '阶梯式橡木凉亭、海晶灯嵌边与高树林荫休息区。',
    description:
      '主城北侧最安静的角落。踏过水渠木桥与阶梯，两侧海晶灯在夜晚亮起柔和青白微光，背后两棵高树与玻璃幕墙围合出适合挂机聊天的小广场。',
    builders: 'CREATEFUL 建筑组',
    tpCommand: '/warp pavilion',
    tags: ['挂机休闲', '海晶灯', '林荫木亭'],
    image: './images/2022-08-26_15.36.24.webp',
  },
  {
    id: 'village-east',
    name: '东郊 · 橡木钟楼村',
    shortLabel: '橡木钟楼村',
    kind: 'village',
    badge: '平原聚落 · VILLAGE 01',
    coords: [48, 3, 14],
    cameraOffset: [-18, 14, 18],
    hitbox: { center: [48, 4, 14], size: [18, 11, 18] },
    summary: '新版平原村庄样式：圆石钟楼集市、尖顶橡木民居与干草堆广场。',
    description:
      '沿主城东侧草径延伸出的第一座外围平原聚落。保留了新版 MC 平原村庄经典的圆石基座、橡木骨架与聚会钟广场，后续将逐步替换为服内玩家聚落的实景风貌与专属传送点。',
    builders: '平原聚落模板 · 诚邀玩家小镇入驻',
    tpCommand: '/warp village_east',
    tags: ['平原村庄', '钟楼集市', '聚落预留位'],
    image: './images/4.webp',
  },
  {
    id: 'village-south',
    name: '南郊 · 麦田风车村',
    shortLabel: '麦田风车村',
    kind: 'village',
    badge: '平原聚落 · VILLAGE 02',
    coords: [-14, 4, 50],
    cameraOffset: [18, 15, -18],
    hitbox: { center: [-14, 6, 50], size: [18, 14, 18] },
    summary: '旋转木质风车、灌溉水渠、金黄麦田与囤满干草捆的农舍。',
    description:
      '位于主城南麓的田园聚落，风车叶片随微风缓缓转动，成片金黄麦田与水渠围绕在农舍旁，体现创见纯净生存「日出而作、共筑家园」的养老氛围。',
    builders: '平原聚落模板 · 诚邀玩家小镇入驻',
    tpCommand: '/warp village_south',
    tags: ['田园农庄', '动态风车', '纯净生存'],
    image: './images/old2.webp',
  },
  {
    id: 'village-west',
    name: '西郊 · 铁匠工坊村',
    shortLabel: '铁匠工坊村',
    kind: 'village',
    badge: '平原聚落 · VILLAGE 03',
    coords: [-50, 4, -12],
    cameraOffset: [18, 14, 18],
    hitbox: { center: [-50, 4, -12], size: [18, 12, 18] },
    summary: '圆石铁匠铺、熔岩锻造槽、冒烟烟囱与夜晚常明的灯笼街角。',
    description:
      '主城西侧的工匠聚落。熔岩槽在夜色中映出橘红火光，石砌烟囱不断飘起方块烟尘，象征着服务器里热爱红石机械与装备锻造的硬核玩家群落。',
    builders: '平原聚落模板 · 诚邀玩家小镇入驻',
    tpCommand: '/warp village_west',
    tags: ['铁匠工坊', '熔岩炉火', '红石工匠'],
    image: './images/1.webp',
  },
  {
    id: 'village-north',
    name: '北郊 · 图书牧场村',
    shortLabel: '图书牧场村',
    kind: 'village',
    badge: '平原聚落 · VILLAGE 04',
    coords: [12, 4, -49],
    cameraOffset: [-18, 14, 18],
    hitbox: { center: [12, 4, -49], size: [18, 11, 18] },
    summary: '图书管理员高顶屋、木栅栏牧场、繁花小径与社区图书馆。',
    description:
      '静谧在主城北缘的书香村落，门前木栅栏围出小型牧场，路灯沿草径一路亮起。这里也是连接新玩家攻略与服务器 Wiki 的灵感驿站。',
    builders: '平原聚落模板 · 诚邀玩家小镇入驻',
    tpCommand: '/warp village_north',
    tags: ['牧场书屋', '繁花小径', '社区驿站'],
    image: './images/castle.webp',
  },
];
