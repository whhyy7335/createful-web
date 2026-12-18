import { ISLANDS, islandIds, type Destination, type IslandId } from '../data/islands';
import { RECIPES } from '../data/content';
import type { WorldController } from '../scene/world';
import { copyServerIp, initServerPulse, statusText } from './server-status';
import { setPanelOpen } from './motion';

type Label = { el: HTMLButtonElement; x: number; y: number; visible: boolean; width: number; height: number };
type Rect = { left: number; right: number; top: number; bottom: number };

export function clusterHud(surface: HTMLElement) {
  const toggle = document.getElementById('cluster-toggle')!;
  const map = toggle.parentElement!;
  const wings = map.querySelectorAll<HTMLElement>('.cluster-wing');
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
      toggle.focus({ preventScroll: true });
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
    if (id !== 'overview') setExpanded(id !== 'hub');
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === id));
    for (const key of islandIds) {
      const current = id === key;
      const el = labels[key].el;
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
        ? '<span class="pulse-dot" data-pulse-dot></span><b>主城大厅</b><span class="pin-address">mc.createful.cn</span><span class="pin-total" data-pulse-text>探测中…</span>'
        : `<i class="island-gem"></i><b>${info.name}</b><span class="pin-count"></span><span class="pin-action">查看玩法 ↗</span><span class="pin-hint">${info.hint}</span>`;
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
  function layout(w: number, h: number) {
    occupied.length = 0;
    const overview = destination === 'overview';
    const mobile = window.innerWidth <= 640;
    if (!mobile && destination === 'hub') occupied.push({ left: 0, right: 424, top: 0, bottom: 340 });
    const order =
      destination === 'overview' ? islandIds : [destination, ...islandIds.filter((id) => id !== destination)];
    for (const id of order) {
      const { el, x, y, width, height, visible } = labels[id];
      const current = id === destination;
      const gutter = w > 760 ? 94 : 14;
      const top = mobile ? 110 : 82;
      const bottom = h - (w <= 760 ? 149 : w <= 1120 && expanded ? 123 : 80);
      const left = Math.round(Math.max(10, Math.min(x - width / 2, w - width - gutter)));
      let t = Math.round(y - height - 6);
      if (current || overview) t = Math.max(top, Math.min(t, bottom - height));
      const rect = { left, top: t, right: left + width, bottom: t + height };
      const allowed =
        visible &&
        !(mobile && id === 'hub' && current) &&
        (current || overview || !mobile) &&
        (current || overview || Math.abs(x - left - width / 2) < 12) &&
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
      if (current && id === 'hub') mobileStatus.classList.toggle('is-fallback', !show && visible);
      if (show) {
        occupied.push(rect);
        const position = 'translate3d(' + left + 'px,' + t + 'px,0)';
        if (el.style.transform !== position) el.style.transform = position;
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
      label.x = x;
      label.y = y;
      label.visible = visible;
    },
    layout,
    onDestination: updateView,
    bind(controller: WorldController) {
      world = controller;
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
              '.mc-chat.is-open,.tm-panel.is-open,.lightbox.is-open,.hud-mobile-panel.is-open'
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
          toggle.focus({ preventScroll: true });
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
