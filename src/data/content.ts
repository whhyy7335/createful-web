export interface FeatureItem {
  id: string;
  title: string;
  en: string;
  body: string;
  badge: string;
  icon: 'perf' | 'community' | 'staff';
}

export interface RecipeItem {
  id: string;
  index: string;
  name: string;
  category: string;
  version: string;
  desc: string;
  feature: string;
  permission: string;
  image: string;
  width: number;
  height: number;
  ingredients: string[]; // 3x3 合成台图腾简码，如 'grass' | 'oak' | 'water' ...
  craftResultIcon: string;
  craftNote: string;
}

export interface TimelineItem {
  when: string;
  title: string;
  desc: string;
  mood: 'normal' | 'low' | 'future';
}

export interface GalleryItem {
  src: string;
  caption: string;
  alt: string;
  width: number;
  height: number;
}

export interface StaffItem {
  name: string;
  role: string;
  roleVariant: 'owner' | 'admin' | 'dev';
  skin: string;
  desc: string;
  motto: string;
}

export interface AchievementItem {
  target: number;
  suffix: string;
  label: string;
  desc: string;
  advancement: string;
}

export const SERVER_INFO = {
  ip: 'mc.createful.cn',
  version: '1.16.5+',
  qqGroup: '1054662513',
  links: {
    wiki: 'https://wiki.createful.cn/docs',
    qq: 'https://qm.qq.com/q/43ovCosqCc',
    dashboard: 'https://dashboard.createful.cn',
    survey: 'https://v.wjx.cn/vm/OtW7x72.aspx#',
    feedback: 'https://docs.qq.com/form/page/DVXpxYm1Tckh5akZ4',
    bilibiliStory: 'https://www.bilibili.com/opus/1221973729683177488',
    legacy269: './26.9/',
  },
};

export const FEATURES: FeatureItem[] = [
  {
    id: 'perf',
    title: '完美体验',
    en: 'Performance',
    badge: 'BGP 三线 · 反作弊',
    icon: 'perf',
    body: '采用 BGP 三线优化的 VPS 架构，保证各地玩家连接流畅与低延迟；配合深度调校的反作弊防线，让外挂无处遁形。',
  },
  {
    id: 'community',
    title: '温馨环境',
    en: 'Community',
    badge: '纯净公益 · 无氪金压制',
    icon: 'community',
    body: '坚持和谐温馨的小型公益服定位。即使你的箱子不加锁，也几乎不会有人乱动，大家更愿意一起盖房子、串门聊天。',
  },
  {
    id: 'staff',
    title: '管理团队',
    en: 'Staff',
    badge: '学生团队 · 四年沉淀',
    icon: 'staff',
    body: '由长期热爱 MC 的学生团队共同维护，从 2022 面板服一路摸索到独立配置与开发，用真诚和耐心回应每一位玩家。',
  },
];

