export interface FeatureItem {
  id: string;
  title: string;
  en: string;
  bodyHtml: string;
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
  descHtml: string;
  motto: string;
}

export interface AchievementItem {
  target: number;
  suffix: string;
  label: string;
  sub: string;
}

export const SERVER_INFO = {
  ip: 'mc.createful.cn',
  version: '1.16.5+',
  qqGroup: '1054662513',
  typingPhrases: ['革故鼎新', '披星戴月', '破旧立新', 'Createful', '吐故纳新'],
  links: {
    wiki: 'https://wiki.createful.cn/docs',
    qq: 'https://qm.qq.com/q/43ovCosqCc',
    dashboard: 'https://dashboard.createful.cn',
    survey: 'https://v.wjx.cn/vm/eRJnSJ4.aspx',
    feedback: 'https://www.wjx.cn/vm/PLDVU7J.aspx',
    bilibiliStory: 'https://www.bilibili.com/opus/1221973729683177488',
    bilibiliOld: 'https://www.bilibili.com/opus/699029279295406103',
    legacy269: '../26.9/',
  },
};

export const FEATURES: FeatureItem[] = [
  {
    id: 'perf',
    title: '完美体验',
    en: 'Performance',
    icon: 'perf',
    bodyHtml: '本服务器采用BGP三线优化的VPS<br>保证玩家的游戏流畅性与稳定性<br>同时拥有先进的反作弊<br>注重玩家游戏体验，让外挂无处遁形',
  },
  {
    id: 'community',
    title: '温馨环境',
    en: 'Community',
    icon: 'community',
    bodyHtml: '本服是和谐温馨的小型公益服<br>即使你的财产不保护，也<del>应该</del>没有玩家会来盗取',
  },
  {
    id: 'staff',
    title: '管理团队',
    en: 'Staff',
    icon: 'staff',
    bodyHtml: '服务器管理团队由学生组成<br>拥有丰富的开服与服务器维护经验，我们致力于提供给玩家好的体验',
  },
];

export const RECIPES: RecipeItem[] = [
  {
    id: 'survival',
    index: '配方 1',
    name: '插件生存',
    category: '生存',
    version: '1.16.5+',
    desc: '我们的主服务器，提供原汁原味的Minecraft生存体验',
    feature: '原版体验，社区建设',
    permission: '所有人',
    image: './images/67c18767d0e0a243d40827ce.webp',
    width: 1600,
    height: 844,
  },
  {
    id: 'oneblock',
    index: '配方 2',
    name: '单方块生存',
    category: '生存',
    version: '跨版本（1.16.5+）',
    desc: '创见独家打造，从一个方块开始打造独一无二的世界',
    feature: '全新玩法，比插件生存更新奇的生存体验',
    permission: '所有人',
    image: './images/ob.webp',
    width: 1193,
    height: 773,
  },
  {
    id: 'minigames',
    index: '配方 3',
    name: '小游戏',
    category: '趣味',
    version: '跨版本（1.16.5+）',
    desc: '多样的游戏玩法，多人游戏更欢乐！',
    feature: '五种以上玩法，一周一个不重样',
    permission: '所有人',
    image: './images/xyx.webp',
    width: 1350,
    height: 787,
  },
  {
    id: 'pit',
    index: '配方 4',
    name: '天坑乱斗',
    category: 'PVP',
    version: '跨版本（1.16.5+）',
    desc: '创见独家打造，信仰之跃，然后战斗',
    feature: '战斗爽！经验与货币，让你的每次击杀都被记录',
    permission: '所有人',
    image: './images/pit.webp',
    width: 1193,
    height: 773,
  },
  {
    id: 'villager-defense',
    index: '配方 5',
    name: '村民保卫战',
    category: '休闲、挑战',
    version: '跨版本（1.16.5+）',
    desc: '村庄正在被入侵，村民需要你的帮助！',
    feature: '类肉鸽玩法，一字打怪爽',
    permission: '所有人',
    image: './images/vd.webp',
    width: 1600,
    height: 900,
  },
  {
    id: 'skywars',
    index: '配方 6',
    name: '空岛战争',
    category: 'PVP',
    version: '跨版本（1.16.5+）',
    desc: '创见独家打造，PVP综合能力的考验',
    feature: '战斗爽！经验与货币全服互通，每次战斗都有收获！',
    permission: '所有人',
    image: './images/skywar.webp',
    width: 1600,
    height: 979,
  },
];

export const TIMELINE: TimelineItem[] = [
  { when: '2022', title: '面板服起步', desc: 'YIFUMC诞生', mood: 'normal' },
  { when: '2023·6', title: '被迫关服', desc: '升学压力下不得不关闭服务器', mood: 'low' },
  { when: '2023·8', title: '年少气盛的重开', desc: '重新开服，却因年少气盛反复重置世界，玩家心血一夜清零，人也越来越少。', mood: 'low' },
  { when: '2024', title: '赌气散群、关服', desc: '一次赌气解散了 QQ 群、再次关服，也与曾最信任的玩家走散。', mood: 'low' },
  { when: '2025', title: '重建服务器', desc: '更名CREATEFUL，更换 BGP 服务器、重新设计玩法、认真写插件配置，从头优化玩家体验。', mood: 'normal' },
  { when: '2026·7', title: '全新开荒的 CREATEFUL', desc: '四年经历沉淀成经验，全新的创见服务器开荒。', mood: 'normal' },
  { when: 'Future', title: '未来，等你共创', desc: '这段历程还没有写完，下一段由你落笔。', mood: 'future' },
];

