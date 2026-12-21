export interface LandmarkData {
  id: string;
  name: string;
  badge: string;
  coords: [number, number, number];
  framing: [width: number, height: number];
  cameraOffset: [number, number, number];
  hitbox: {
    center: [number, number, number];
    size: [number, number, number];
  };
  summary: string;
  description: string;
  builders: string;
  tags: string[];
  image: string;
  gallery?: string[];
}

export const LANDMARKS: LandmarkData[] = [
  {
    id: 'spawn',
    name: '创见主城 · 出生点广场',
    badge: '主城核心 · SPAWN',
    coords: [0, 0.5, 0],
    framing: [36, 36],
    cameraOffset: [0, 21, 5.5],
    hitbox: { center: [0, 1, 0], size: [26, 4, 26] },
    summary: '沿着光束找到广场靶心，四座木桥从这里通向主城各处。',
    description:
      '从红砖中央的靶心出发，沿着十字石径走过石英和砂岩铺成的广场。跨过菱形水渠上的四座小木桥，就能分别到达公会大厅、树桩屋、跑酷空岛和木凉亭。',
    builders: 'CREATEFUL 建筑组 & 玩家共创',
    tags: ['1.16.5+', '出生点', '菱形水渠', '全服枢纽'],
    image: './images/lobby-plaza.webp',
    gallery: ['./images/lobby-aerial.webp', './images/lobby.webp'],
  },
  {
    id: 'hall',
    name: '东侧 · 橡木公会主大厅',
    badge: '主城建筑 · HALL',
    coords: [-28, 7, 0],
    framing: [44, 31],
    cameraOffset: [36, 10, 0],
    hitbox: { center: [-28, 8.5, 0], size: [17, 18, 29] },
    summary: '双层深色橡木坡顶大厅、红白格迎宾地毯与石板花径。',
    description:
      '位于主城东翼的标志性公会大厅，采用深色橡木桁架与高坡屋顶。门前铺设着石砖与红花小径，推开大门便是红白格地毯迎宾区，承担跨服传送指南与社区公告职能。',
    builders: 'CREATEFUL 建筑组',
    tags: ['双层木构', '迎宾大厅', '主城东翼'],
    image: './images/lobby-hall.webp',
  },
  {
    id: 'stump',
    name: '南侧 · 巨型树桩与铁斧奇观',
    badge: '主城建筑 · LANDMARK',
    coords: [3, 9, -24],
    framing: [47, 34],
    cameraOffset: [0, 17, 41],
    hitbox: { center: [4, 10, -24], size: [38, 21, 25] },
    summary: '中空巨型原木树屋、石砖顶阁、红白巨菇、斜插铁斧与草地巨剑。',
    description:
      '穿过藤蔓垂下的树洞，抬头就能看见树桩顶上的石砖坡顶木屋。樱花和红白巨菇分列两侧，一把巨斧斜插在树桩边，草地上还躺着一柄铁剑。',
    builders: '创见社区玩家共创',
    tags: ['巨型树屋', '武器雕塑', '打卡地标'],
    image: './images/lobby-stump.webp',
  },
  {
    id: 'parkour',
    name: '西侧 · 彩虹跑酷与空岛瀑布',
    badge: '主城挑战 · PARKOUR',
    coords: [26, 9, 0],
    framing: [40, 30],
    cameraOffset: [-36, 11, 0],
    hitbox: { center: [25, 10, 0], size: [21, 22, 26] },
    summary: '双生浮空草岛、垂落瀑布与绕过树梢的彩色跑酷天梯。',
    description:
      '从草地上的粉色方块起跳，沿绿、黄、蓝三色踏板攀上白桦空岛。瀑布从脚下落进水潭，前面的彩色方块绕过树梢，一路通往玻璃穹顶下的红色平台。',
    builders: 'CREATEFUL 玩法组',
    tags: ['空中跑酷', '浮空瀑布', '登顶挑战'],
    image: './images/lobby-parkour.webp',
  },
  {
    id: 'dome',
    name: '广场上空 · 蓝玻璃穹顶',
    badge: '空中地标 · DOME',
    coords: [0, 40.5, 0],
    framing: [22, 16],
    cameraOffset: [1, 9, 23],
    hitbox: { center: [0, 41, 0], size: [15, 8, 15] },
    summary: '跑酷路线之上的蓝玻璃穹顶，灯带在木台中心交汇。',
    description:
      '顺着广场中央的光束往上看，红色平台上方还悬着一座玻璃穹顶。四道海晶灯从木台边缘连向金色与青色的方块，正上方嵌着一小片品红玻璃。转动视角，还能看见脚下的跑酷路线。',
    builders: '创见社区',
    tags: ['玻璃穹顶', '高空观景'],
    image: './images/lobby-dome.webp',
  },
  {
    id: 'pavilion',
    name: '北侧 · 海晶灯木凉亭',
    badge: '主城建筑 · PAVILION',
    coords: [0, 4.5, 24],
    framing: [25, 20],
    cameraOffset: [0, 11, -23],
    hitbox: { center: [0, 5, 25], size: [17, 12, 15] },
    summary: '阶梯式橡木凉亭、海晶灯嵌边与高树林荫休息区。',
    description:
      '主城北侧最安静的角落。踏过水渠木桥与阶梯，两侧海晶灯在夜晚亮起柔和青白微光，背后两棵高树与彩色围墙围合出适合挂机聊天的小广场。',
    builders: 'CREATEFUL 建筑组',
    tags: ['挂机休闲', '海晶灯', '林荫木亭'],
    image: './images/lobby-pavilion.webp',
  },
];
