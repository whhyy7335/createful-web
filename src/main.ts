import './styles/tokens.css';
import './styles/main.css';
import './styles/strata.css';

import { LANDMARKS, LandmarkData } from './data/settlements';
import {
  ACHIEVEMENTS,
  FEATURES,
  GALLERY,
  RECIPES,
  STAFF,
  STORY_PARAGRAPHS_HTML,
  TIMELINE,
} from './data/content';
import { createVoxelWorld, DayPhase } from './scene/world';
import { copyServerIp, initServerPulse } from './components/server-status';
import { initAltitudeRuler, STRATA } from './components/altitude-ruler';
import { initSkinCubes } from './components/skin-cube';
import { initGalleryLightbox } from './components/lightbox';
import { initMcChat } from './components/mc-chat';
import { initTyping } from './components/typing';
import { initScrollReveal } from './components/reveal';
import { showAdvancement } from './components/toast';

function renderSections(): void {
  const stopsEl = document.getElementById('altitude-stops');
  if (stopsEl) {
    STRATA.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'altitude-stop mono';
      btn.dataset.stratumTarget = s.id;
      btn.innerHTML = `<span>${s.name}</span><strong>${s.yLabel}</strong>`;
      stopsEl.appendChild(btn);
    });
  }

  // 01 三大特性
  const featuresEl = document.getElementById('features-grid');
  if (featuresEl) {
    const iconSvg: Record<string, string> = {
      perf: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0-3 11v3h6v-3a6 6 0 0 0-3-11zM9 20h6M10 17h4"/></svg>',
      community: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10 12 3l8 7v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM9 21v-7h6v7"/></svg>',
      staff: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 6a3 3 0 0 1 0 6M18 20v-2a4 4 0 0 0-2-3.5"/></svg>',
    };
    featuresEl.innerHTML = FEATURES.map(
      (f, idx) => `
      <article class="feature-card reveal" style="transition-delay:${idx * 70}ms">
        <div class="feature-card__icon" aria-hidden="true">${iconSvg[f.icon]}</div>
        <h3>${f.title}<small>${f.en}</small></h3>
        <p>${f.bodyHtml}</p>
      </article>
    `
    ).join('');
  }

  // 02 六大配方（干净精致卡片）
  const recipesEl = document.getElementById('recipes-grid');
  if (recipesEl) {
    recipesEl.innerHTML = RECIPES.map(
      (r, idx) => `
      <article class="recipe-card reveal" style="transition-delay:${(idx % 3) * 65}ms">
        <div class="recipe-card__media">
          <img src="${r.image}" alt="${r.name}服务器截图" loading="lazy" decoding="async" width="${r.width}" height="${r.height}">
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
  }

  // 03 生存进度时间线
  const tlEl = document.getElementById('timeline-list');
  if (tlEl) {
    tlEl.innerHTML = TIMELINE.map(
      (item, idx) => `
      <li class="tl-item reveal ${item.mood === 'low' ? 'is-low' : item.mood === 'future' ? 'is-future' : ''}" style="transition-delay:${Math.min(idx * 45, 220)}ms">
        <span class="tl-item__when mono">${item.when}</span>
        <h3>${item.title}</h3>
        <p>${item.desc}</p>
      </li>
    `
    ).join('');
  }

  // 04 四年老服的故事（保留 26.9 全部原汁中文）
  const proseEl = document.getElementById('story-prose');
  const expandBtn = document.getElementById('story-expand-btn');
  let expanded = false;

  const renderProse = () => {
    if (!proseEl) return;
    const list = expanded ? STORY_PARAGRAPHS_HTML : STORY_PARAGRAPHS_HTML.slice(0, 4);
    proseEl.innerHTML = list.map((html) => `<p>${html}</p>`).join('');
    if (expandBtn) {
      expandBtn.textContent = expanded ? '收起完整自传 ↑' : '点击展开完整自传 ↓';
    }
  };
  renderProse();

  expandBtn?.addEventListener('click', () => {
    expanded = !expanded;
    renderProse();
  });

  // 05 玩家作品画廊
  const galleryEl = document.getElementById('gallery-grid');
  if (galleryEl) {
    galleryEl.innerHTML = GALLERY.map(
      (g, idx) => `
      <button class="gallery-card reveal" type="button" data-gallery-index="${idx}" style="transition-delay:${(idx % 4) * 55}ms">
        <img src="${g.src}" alt="${g.alt}" loading="lazy" decoding="async" width="${g.width}" height="${g.height}">
        <span class="gallery-card__cap">${g.caption}</span>
      </button>
    `
    ).join('');
  }

  // 06 管理团队（CSS 3D 像素方块头）
  const teamEl = document.getElementById('team-grid');
  if (teamEl) {
    teamEl.innerHTML = STAFF.map(
      (m, idx) => `
      <article class="member-card reveal" style="transition-delay:${idx * 70}ms">
        <div class="skin-stage" role="img" aria-label="${m.name} 的 3D Minecraft 像素头像">
          <div class="skin-cube" data-skin="${m.skin}">
            <div class="skin-face face--front"></div>
            <div class="skin-face face--back"></div>
            <div class="skin-face face--right"></div>
            <div class="skin-face face--left"></div>
            <div class="skin-face face--top"></div>
            <div class="skin-face face--bottom"></div>
          </div>
        </div>
        <div class="member-info">
          <h3>${m.name} <span class="role-pill role-pill--${m.roleVariant} mono">${m.role}</span></h3>
          <p>${m.descHtml}</p>
          <div class="member-motto">座右铭：${m.motto}</div>
        </div>
      </article>
    `
    ).join('');
  }

  // 07 已获得成就
  const achEl = document.getElementById('achievements-grid');
  if (achEl) {
    achEl.innerHTML = ACHIEVEMENTS.map(
      (a, idx) => `
      <article class="ach-card reveal" style="transition-delay:${idx * 70}ms">
        <div class="ach-card__num mono" data-count-target="${a.target}" data-count-suffix="${a.suffix}">0${a.suffix}</div>
        <div class="ach-card__label">${a.label}</div>
        <div class="ach-card__sub">${a.sub}</div>
      </article>
    `
    ).join('');
  }
}

function initCountUp(): void {
  const nums = Array.from(document.querySelectorAll<HTMLElement>('[data-count-target]'));
  if (!nums.length) return;
  let triggered = false;
  const obs = new IntersectionObserver(
    (entries) => {
      if (triggered || !entries[0]?.isIntersecting) return;
      triggered = true;
      obs.disconnect();
      nums.forEach((el) => {
        const target = Number(el.dataset.countTarget || 0);
        const suffix = el.dataset.countSuffix || '';
        const start = performance.now();
        const dur = 900;
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / dur);
          const val = Math.round(target * (1 - Math.pow(1 - p, 3)));
          el.textContent = `${val}${suffix}`;
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    },
    { threshold: 0.25 }
  );
  const sec = document.getElementById('bedrock');
  if (sec) obs.observe(sec);
}

function initHeaderScrollTheme(): void {
  const header = document.getElementById('hud-header');
  const features = document.getElementById('features');
  const timeline = document.getElementById('timeline');
  if (!header || !features || !timeline) return;

  const update = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 48);
    document.body.classList.toggle('is-deep-stratum', y + 120 >= timeline.offsetTop);
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
}

function initMobileMenu(): void {
  const toggle = document.getElementById('hud-menu-toggle');
  const panel = document.getElementById('hud-mobile-panel');
  if (!toggle || !panel) return;

  toggle.addEventListener('click', () => {
    const nextOpen = panel.hidden;
    panel.hidden = !nextOpen;
    toggle.setAttribute('aria-expanded', String(nextOpen));
  });

  panel.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

function initEasterEggBlock(): void {
  const block = document.getElementById('egg-block');
  if (!block) return;
  let cracked = false;
  block.addEventListener('click', () => {
    if (cracked) return;
    cracked = true;
    block.classList.add('is-cracked');
    showAdvancement('进度达成！', '你敲碎了创见的第一块方块。欢迎回家。', '🧱');
    window.setTimeout(() => {
      block.classList.remove('is-cracked');
      cracked = false;
    }, 420);
  });
}

function initWorldHud(): void {
  const surface = document.getElementById('surface');
  const worldContainer = document.getElementById('voxel-world');
  const spawnBadge = document.getElementById('spawn-float-badge');
  const tooltip = document.getElementById('world-tooltip');
  const drawer = document.getElementById('landmark-drawer');
  const bar = document.getElementById('landmark-bar');

  if (!surface || !worldContainer) return;

  const drawerBadge = document.getElementById('drawer-badge')!;
  const drawerImg = document.getElementById('drawer-img') as HTMLImageElement;
  const drawerTitle = document.getElementById('drawer-title')!;
  const drawerDesc = document.getElementById('drawer-desc')!;
  const drawerBuilders = document.getElementById('drawer-builders')!;
  const drawerTp = document.getElementById('drawer-tp')!;
  const drawerTags = document.getElementById('drawer-tags')!;
  const drawerClose = document.getElementById('drawer-close');

  const openDrawer = (lm: LandmarkData | null) => {
    if (!drawer) return;
    if (!lm) {
      drawer.classList.remove('is-open');
      document.body.classList.remove('has-landmark-drawer');
      window.setTimeout(() => {
        if (!drawer.classList.contains('is-open')) drawer.hidden = true;
      }, 320);
      return;
    }
    drawerBadge.textContent = lm.badge;
    drawerImg.src = lm.image;
    drawerImg.alt = lm.name;
    drawerTitle.textContent = lm.name;
    drawerDesc.textContent = lm.description;
    drawerBuilders.textContent = lm.builders;
    drawerTp.textContent = lm.tpCommand;
    drawerTags.innerHTML = lm.tags.map((t) => `<span class="tag-chip">${t}</span>`).join('');
    drawer.hidden = false;
    requestAnimationFrame(() => drawer.classList.add('is-open'));
    document.body.classList.add('has-landmark-drawer');
  };

  const syncPills = (activeId: string | null) => {
    bar?.querySelectorAll<HTMLButtonElement>('[data-lm-id]').forEach((btn) => {
      const id = btn.dataset.lmId || '';
      btn.classList.toggle('is-active', id === (activeId ?? 'all'));
    });
  };

  const syncPhaseButtons = (phase: DayPhase) => {
    document.body.dataset.phase = phase;
    document.querySelectorAll<HTMLButtonElement>('[data-phase]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.phase === phase);
    });
  };

  const world = createVoxelWorld(worldContainer, {
    onHoverLandmark: (lm, clientX, clientY) => {
      if (!tooltip) return;
      if (!lm) {
        tooltip.hidden = true;
        return;
      }
      const rect = surface.getBoundingClientRect();
      // 如果视口已离开首屏，绝不展示 tooltip
      if (rect.bottom < 80) {
        tooltip.hidden = true;
        return;
      }
      const rx = Math.min(rect.width - 252, Math.max(12, clientX - rect.left + 14));
      const ry = Math.min(rect.height - 92, Math.max(70, clientY - rect.top + 14));
      tooltip.innerHTML = `<strong>${lm.name}</strong><span>${lm.summary}</span>`;
      tooltip.style.left = `${rx}px`;
      tooltip.style.top = `${ry}px`;
      tooltip.hidden = false;
    },
    onSelectLandmark: (lm) => {
      openDrawer(lm);
      syncPills(lm?.id ?? null);
    },
    onSpawnBadgeProject: (x, y, visible) => {
      if (!spawnBadge) return;
      spawnBadge.style.left = `${x}px`;
      spawnBadge.style.top = `${y}px`;
      spawnBadge.dataset.hidden = visible ? 'false' : 'true';
    },
    onPhaseChange: syncPhaseButtons,
  });

  if (bar) {
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'lm-pill is-active';
    allBtn.dataset.lmId = 'all';
    allBtn.textContent = '全景';
    allBtn.addEventListener('click', () => world.focusLandmark(null));
    bar.appendChild(allBtn);

    LANDMARKS.forEach((lm) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lm-pill ${lm.kind === 'village' ? 'lm-pill--village' : ''}`;
      btn.dataset.lmId = lm.id;
      btn.textContent = lm.shortLabel;
      btn.addEventListener('click', () => world.focusLandmark(lm.id));
      bar.appendChild(btn);
    });
  }

  drawerClose?.addEventListener('click', () => world.focusLandmark(null));

  document.querySelectorAll<HTMLButtonElement>('[data-phase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      world.setDayPhase(btn.dataset.phase as DayPhase);
    });
  });

  document.getElementById('zoom-in-btn')?.addEventListener('click', () => world.zoomBy(-8));
  document.getElementById('zoom-out-btn')?.addEventListener('click', () => world.zoomBy(8));

  window.addEventListener(
    'scroll',
    () => {
      if (tooltip && !tooltip.hidden) tooltip.hidden = true;
    },
    { passive: true }
  );

  initMcChat(world);
}

function bootstrap(): void {
  renderSections();
  initTyping();
  initScrollReveal();
  initSkinCubes();
  initGalleryLightbox();
  initAltitudeRuler();
  initCountUp();
  initHeaderScrollTheme();
  initMobileMenu();
  initEasterEggBlock();
  initWorldHud();
  void initServerPulse();

  document.getElementById('hero-copy-ip')?.addEventListener('click', () => void copyServerIp());
  document.getElementById('spawn-float-badge')?.addEventListener('click', () => void copyServerIp());

  document.getElementById('beacon-return-btn')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showAdvancement('乘信标光柱返回地表！', '已回到 Y=64 主城出生点', '✨');
  });
}

bootstrap();
