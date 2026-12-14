import './styles/tokens.css';
import './styles/main.css';
import './styles/strata.css';

import { LANDMARKS, LandmarkData } from './data/settlements';
import {
  ACHIEVEMENTS,
  CONSOLE_LOG_LINES,
  FEATURES,
  GALLERY,
  STAFF,
  STORY_PARAGRAPHS,
  TIMELINE,
} from './data/content';
import { createVoxelWorld, DayPhase } from './scene/world';
import { copyServerIp, initServerPulse } from './components/server-status';
import { initAltitudeRuler, STRATA } from './components/altitude-ruler';
import { initRecipesWorkbench } from './components/recipes';
import { initSkinCubes } from './components/skin-cube';
import { initGalleryLightbox } from './components/lightbox';
import { initMcChat } from './components/mc-chat';
import { showAdvancement } from './components/toast';

function renderStaticSections(): void {
  // 海拔标尺节点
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
      perf: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg>',
      community: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10 12 3l9 7v11h-6v-7H9v7H3z"/></svg>',
      staff: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    };
    featuresEl.innerHTML = FEATURES.map(
      (f) => `
      <article class="feature-card">
        <div class="feature-card__top">
          <span class="feature-card__icon" aria-hidden="true">${iconSvg[f.icon]}</span>
          <span class="feature-card__badge mono">${f.badge}</span>
        </div>
        <h3>${f.title}<small>${f.en}</small></h3>
        <p>${f.body}</p>
      </article>
    `
    ).join('');
  }

  // 03 时间线
  const tlEl = document.getElementById('timeline-list');
  if (tlEl) {
    tlEl.innerHTML = TIMELINE.map(
      (item) => `
      <li class="tl-item ${item.mood === 'low' ? 'is-low' : item.mood === 'future' ? 'is-future' : ''}">
        <span class="tl-item__when mono">${item.when}</span>
        <h3>${item.title}</h3>
        <p>${item.desc}</p>
      </li>
    `
    ).join('');
  }

  // 04 故事 & 后台日志
  const proseEl = document.getElementById('story-prose');
  const consoleEl = document.getElementById('story-console');
  const expandBtn = document.getElementById('story-expand-btn');
  let expanded = false;

  const renderProse = () => {
    if (!proseEl) return;
    const list = expanded ? STORY_PARAGRAPHS : STORY_PARAGRAPHS.slice(0, 3);
    proseEl.innerHTML = list.map((p) => `<p>${p}</p>`).join('');
    if (expandBtn) {
      expandBtn.textContent = expanded ? '收起完整自传 ↑' : '展开完整自传 ↓';
    }
  };
  renderProse();

  expandBtn?.addEventListener('click', () => {
    expanded = !expanded;
    renderProse();
  });

  if (consoleEl) {
    consoleEl.innerHTML = CONSOLE_LOG_LINES.map(
      (line) => `<div class="console-line--${line.level}">[${line.time}] ${line.msg}</div>`
    ).join('');
  }

  document.querySelectorAll<HTMLButtonElement>('[data-story-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.storyMode;
      document.querySelectorAll('[data-story-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
      if (proseEl && consoleEl && expandBtn) {
        const isConsole = mode === 'console';
        proseEl.hidden = isConsole;
        expandBtn.hidden = isConsole;
        consoleEl.hidden = !isConsole;
      }
    });
  });

  // 05 玩家作品画廊
  const galleryEl = document.getElementById('gallery-grid');
  if (galleryEl) {
    galleryEl.innerHTML = GALLERY.map(
      (g, idx) => `
      <button class="gallery-card" type="button" data-gallery-index="${idx}">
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
      (m) => `
      <article class="member-card">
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
          <p>${m.desc}</p>
          <div class="member-motto">座右铭：${m.motto}</div>
        </div>
      </article>
    `
    ).join('');
  }

  // 07 成就统计
  const achEl = document.getElementById('achievements-grid');
  if (achEl) {
    achEl.innerHTML = ACHIEVEMENTS.map(
      (a) => `
      <article class="ach-card">
        <div class="ach-card__num mono" data-count-target="${a.target}" data-count-suffix="${a.suffix}">0${a.suffix}</div>
        <div class="ach-card__label">${a.label} · <small style="color:var(--brand-amber)">[${a.advancement}]</small></div>
        <p>${a.desc}</p>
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
        const dur = 950;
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

function initWorldHud(): void {
  const worldContainer = document.getElementById('voxel-world');
  const spawnBadge = document.getElementById('spawn-float-badge');
  const tooltip = document.getElementById('world-tooltip');
  const drawer = document.getElementById('landmark-drawer');
  const bar = document.getElementById('landmark-bar');

  if (!worldContainer) return;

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
      drawer.hidden = true;
      document.body.classList.remove('has-landmark-drawer');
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
    document.body.classList.add('has-landmark-drawer');
  };

  const syncPills = (activeId: string | null) => {
    bar?.querySelectorAll<HTMLButtonElement>('[data-lm-id]').forEach((btn) => {
      const id = btn.dataset.lmId || '';
      btn.classList.toggle('is-active', id === (activeId ?? 'all'));
    });
  };

  const syncPhaseButtons = (phase: DayPhase) => {
    document.querySelectorAll<HTMLButtonElement>('[data-phase]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.phase === phase);
    });
  };

  const world = createVoxelWorld(worldContainer, {
    onHoverLandmark: (lm, x, y) => {
      if (!tooltip) return;
      if (!lm) {
        tooltip.hidden = true;
        return;
      }
      tooltip.innerHTML = `<strong>${lm.name}</strong><span>${lm.summary}</span>`;
      tooltip.style.left = `${Math.min(window.innerWidth - 256, x + 14)}px`;
      tooltip.style.top = `${Math.min(window.innerHeight - 90, y + 14)}px`;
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

  // 底部聚落传送栏按钮
  if (bar) {
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'lm-pill is-active';
    allBtn.dataset.lmId = 'all';
    allBtn.textContent = '全景世界';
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
      const phase = btn.dataset.phase as DayPhase;
      world.setDayPhase(phase);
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
  renderStaticSections();
  initRecipesWorkbench();
  initSkinCubes();
  initGalleryLightbox();
  initAltitudeRuler();
  initCountUp();
  initMobileMenu();
  initWorldHud();
  void initServerPulse();

  document.getElementById('hero-copy-ip')?.addEventListener('click', () => void copyServerIp());
  document.getElementById('spawn-float-badge')?.addEventListener('click', () => void copyServerIp());
  document.getElementById('bedrock-copy-ip')?.addEventListener('click', () => void copyServerIp());

  document.getElementById('beacon-return-btn')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showAdvancement('乘信标光柱返回地表！', '已回到 Y=64 主城出生点', '✨');
  });
}

bootstrap();