export const RECIPES: RecipeItem[] = [
  {
    id: 'survival',
    index: '配方 01',
    name: '插件生存',
    category: '生存',
    version: '1.16.5+',
    desc: '我们的主服务器，提供原汁原味的 Minecraft 生存体验',
    feature: '原版体验，社区建设，共同开荒',
    permission: '所有人',
    image: './images/67c18767d0e0a243d40827ce.webp',
    width: 1600,
    height: 844,
    ingredients: ['oak', 'grass', 'oak', 'stone', 'lantern', 'stone', 'cobble', 'chest', 'cobble'],
    craftResultIcon: '🌲',
    craftNote: '由原木 + 草方块 + 箱子合成 · 创见核心养老生存',
  },
  {
    id: 'oneblock',
    index: '配方 02',
    name: '单方块生存',
    category: '生存',
    version: '跨版本 (1.16.5+)',
    desc: '创见独家打造，脚下只有一个方块，一步步扩张成独一无二的天空世界',
    feature: '多阶段生态演进，更新奇的空岛开荒节奏',
    permission: '所有人',
    image: './images/ob.webp',
    width: 1193,
    height: 773,
    ingredients: ['empty', 'sapling', 'empty', 'empty', 'grass', 'empty', 'empty', 'water', 'empty'],
    craftResultIcon: '🟩',
    craftNote: '由树苗 + 泥土 + 清水合成 · 从 1 格无限延展',
  },
  {
    id: 'minigames',
    index: '配方 03',
    name: '小游戏合集',
    category: '趣味',
    version: '跨版本 (1.16.5+)',
    desc: '多样的轻量派对玩法，朋友联机或者休息摸鱼更欢乐！',
    feature: '五种以上轮换玩法，每周都有新乐子',
    permission: '所有人',
    image: './images/xyx.webp',
    width: 1350,
    height: 787,
    ingredients: ['gold', 'redstone', 'gold', 'slime', 'clock', 'slime', 'note', 'note', 'note'],
    craftResultIcon: '🎮',
    craftNote: '由红石 + 音符盒 + 粘液块合成 · 休闲派对首选',
  },
  {
    id: 'pit',
    index: '配方 04',
    name: '天坑乱斗',
    category: 'PVP',
    version: '跨版本 (1.16.5+)',
    desc: '创见独家打造，信仰之跃纵身跳入巨坑，然后开启混战！',
    feature: '战斗爽！经验与货币记录你的每一次高光击杀',
    permission: '所有人',
    image: './images/pit.webp',
    width: 1193,
    height: 773,
    ingredients: ['iron', 'sword', 'iron', 'tnt', 'obsidian', 'tnt', 'gold', 'apple', 'gold'],
    craftResultIcon: '⚔️',
    craftNote: '由铁剑 + 黑曜石 + 金苹果合成 · 爽快混战体验',
  },
  {
    id: 'villager-defense',
    index: '配方 05',
    name: '村民保卫战',
    category: '休闲、挑战',
    version: '跨版本 (1.16.5+)',
    desc: '村庄正在被尸潮入侵，守住村门与村民，迎接一轮轮升级强化！',
    feature: '类肉鸽波次玩法，团队协作打怪超爽',
    permission: '所有人',
    image: './images/vd.webp',
    width: 1600,
    height: 900,
    ingredients: ['emerald', 'bell', 'emerald', 'bow', 'shield', 'bow', 'iron', 'pumpkin', 'iron'],
    craftResultIcon: '🛡️',
    craftNote: '由绿宝石 + 钟 + 盾牌合成 · 类肉鸽防守波次',
  },
  {
    id: 'skywars',
    index: '配方 06',
    name: '空岛战争',
    category: 'PVP',
    version: '跨版本 (1.16.5+)',
    desc: '创见独家打造，搭建、抢夺、弓箭与近战交锋的 PVP 综合能力考验',
    feature: '经验与货币全服互通，每一局战斗都有真实收获',
    permission: '所有人',
    image: './images/skywar.webp',
    width: 1600,
    height: 979,
    ingredients: ['ender', 'feather', 'ender', 'diamond', 'bow', 'diamond', 'wool', 'tnt', 'wool'],
    craftResultIcon: '🏹',
    craftNote: '由末影珍珠 + 钻石 + 羊毛桥合成 · 经济互通',
  },
];

export const TIMELINE: TimelineItem[] = [
  { when: '2022.08', title: '面板服起步', desc: 'YIFUMC 诞生，初二升初三的腐竹拿着几十块一个月的面板服笨拙起步。', mood: 'normal' },
  { when: '2023.06', title: '被迫关服', desc: '面对中考压力不得不关服，那时还没有足够的能力守护大家的心血。', mood: 'low' },
  { when: '2023.08', title: '年少气盛的重开', desc: '重新开服却反复重置世界，玩家们盖的房子一夜清零，群里慢慢安静下来。', mood: 'low' },
  { when: '2024', title: '赌气散群、关服', desc: '一次争执后赌气解散 QQ 群并关服，与曾经最信任的一批玩家彻底走散。', mood: 'low' },
  { when: '2025', title: '重建与沉淀', desc: '更名 CREATEFUL，更换 BGP 服务器、重写插件配置与玩法，决心不再辜负。', mood: 'normal' },
  { when: '2026.07', title: '全新开荒的 CREATEFUL', desc: '高考结束，精力与时间全部回归，四年教训沉淀成全新的创见服务器。', mood: 'normal' },
  { when: 'Future', title: '未来，等你共创', desc: '这段日志还没有写完，下一个城镇与建筑故事，等你上线落笔。', mood: 'future' },
];

export const STORY_PARAGRAPHS: string[] = [
  '那个时候我初二升初三，拿着一台几十块一个月的面板服，笨拙地搭起了这个世界。那时候有很多人陪我——两百多个注册玩家，最高日活二三十人。他们帮我宣传、陪我熬夜、在里面盖了很多漂亮的房子。',
  '正如置顶评论说的那样，我跑路了。面临中考压力，迫不得已我关闭了服务器。我无法对在服务器里倾注了心血的玩家负责，那时我没有这个能力。',
  '中考过后，服务器也运行过，可是我当时太傻了。年少气盛，觉得“重来一次”没什么大不了，一次又一次地重置世界。玩家们辛辛苦苦盖房子、攒物资，一夜之间什么都没了。慢慢地，人越来越少，群里越来越安静。一次开服，有玩家嘲讽我，受不了的我赌气解散了 QQ 群，关掉了服务器，跟那些曾经最信任我的人彻底走散了。',
  '我也不知道为什么当时会这么傻。凭什么他们要选择一个没有优化、没有反作弊、玩家有问题还要和腐竹一起查百度的服务器。',
  '现在，我高考结束了。时间比以前多了很多，我把服务器重新搭了起来。换了 BGP 服务器，重新设计了玩法，认认真真写了插件配置，优化了玩家体验。',
  '可是我自以为是地认为，做好了人会自动来。事实并非如此，日常就是 0 人在线。我想找点建筑截图宣传，问起刚上线的玩家时，死去的记忆又开始攻击我——没有玩家 → 没有新人 → 老玩家流失 → 鬼服。',
  '“四年老服”不只是一个标签。它意味着这个服务器有故事、有沉淀、有教训，不会像三天热度的快餐服一样突然消失。服务器在，承诺就在。',
  '“全新开荒”也不只是一个噱头。无论你什么时候进来，此刻进来，你就是这个世界的开拓者。没有老玩家比你多玩两年的等级压制，没有遍地废弃建筑，一切等你来书写。',
];