export const STORY_PARAGRAPHS_HTML: string[] = [
  '我从来没有在B站发过专栏，之所以说我的服务器四岁了，可以参考 <a href="https://www.bilibili.com/opus/699029279295406103" target="_blank" rel="noopener noreferrer">B站动态原帖</a>',
  '那个时候我初二升初三，拿着一台几十块一个月的面板服，笨拙地搭起了这个世界。那时候有很多人陪我——两百多个注册玩家，最高日活二三十人。他们帮我宣传、陪我熬夜、在里面盖了很多漂亮的房子。',
  '正如他的置顶评论。我跑路了，面临中考压力，迫不得已我关闭了服务器。我无法对在服务器里倾注了心血的玩家负责，那时我没有这个能力。',
  '中考过后，服务器也运行过，可是我当时太傻了。年少气盛，觉得"重来一次"没什么大不了，一次又一次地重置世界。玩家们辛辛苦苦盖房子、攒物资，一夜之间什么都没了。慢慢地，人越来越少，群里越来越安静。一次开服，有玩家嘲讽我，受不了的我赌气解散了QQ群，关掉了服务器，跟那些曾经最信任我人，彻底走散了。',
  '我也不知道为什么，当时我会这么傻。凭什么他们要选择一个，没有优化、没有反作弊，玩家有问题和腐竹一起查百度的服务器。',
  '现在，我高考结束了。时间比以前多了很多，我把服务重新搭了起来。换了BGP服务器，重新设计了玩法，认认真真写了插件配置，优化了玩家体验。',
  '（可以在这里看我跑路了没 <a href="https://dashboard.createful.cn" target="_blank" rel="noopener noreferrer">dashboard.createful.cn</a>）',
  '可是我自以为是地认为，做好了人会自动来。事实并非如此。',
  '日常就是0人在线。',
  '我想找点建筑宣传服务器，于是在玩家上线的时候我问了他。',
  '这时，也就是写下这篇文章的前一个小时，死去的记忆又开始攻击我。我真是犯浑，真辜负了之前的玩家们。',
  '<em>没有玩家--没有新人--老玩家流失--鬼服</em>',
  '这是我不想看见的，不愿面对的情况。现在我高考结束，有了时间，有了精力，有了决心。',
  '"四年老服"不只是一个标签。它意味着：这个服务器有故事、有沉淀、有经验，不会像那些三天热度小服务器一样突然消失。服务器在，承诺就在。',
  '"全新开荒"也不只是一个噱头。它意味着：无论你是什么时候进来的，此刻进来，你就是这个世界的开拓者。没有老玩家比你多玩两年等级压制，没有遍地都是的废弃建筑，一切都等你来书写。',
  '于是，就有了 全新的CREATEFUL服务器。',
  '如果你有兴趣听完我的故事 欢迎访问服务器官网 <a href="https://createful.cn" target="_blank" rel="noopener noreferrer">createful.cn</a>',
];

export const GALLERY: GalleryItem[] = [
  { src: './images/2022-08-26_15.36.24.webp', caption: 'CREATEFUL纯净生存出生点', alt: 'CREATEFUL纯净生存出生点', width: 1600, height: 900 },
  { src: './images/lobby.webp', caption: '玩家打造的服务器主城', alt: '玩家打造的服务器主城', width: 1600, height: 991 },
  { src: './images/1.webp', caption: 'ikun_0v0作品', alt: 'ikun_0v0作品', width: 1600, height: 951 },
  { src: './images/2.webp', caption: 'hhdxbsb作品', alt: 'hhdxbsb作品', width: 1600, height: 951 },
  { src: './images/3.webp', caption: '圣诞活动', alt: '圣诞活动', width: 1600, height: 971 },
  { src: './images/4.webp', caption: '玩家社区建筑', alt: '玩家社区建筑', width: 1600, height: 951 },
  { src: './images/old2.webp', caption: '养老服主城', alt: '养老服主城', width: 1543, height: 908 },
  { src: './images/castle.webp', caption: 'ikun_0v0作品', alt: 'ikun_0v0作品（城堡建筑）', width: 1600, height: 900 },
];

export const STAFF: StaffItem[] = [
  {
    name: '腐竹 YIFU',
    role: 'OWNER',
    roleVariant: 'owner',
    skin: './skin/yifu233.png',
    descHtml: '服务器创始人兼主要开发者<br>负责服务器整体运营和技术支持',
    motto: '全心全意',
  },
  {
    name: '管理 理塘',
    role: 'ADMIN',
    roleVariant: 'admin',
    skin: './skin/lt.png',
    descHtml: '负责玩家管理和社区建设<br>处理日常事务和玩家纠纷',
    motto: '游戏内问题咨询首选',
  },
  {
    name: '技术 why',
    role: 'DEV',
    roleVariant: 'dev',
    skin: './skin/why.png',
    descHtml: '负责服务器技术维护<br>插件开发和性能优化',
    motto: '你觉得真的那就是真的',
  },
];

export const ACHIEVEMENTS: AchievementItem[] = [
  { target: 51, suffix: '+', label: '处理玩家举报', sub: 'Reports Handled' },
  { target: 321, suffix: '', label: '防御攻击次数', sub: 'Attacks Blocked' },
  { target: 257, suffix: '', label: '注册玩家', sub: 'Players Registered' },
];
