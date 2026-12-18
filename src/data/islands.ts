export const ISLANDS = {
  hub: {
    name: '主城大厅',
    short: '主城',
    origin: [0, 0, 0],
    radius: 35,
    color: '#60eddf',
    hint: '创见主城 · 出生点广场',
    recipes: [],
    height: 31,
  },
  survival2: {
    name: '插件生存2重构',
    short: '生存2',
    origin: [96, 6, -72],
    radius: 24,
    color: '#64edad',
    hint: '从第一间木屋开始，和邻居一起开荒',
    recipes: ['survival'],
    height: 20,
  },
  oneblock: {
    name: '单方块',
    short: '单方块',
    origin: [-92, 14, -68],
    radius: 18,
    color: '#ffca57',
    hint: '脚下一格方块，慢慢长成整座岛',
    recipes: ['oneblock'],
    height: 22,
  },
  minigames: {
    name: '小游戏',
    short: '小游戏',
    origin: [92, -4, 76],
    radius: 24,
    color: '#ff8196',
    hint: '天坑乱斗、空岛战争，和朋友来一局',
    recipes: ['minigames', 'pit', 'skywars'],
    height: 21,
  },
  villager: {
    name: '村保重构',
    short: '村保',
    origin: [-96, 2, 74],
    radius: 24,
    color: '#6fcfff',
    hint: '登上哨塔，守住村庄的最后一道防线',
    recipes: ['villager-defense'],
    height: 22,
  },
} as const;

export type IslandId = keyof typeof ISLANDS;
export type Destination = IslandId | 'overview';
export type Island = (typeof ISLANDS)[IslandId];
export const islandIds = Object.keys(ISLANDS) as IslandId[];
