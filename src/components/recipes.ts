import { RECIPES, RecipeItem } from '../data/content';

const INGREDIENT_META: Record<string, { label: string; emoji: string; bg: string }> = {
  empty: { label: '空槽', emoji: '', bg: 'rgba(15, 23, 42, 0.45)' },
  oak: { label: '橡木原木', emoji: '🪵', bg: '#6e4e2e' },
  grass: { label: '草方块', emoji: '🌿', bg: '#4e8737' },
  stone: { label: '石头', emoji: '🪨', bg: '#686e75' },
  lantern: { label: '灯笼', emoji: '🏮', bg: '#b45309' },
  cobble: { label: '圆石', emoji: '🧱', bg: '#575c63' },
  chest: { label: '箱子', emoji: '🧰', bg: '#9a682e' },
  sapling: { label: '树苗', emoji: '🌱', bg: '#3f7a2c' },
  water: { label: '水桶', emoji: '💧', bg: '#2563eb' },
  gold: { label: '金锭', emoji: '🪙', bg: '#ca8a04' },
  redstone: { label: '红石粉', emoji: '🔴', bg: '#991b1b' },
  slime: { label: '粘液块', emoji: '🟩', bg: '#4d7c0f' },
  clock: { label: '时钟', emoji: '🕰️', bg: '#b45309' },
  note: { label: '音符盒', emoji: '🎵', bg: '#7c2d12' },
  iron: { label: '铁锭', emoji: '⚙️', bg: '#64748b' },
  sword: { label: '铁剑', emoji: '⚔️', bg: '#475569' },
  tnt: { label: 'TNT', emoji: '🧨', bg: '#b91c1c' },
  obsidian: { label: '黑曜石', emoji: '🟪', bg: '#312e81' },
  apple: { label: '金苹果', emoji: '🍎', bg: '#d97706' },
  emerald: { label: '绿宝石', emoji: '💚', bg: '#059669' },
  bell: { label: '集市钟', emoji: '🔔', bg: '#d97706' },
  bow: { label: '弓箭', emoji: '🏹', bg: '#78350f' },
  shield: { label: '盾牌', emoji: '🛡️', bg: '#334155' },
  pumpkin: { label: '南瓜灯', emoji: '🎃', bg: '#c2410c' },
  ender: { label: '末影珍珠', emoji: '🟣', bg: '#0f766e' },
  feather: { label: '羽毛', emoji: '🪶', bg: '#94a3b8' },
  diamond: { label: '钻石', emoji: '💎', bg: '#0284c7' },
  wool: { label: '羊毛', emoji: '🧶', bg: '#cbd5e1' },
};

/**
 * 渲染交互式 MC 3×3 配方合成台 + 六大玩法完整网格
 */
export function initRecipesWorkbench(): void {
  const benchEl = document.getElementById('crafting-workbench');
  const gridEl = document.getElementById('recipes-grid');
  if (!benchEl || !gridEl) return;

  let activeId = RECIPES[0].id;

  const renderBench = (recipe: RecipeItem) => {
    const slotsHtml = recipe.ingredients
      .map((code) => {
        const meta = INGREDIENT_META[code] || INGREDIENT_META.empty;
        return `<div class="craft-slot" title="${meta.label}" style="background:${meta.bg}">
          <span>${meta.emoji}</span>
        </div>`;
      })
      .join('');

    const tabsHtml = RECIPES.map(
      (r) => `<button type="button" class="craft-tab ${r.id === recipe.id ? 'is-active' : ''}" data-recipe-tab="${r.id}">
        <span>${r.craftResultIcon}</span> ${r.name}
      </button>`
    ).join('');

    benchEl.innerHTML = `
      <div class="workbench__tabs" role="tablist" aria-label="选择服务器玩法配方">${tabsHtml}</div>
      <div class="workbench__stage">
        <div class="workbench__grid" aria-label="3×3 玩法合成配方">
          ${slotsHtml}
        </div>
        <div class="workbench__arrow" aria-hidden="true">➔</div>
        <div class="workbench__output">
          <div class="craft-slot craft-slot--result">${recipe.craftResultIcon}</div>
          <div class="workbench__info">
            <span class="mono workbench__idx">${recipe.index} · ${recipe.category}</span>
            <h4>${recipe.name}</h4>
            <p>${recipe.craftNote}</p>
            <span class="workbench__meta">支持版本：${recipe.version} · 权限：${recipe.permission}</span>
          </div>
        </div>
      </div>
    `;

    benchEl.querySelectorAll<HTMLButtonElement>('[data-recipe-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = RECIPES.find((r) => r.id === btn.dataset.recipeTab);
        if (next) {
          activeId = next.id;
          renderBench(next);
          syncCards();
        }
      });
    });
  };

  const renderCards = () => {
    gridEl.innerHTML = RECIPES.map(
      (r) => `
      <article class="recipe-card ${r.id === activeId ? 'is-selected' : ''}" data-recipe-card="${r.id}">
        <div class="recipe-card__media">
          <img src="${r.image}" alt="${r.name}实机截图" loading="lazy" decoding="async" width="${r.width}" height="${r.height}">
          <span class="recipe-card__idx mono">${r.index}</span>
          <span class="recipe-card__cat">${r.category}</span>
        </div>
        <div class="recipe-card__body">
          <h3>${r.name}</h3>
          <p class="recipe-card__desc">${r.desc}</p>
          <dl class="recipe-card__spec">
            <div><dt>版本</dt><dd>${r.version}</dd></div>
            <div><dt>类型</dt><dd>${r.category}</dd></div>
            <div><dt>特色</dt><dd>${r.feature}</dd></div>
            <div><dt>权限</dt><dd class="hl">${r.permission}</dd></div>
          </dl>
        </div>
      </article>
    `
    ).join('');

    gridEl.querySelectorAll<HTMLElement>('[data-recipe-card]').forEach((card) => {
      card.addEventListener('click', () => {
        const next = RECIPES.find((r) => r.id === card.dataset.recipeCard);
        if (next) {
          activeId = next.id;
          renderBench(next);
          syncCards();
        }
      });
    });
  };

  const syncCards = () => {
    gridEl.querySelectorAll<HTMLElement>('[data-recipe-card]').forEach((card) => {
      card.classList.toggle('is-selected', card.dataset.recipeCard === activeId);
    });
  };

  renderBench(RECIPES[0]);
  renderCards();
}
