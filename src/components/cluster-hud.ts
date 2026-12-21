import { ISLANDS, islandIds, type Destination, type IslandId } from '../data/islands';
import { RECIPES } from '../data/content';
import type { WorldController } from '../scene/world';
import { copyServerIp, initServerPulse, statusText } from './server-status';
import { reducedMotion, setPanelOpen } from './motion';

type Label = {
  el: HTMLButtonElement;
  x: number;
  y: number;
  visible: boolean;
  width: number;
  height: number;
  left?: number;
  top?: number;
};
type Rect = { left: number; right: number; top: number; bottom: number };

// 保留半像素居中位置，滤掉环绕相机投影产生的浮点误差。
const subpixel = (value: number) => Math.round(value * 64) / 64;

export function clusterHud(surface: HTMLElement) {
  const toggle = document.getElementById('cluster-toggle')!;
  const map = toggle.parentElement!;
  const wings = map.querySelectorAll<HTMLElement>('.cluster-wing');
  const dock = document.getElementById('cluster-dock')!;
  const stops = new Map<Destination, HTMLButtonElement>();
  const small = window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px)');
  const panel = document.getElementById('island-pins')!;
  const drawer = document.getElementById('landmark-drawer')!;
  const close = document.getElementById('drawer-close')!;
  const recipes = document.getElementById('server-recipes')!;
  const landmarkBody = document.getElementById('landmark-body')!;
  const hero = surface.querySelector<HTMLElement>('.hero-floating')!;
  const mobileStatus = hero.querySelector<HTMLElement>('.hero-pulse-pill')!;
  const labels = {} as Record<IslandId, Label>;
  const buttons = new Map<IslandId, HTMLButtonElement>();
  let destination: Destination = 'overview';
  let expanded = false;
  let world: WorldController;
  let titleBox: Rect | null = null;
  let dockTop = 0;

  function returnTarget() {
    return small.matches ? stops.get(destination)! : toggle;
  }

  function centerStop(smooth: boolean) {
    if (!small.matches || !dock.clientWidth) return;
    const active = stops.get(destination)!;
    // 只滚动导航条，防止 scrollIntoView 顺带把页面拉回首屏。
    dock.scrollTo({
      left: active.offsetLeft + (active.offsetWidth - dock.clientWidth) / 2,
      behavior: smooth && !reducedMotion.matches ? 'smooth' : 'auto',
    });
  }

  function updateEdges() {
    dock.classList.toggle('has-left', dock.scrollLeft > 1);
    dock.classList.toggle('has-right', dock.scrollLeft + dock.clientWidth < dock.scrollWidth - 1);
  }

  function measure() {
    titleBox = {
      left: hero.offsetLeft,
      right: hero.offsetLeft + hero.offsetWidth,
      top: hero.offsetTop,
      bottom: hero.offsetTop + hero.offsetHeight,
    };
    dockTop = dock.parentElement!.offsetTop;
    updateEdges();
  }

  function openRecipes(id: IslandId) {
    const island = ISLANDS[id];
    if (!island.recipes.length) return;
    document.getElementById('drawer-badge')!.textContent = island.name;
    close.textContent = '返回浮岛 ✕';
    drawer.setAttribute('aria-label', island.name + '玩法详情');
    landmarkBody.hidden = true;
    recipes.hidden = false;
    recipes.replaceChildren();
    for (const recipeId of island.recipes) {
      const game = RECIPES.find((item) => item.id === recipeId);
      if (!game) continue;
      const article = document.createElement('article');
      article.innerHTML = `<img class="landmark-drawer__img" src="${game.image}" alt="${game.name}玩法截图">
        <h3>${game.name}</h3><p>${game.desc}</p>
        <div class="landmark-drawer__meta">${game.feature}</div>
        <div class="landmark-drawer__tags"><span class="tag-chip">${game.version}</span>
        <span class="tag-chip">权限 · ${game.permission}</span></div>`;
      recipes.appendChild(article);
    }
    document.body.classList.add('has-landmark-drawer');
    setPanelOpen(drawer, true);
    recipes.scrollTop = 0;
    close.focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (recipes.hidden) {
      world.focusLandmark(null);
      returnTarget().focus({ preventScroll: true });
    } else {
      setPanelOpen(drawer, false);
      document.body.classList.remove('has-landmark-drawer');
      if (destination !== 'overview') labels[destination].el.focus({ preventScroll: true });
    }
  }

  function setExpanded(open: boolean) {
    expanded = open;
    map.classList.toggle('is-expanded', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('span')!.textContent = open ? '返回主岛' : '群岛星图';
    wings.forEach((el) => (el.inert = !open));
  }

  function updateView(id: Destination) {
    destination = id;
    surface.dataset.view = id;
    hero.inert = id !== 'hub';
    const photos = surface.querySelector('.photo-world') !== null;
    if (photos) mobileStatus.classList.add('is-fallback');
    if (id !== 'overview') setExpanded(id !== 'hub');
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === id));
    for (const [key, button] of stops) button.setAttribute('aria-pressed', String(key === id));
    centerStop(true);
    for (const key of islandIds) {
      const current = id === key;
      const el = labels[key].el;
      // 实景模式没有相机投影，直接排列总览入口或当前岛的玩法按钮。
      if (photos) {
        const show = id === 'overview' || (current && id !== 'hub');
        el.inert = !show;
        el.classList.toggle('is-visible', show);
      }
      el.classList.toggle('is-current', current);
      el.setAttribute(
        'aria-label',
        current
          ? key === 'hub'
            ? '复制服务器地址'
            : ISLANDS[key].name + ' · 查看玩法'
          : '前往' + ISLANDS[key].name
      );
    }
  }

  const resize = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      const el = target as HTMLButtonElement;
      const item = labels[el.dataset.island! as IslandId];
      if (contentRect.width > 0) {
        item.width = el.offsetWidth;
        item.height = el.offsetHeight;
      }
    }
  });
  function routeEvents(el: HTMLButtonElement, id: IslandId) {
    for (const name of ['pointerenter', 'focus']) el.addEventListener(name, () => world.highlightRoute(id));
    for (const name of ['pointerleave', 'blur']) el.addEventListener(name, () => world.highlightRoute(null));
  }
  for (const id of islandIds) {
    const info = ISLANDS[id];
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'island-pin';
    pin.dataset.island = id;
    pin.style.setProperty('--island', info.color);
    pin.innerHTML =
      id === 'hub'
        ? '<span class="pulse-dot" data-pulse-dot></span><i class="island-gem"></i><b>主城大厅</b><span class="pin-address">mc.createful.cn</span><span class="pin-total" data-pulse-text>探测中…</span>'
        : `<i class="island-gem"></i><b>${info.name}</b><span class="pin-count"></span><span class="pin-action">查看玩法 ↗</span><span class="pin-hint">${info.hint}</span>`;
    const short = document.createElement('b');
    short.className = 'pin-short';
    short.textContent = info.short;
    pin.appendChild(short);
    labels[id] = { el: pin, x: 0, y: 0, visible: false, width: 120, height: 36 };
    pin.inert = true;
    panel.appendChild(pin);
    resize.observe(pin);
    pin.addEventListener('click', () => {
      if (destination !== id) world.focusIsland(id);
      else if (id === 'hub') void copyServerIp();
      else openRecipes(id);
    });
    routeEvents(pin, id);
  }
  for (const id of ['overview', ...islandIds] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.destination = id;
    button.style.setProperty('--island', id === 'overview' ? '#ffd583' : ISLANDS[id].color);
    button.innerHTML = '<i class="island-gem"></i>' + (id === 'overview' ? '总览' : ISLANDS[id].short);
    button.addEventListener('click', () => world.focusIsland(id));
    if (id !== 'overview') routeEvents(button, id);
    stops.set(id, button);
    dock.appendChild(button);
  }
  for (const id of ['survival2', 'oneblock', 'minigames', 'villager'] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.destination = id;
    button.style.setProperty('--island', ISLANDS[id].color);
    button.innerHTML = '<i class="island-gem"></i>' + ISLANDS[id].name;
    button.addEventListener('click', () => world.focusIsland(id));
    routeEvents(button, id);
    buttons.set(id, button);
    wings[buttons.size <= 2 ? 0 : 1].appendChild(button);
  }

  // 先落位当前岛，再过滤标尺、标题、控制条和已有标签占用的区域。
  const occupied: Rect[] = [];
  function layout(w: number, h: number, distant = false) {
    occupied.length = 0;
    const overview = destination === 'overview';
    const mobile = small.matches;
    if (destination === 'hub' && titleBox) occupied.push(titleBox);
    const order =
      destination === 'overview' ? islandIds : [destination, ...islandIds.filter((id) => id !== destination)];
    for (const id of order) {
      const label = labels[id];
      const { el, x, y, width, height, visible } = label;
      const current = id === destination;
      const gutter = mobile ? 10 : 94;
      const top = mobile ? 109 : 82;
      const bottom = mobile ? (dockTop || h - 66) - 60 : h - (w <= 1120 && expanded ? 123 : 80);
      const left = Math.max(10, Math.min(x - width / 2, w - width - gutter));
      let t = y - height - 6;
      if (current || overview || distant) t = Math.max(top, Math.min(t, bottom - height));
      const rect = { left, top: t, right: left + width, bottom: t + height };
      const allowed =
        visible &&
        (current || overview || distant || mobile || Math.abs(x - left - width / 2) < 12) &&
        y >= (current ? -h : 0) &&
        y < h &&
        t >= top &&
        rect.bottom <= bottom &&
        x >= 0 &&
        x <= w;
      const show =
        allowed &&
        !occupied.some(
          (r) =>
            rect.left < r.right + 8 &&
            rect.right > r.left - 8 &&
            rect.top < r.bottom + 8 &&
            rect.bottom > r.top - 8
        );
      if (current && id === 'hub') mobileStatus.classList.toggle('is-fallback', !show);
      if (show) {
        occupied.push(rect);
        if (label.left !== left || label.top !== t) {
          label.left = left;
          label.top = t;
          el.style.transform = `translate3d(${left}px, ${t}px, 0)`;
        }
      }
      if (el.inert === show) {
        el.inert = !show;
        el.classList.toggle('is-visible', show);
      }
    }
  }

  return {
    onProject(id: IslandId, x: number, y: number, visible: boolean) {
      const label = labels[id];
      label.x = subpixel(x);
      label.y = subpixel(y);
      label.visible = visible;
    },
    layout,
    onDestination: updateView,
    bind(controller: WorldController) {
      world = controller;
      dock.addEventListener('scroll', updateEdges, { passive: true });
      const sizes = new ResizeObserver(() => {
        measure();
        centerStop(false);
      });
      sizes.observe(surface);
      sizes.observe(hero);
      sizes.observe(dock);
      measure();
      toggle.addEventListener('click', () => {
        const open = !expanded;
        setExpanded(open);
        world.focusIsland(open ? 'overview' : 'hub');
      });
      close.addEventListener('click', closeDrawer);
      document.addEventListener(
        'keydown',
        (event) => {
          if (
            event.key !== 'Escape' ||
            event.repeat ||
            event.defaultPrevented ||
            document.querySelector(
              '.mc-chat.is-open,.tm-panel.is-open,.settings-panel.is-open,.lightbox.is-open,.hud-mobile-panel.is-open'
            )
          )
            return;
          if (drawer.classList.contains('is-open')) {
            closeDrawer();
            return;
          }
          if (surface.getBoundingClientRect().bottom < 100 || destination === 'hub') return;
          if (destination === 'overview') world.focusIsland('hub');
          else {
            setExpanded(true);
            world.focusIsland('overview');
          }
          returnTarget().focus({ preventScroll: true });
        },
        true
      );
      window.addEventListener(
        'scroll',
        () => {
          if (drawer.classList.contains('is-open') && surface.getBoundingClientRect().bottom < 100)
            closeDrawer();
        },
        { passive: true }
      );
      initServerPulse((data) => {
        for (const [id] of buttons) {
          const sub = data.servers[id];
          labels[id].el.querySelector('.pin-count')!.textContent = statusText(sub.state, sub.online, sub.max);
        }
      });
    },
  };
}