export const CONSOLE_LOG_LINES: { time: string; level: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS'; msg: string }[] = [
  { time: '2022-08-09 19:20:04', level: 'INFO', msg: '[Server thread/INFO]: Starting YIFUMC on panel server (257 players registered)...' },
  { time: '2023-06-15 22:00:00', level: 'WARN', msg: '[Server thread/WARN]: High school entrance exam approaching. Stopping server.' },
  { time: '2023-08-10 14:11:32', level: 'WARN', msg: '[WorldManager/WARN]: World reset triggered repeatedly. Player trust dropping...' },
  { time: '2024-03-04 21:45:19', level: 'ERROR', msg: '[Community/ERROR]: QQ Group disbanded. Connection lost with old friends.' },
  { time: '2025-11-18 16:00:00', level: 'INFO', msg: '[Rebirth/INFO]: Rebranding to CREATEFUL · Migrating to BGP 3-line VPS & anti-cheat.' },
  { time: '2026-07-01 00:00:01', level: 'SUCCESS', msg: '[CREATEFUL/INFO]: Done! Fresh season launched on 1.16.5+. Waiting for new pioneers...' },
];

export const GALLERY: GalleryItem[] = [
  { src: './images/2022-08-26_15.36.24.webp', caption: 'CREATEFUL 纯净生存出生点', alt: 'CREATEFUL 纯净生存出生点', width: 1600, height: 900 },
  { src: './images/lobby.webp', caption: '玩家打造的服务器主城', alt: '玩家打造的服务器主城', width: 1600, height: 991 },
  { src: './images/1.webp', caption: 'ikun_0v0 作品', alt: 'ikun_0v0 建筑作品', width: 1600, height: 951 },
  { src: './images/2.webp', caption: 'hhdxbsb 作品', alt: 'hhdxbsb 建筑作品', width: 1600, height: 951 },
  { src: './images/3.webp', caption: '冬日圣诞社区活动', alt: '圣诞活动合影与场景', width: 1600, height: 971 },
  { src: './images/4.webp', caption: '玩家社区城镇建筑', alt: '玩家社区建筑', width: 1600, height: 951 },
  { src: './images/old2.webp', caption: '记忆里的养老服主城', alt: '养老服主城旧影', width: 1543, height: 908 },
  { src: './images/castle.webp', caption: 'ikun_0v0 城堡建筑', alt: 'ikun_0v0 城堡作品', width: 1600, height: 900 },
];

export const STAFF: StaffItem[] = [
  {
    name: '腐竹 YIFU',
    role: 'OWNER',
    roleVariant: 'owner',
    skin: './skin/yifu233.png',
    desc: '服务器创始人兼主要开发者，负责服务器整体运营、玩法架构与底层维护。',
    motto: '全心全意',
  },
  {
    name: '管理 理塘',
    role: 'ADMIN',
    roleVariant: 'admin',
    skin: './skin/lt.png',
    desc: '负责玩家管理、纠纷协调与社区氛围建设，新玩家入服有问题优先找他。',
    motto: '游戏内问题咨询首选',
  },
  {
    name: '技术 why',
    role: 'DEV',
    roleVariant: 'dev',
    skin: './skin/why.png',
    desc: '负责插件配置、反作弊系统调优、仪表盘与网页前端开发维护。',
    motto: '不折腾不舒服',
  },
];

export const ACHIEVEMENTS: AchievementItem[] = [
  { target: 51, suffix: '+', label: '举报处理', desc: '认真核实每一条异常反馈，守护公平纯净的社区秩序。', advancement: '公正裁决' },
  { target: 321, suffix: '', label: '攻击拦截', desc: 'BGP 线路与反作弊协同防御，拦截恶意压测与违规行为。', advancement: '铜墙铁壁' },
  { target: 257, suffix: '', label: '累计注册', desc: '从 2022 到 2026，每一个 ID 都曾在这片方块世界留下足迹。', advancement: '星火不熄' },
];
