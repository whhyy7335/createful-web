import type { TexMap } from './pixel-textures';

// 只读用户提供的方块正面和物品贴图。忽略同名的其他命名空间、模型和脚本。
const slots: Record<string, string> = {
  'block/grass_block_side': 'grass', 'block/dirt': 'dirt', 'block/coarse_dirt': 'coarseDirt',
  'block/gravel': 'gravel', 'block/stone': 'stone', 'block/andesite': 'andesite',
  'block/cobblestone': 'cobble', 'block/stone_bricks': 'stoneBricks',
  'block/cracked_stone_bricks': 'crackedBricks', 'block/smooth_stone': 'smoothStone',
  'block/deepslate': 'deepslate', 'block/coal_ore': 'coalOre', 'block/iron_ore': 'ironOre',
  'block/copper_ore': 'copperOre', 'block/redstone_ore': 'redstoneOreStone',
  'block/oak_planks': 'oak', 'block/oak_log': 'log', 'block/bookshelf': 'bookshelf',
  'block/copper_block': 'copper', 'block/emerald_block': 'emerald', 'block/beacon': 'beacon',
  'block/redstone_lamp': 'lampOff', 'block/redstone_lamp_on': 'lampOn',
  'block/copper_bulb_lit': 'bulbOn', 'block/crafter_north': 'crafterOff',
  'block/repeater_on': 'repeaterOn', 'block/enchanting_table_side': 'enchantingTable',
  'block/campfire_fire': 'campfire', 'item/lantern': 'lantern', 'item/brewing_stand': 'brewingStand',
  'item/diamond': 'diamond', 'item/bread': 'bread', 'item/potion': 'potion',
  'block/chest_front': 'chest',
};

export async function readShelterPack(files: Record<string, string | File>): Promise<TexMap> {
  const surfaces: TexMap = {};
  const selected = new Map<string, string | File>();
  for (const [path, file] of Object.entries(files)) {
    if (/(^|\/)assets\//.test(path) && !/(^|\/)assets\/minecraft\/textures\//.test(path)) continue;
    const key = path.match(/(?:^|\/)((?:block|item)\/\w+)\.png$/)?.[1];
    if (key && slots[key]) selected.set(slots[key], file);
  }
  await Promise.all(Array.from(selected, async ([name, file]) => {
    const url = typeof file === 'string' ? file : URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const n = img.naturalWidth;
      if (n < 1 || img.naturalHeight % n !== 0) return;
      const tile = document.createElement('canvas');
      tile.width = tile.height = 16;
      const ctx = tile.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      // 纵向动画条取第一帧，房间内的动态光照与粒子独立绘制。
      ctx.drawImage(img, 0, 0, n, n, 0, 0, 16, 16);
      surfaces[name] = tile;
    } catch {
      // 单张损坏不影响其他文件，仍然使用内置贴图。
    } finally {
      if (typeof file !== 'string') URL.revokeObjectURL(url);
    }
  }));
  return surfaces;
}
