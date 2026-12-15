/// <reference types="vite/client" />
import './styles/tokens.css';
import './styles/main.css';
import './styles/strata.css';
import './styles/motion.css';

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
import { createVoxelWorld } from './scene/world';
import { copyServerIp, initServerPulse } from './components/server-status';
import { initAltitudeRuler, STRATA } from './components/altitude-ruler';
import { initStrataMachines } from './components/strata-machines';
import { initSkinCubes } from './components/skin-cube';
import { initGalleryLightbox } from './components/lightbox';
import { initMcChat } from './components/mc-chat';
import { initTyping } from './components/typing';
import { initScrollReveal } from './components/reveal';
import { initDayCycle } from './components/day-cycle';
import { initTimeMachine } from './components/time-machine';
import { showAdvancement } from './components/toast';
import { initPressFeedback, reducedMotion, setPanelOpen } from './components/motion';

function renderSections(): void {
  const stopsEl = document.getElementById('altitude-stops');
  if (stopsEl) {
    STRATA.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'altitude-stop mono';
      btn.dataset.stratumTarget = s.id;
      btn.setAttribute('aria-label', s.yLabel + ' ' + s.name);
      btn.innerHTML = `<span>${s.name}</span><strong>${s.yLabel}</strong>`;
      stopsEl.appendChild(btn);
    });
  }

  const featuresEl = document.getElementById('features-grid');
  if (featuresEl) {
    const actions = {
      perf: ['红石信标机房', '反作弊巡检'],
      community: ['没上锁的温馨木屋', '偷看没锁的箱子'],
      staff: ['学生党附魔维护站', '触发深夜维护'],
    };
    featuresEl.innerHTML = FEATURES.map(f => {
      const [room, action] = actions[f.icon];
      return `
        <article class="feature-card" data-room="${f.icon}">
          <button class="feature-card__window" type="button" data-interact
            aria-label="${room}，${action}" title="${action}"></button>
          <div class="feature-card__body">
            <h3><canvas width="16" height="16" aria-hidden="true"></canvas>
              ${f.title}<small lang="en">${f.en}</small></h3>
            <p><span>${f.bodyHtml.split('<br>').join('</span><span>')}</span></p>
            ${f.icon === 'staff'
              ? '<a class="feature-card__action" href="#team">去 Y=-56 见见大家<span aria-hidden="true">↓</span></a>'
              : `<button class="feature-card__action" type="button" data-interact>
                   <span class="feature-card__verb">${action}</span><span aria-hidden="true">→</span>
                 </button>`}
          </div>
        </article>`;
    }).join('');
  }

  const recipesEl = document.getElementById('recipes-grid');
  if (recipesEl) {
    recipesEl.innerHTML = RECIPES.map(
      (r, idx) => `
      <article class="recipe-card reveal" style="--reveal-delay:${(idx % 3) * 65}ms">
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

  const tlEl = document.getElementById('timeline-list');
  if (tlEl) {
    tlEl.innerHTML = TIMELINE.map(
      (item, idx) => `
      <li class="tl-item reveal ${item.mood === 'low' ? 'is-low' : item.mood === 'future' ? 'is-future' : ''}" style="--reveal-delay:${Math.min(idx * 45, 220)}ms">
        <span class="tl-item__when mono">${item.when}</span>
        <h3>${item.title}</h3>
        <p>${item.desc}</p>
      </li>
    `
    ).join('');
  }

  const proseEl = document.getElementById('story-prose');
  const expandBtn = document.getElementById('story-expand-btn');
  if (proseEl && expandBtn) {
    const paragraphs = STORY_PARAGRAPHS_HTML.map(html => `<p>${html}</p>`);
    proseEl.innerHTML = paragraphs.slice(0, 4).join('') +
      `<div class="story-more" id="story-more" inert><div>${paragraphs.slice(4).join('')}</div></div>`;
    const more = proseEl.querySelector<HTMLElement>('.story-more')!;
    expandBtn.addEventListener('click', () => {
      const expanded = more.inert;
      more.inert = !expanded;
      expandBtn.setAttribute('aria-expanded', String(expanded));
      expandBtn.textContent = expanded ? '收起完整自传 ↑' : '点击展开完整自传 ↓';
      if (!expanded && proseEl.getBoundingClientRect().top < 0) {
        document.getElementById('story')?.scrollIntoView({ block: 'start' });
      }
    });
  }

  const galleryEl = document.getElementById('gallery-grid');
  if (galleryEl) {
    galleryEl.innerHTML = GALLERY.map(
      (g, idx) => `
      <button class="gallery-card reveal" type="button" data-gallery-index="${idx}" style="--reveal-delay:${(idx % 4) * 55}ms" aria-haspopup="dialog">
        <img src="${g.src}" alt="${g.alt}" loading="lazy" decoding="async" width="${g.width}" height="${g.height}">
        <span class="gallery-card__cap">${g.caption}</span>
      </button>
    `
    ).join('');
  }

  const teamEl = document.getElementById('team-grid');
  if (teamEl) {
    teamEl.innerHTML = STAFF.map(
      (m, idx) => `
      <article class="member-card reveal" style="--reveal-delay:${idx * 70}ms">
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

  const achEl = document.getElementById('achievements-grid');
  if (achEl) {
    achEl.innerHTML = ACHIEVEMENTS.map(
      (a, idx) => `
      <article class="ach-card reveal" style="--reveal-delay:${idx * 70}ms">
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
          const p = reducedMotion.matches ? 1 : Math.min(1, (now - start) / dur);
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
  const timeline = document.getElementById('timeline');
  if (!header || !timeline) return;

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

  const setOpen = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    setPanelOpen(panel, open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  panel.addEventListener('click', e => {
    if (e.target instanceof Element && e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && panel.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus({ preventScroll: true });
    }
  });
  window.matchMedia('(max-width: 1080px)').addEventListener('change', () => setOpen(false));
}

function initWorldHud(onDayChange?: () => void): void {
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
  const drawerTags = document.getElementById('drawer-tags')!;
  const drawerClose = document.getElementById('drawer-close');
  const drawerBody = drawer?.querySelector<HTMLElement>('.landmark-drawer__body');
  let drawerChange: Animation | undefined;

  const openDrawer = (lm: LandmarkData | null) => {
    if (!drawer) return;
    if (!lm) {
      setPanelOpen(drawer, false);
      document.body.classList.remove('has-landmark-drawer');
      return;
    }
    if (drawerBody && drawer.classList.contains('is-open') && drawerTitle.textContent !== lm.name) {
      drawerBody.scrollTop = 0;
      drawerChange?.cancel();
      if (!reducedMotion.matches) drawerChange = drawerBody.animate(
        [{ opacity: .32, translate: '12px 0' }, { opacity: 1, translate: '0 0' }],
        { duration: 260, easing: 'cubic-bezier(.2,.8,.25,1)' }
      );
    }
    drawerBadge.textContent = lm.badge;
    drawerImg.src = lm.image;
    drawerImg.alt = lm.name;
    drawerTitle.textContent = lm.name;
    drawerDesc.textContent = lm.description;
    drawerBuilders.textContent = lm.builders;
    drawerTags.innerHTML = lm.tags.map((t) => `<span class="tag-chip">${t}</span>`).join('');
    setPanelOpen(drawer, true);
    document.body.classList.add('has-landmark-drawer');
  };

  const syncPills = (activeId: string | null) => {
    bar?.querySelectorAll<HTMLButtonElement>('[data-lm-id]').forEach((btn) => {
      const id = btn.dataset.lmId || '';
      const active = id === (activeId ?? 'all');
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  const world = createVoxelWorld(worldContainer, {
    onHoverLandmark: (lm, clientX, clientY) => {
      if (!tooltip) return;
      if (!lm) {
        setPanelOpen(tooltip, false);
        return;
      }
      const rect = surface.getBoundingClientRect();
      if (rect.bottom < 80) {
        setPanelOpen(tooltip, false);
        return;
      }
      const rx = Math.min(rect.width - 252, Math.max(12, clientX - rect.left + 14));
      const ry = Math.min(rect.height - 92, Math.max(70, clientY - rect.top + 14));
      if (tooltip.dataset.landmark !== lm.id) {
        tooltip.dataset.landmark = lm.id;
        tooltip.innerHTML = `<strong>${lm.name}</strong><span>${lm.summary}</span>`;
      }
      tooltip.style.left = `${rx}px`;
      tooltip.style.top = `${ry}px`;
      setPanelOpen(tooltip, true);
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
    syncPills(null);
  }

  drawerClose?.addEventListener('click', () => world.focusLandmark(null));
  document.getElementById('zoom-in-btn')?.addEventListener('click', () => world.zoomBy(-8));
  document.getElementById('zoom-out-btn')?.addEventListener('click', () => world.zoomBy(8));

  window.addEventListener(
    'scroll',
    () => {
      if (tooltip && !tooltip.hidden) setPanelOpen(tooltip, false);
    },
    { passive: true }
  );

  // 恢复动态时间驱动主题 + 红石时间机器
  const dayCycle = initDayCycle(world);
  if (onDayChange) dayCycle.onChange(onDayChange);
  initTimeMachine(dayCycle);
  initMcChat(dayCycle);
}

function bootstrap(): void {
  renderSections();
  initPressFeedback();
  initTyping();
  initScrollReveal();
  initSkinCubes();
  initGalleryLightbox();
  initAltitudeRuler();
  initCountUp();
  initHeaderScrollTheme();
  initMobileMenu();
  const machines = initStrataMachines();
  // 完整资源包可能有几千张图片，只打包浅层据点实际使用的文件。
  const pack = import.meta.glob<string>([
    './assets/minecraft/textures/block/{grass_block_side,dirt,coarse_dirt,gravel,stone,andesite,cobblestone,stone_bricks,cracked_stone_bricks,smooth_stone,deepslate}.png',
    './assets/minecraft/textures/block/{coal_ore,iron_ore,copper_ore,redstone_ore,oak_planks,oak_log,bookshelf,copper_block,emerald_block,beacon}.png',
    './assets/minecraft/textures/block/{redstone_lamp,redstone_lamp_on,copper_bulb_lit,crafter_north,repeater_on,enchanting_table_side,campfire_fire,chest_front}.png',
    './assets/minecraft/textures/item/{lantern,brewing_stand,diamond,bread,potion}.png',
  ], { eager: true, query: '?url', import: 'default' });
  if (Object.keys(pack).length) void machines?.applyPack(pack);
  initWorldHud(machines?.invalidate);
  void initServerPulse();

  document.getElementById('hero-copy-ip')?.addEventListener('click', () => void copyServerIp());
  document.getElementById('spawn-float-badge')?.addEventListener('click', () => void copyServerIp());

  document.getElementById('beacon-return-btn')?.addEventListener('click', () => {
    window.scrollTo({ top: 0 });
    showAdvancement('乘信标光柱返回地表！', '已回到 Y=64 主城出生点', '✨');
  });
}

bootstrap();
