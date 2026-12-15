export interface StratumStop {
  id: string;
  yLabel: string;
  name: string;
}

export const STRATA: StratumStop[] = [
  { id: 'surface', yLabel: 'Y=64', name: '地表主城' },
  { id: 'features', yLabel: 'Y=48', name: '浅层据点' },
  { id: 'recipes', yLabel: 'Y=16', name: '红石配方' },
  { id: 'timeline', yLabel: 'Y=-16', name: '深板岩志' },
  { id: 'story', yLabel: 'Y=-32', name: '四年自传' },
  { id: 'gallery', yLabel: 'Y=-48', name: '幽匿展厅' },
  { id: 'team', yLabel: 'Y=-56', name: '管理团队' },
  { id: 'bedrock', yLabel: 'Y=-64', name: '基岩信标' },
];

/**
 * 右侧吸顶海拔标尺（Y=64 → Y=-64）：
 * 用 2px 发光脉冲光轨传递信标意象，不遮挡正文阅读。
 */
export function initAltitudeRuler(): void {
  const ruler = document.getElementById('altitude-ruler');
  const progressBar = document.getElementById('altitude-beam-pulse');
  const readOut = document.getElementById('altitude-current-y');
  if (!ruler || !progressBar || !readOut) return;

  const buttons = Array.from(ruler.querySelectorAll<HTMLButtonElement>('[data-stratum-target]'));
  const sections = STRATA.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
  const nav = document.querySelector<HTMLElement>('.hud-nav');
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.hud-nav a, .hud-mobile-panel li a'));
  const footer = document.getElementById('about');
  let activeId = '';
  let activeLink: HTMLAnchorElement | undefined;
  let hovered: HTMLAnchorElement | null = null;
  const placeUnderline = () => {
    if (!nav || !nav.offsetWidth) return;
    const link = hovered ?? nav.querySelector<HTMLAnchorElement>('a:focus-visible') ?? activeLink;
    nav.style.setProperty('--nav-visible', link ? '1' : '0');
    if (link) nav.style.setProperty('--nav-x', `${link.offsetLeft + link.offsetWidth / 2}px`);
  };
  nav?.querySelectorAll('a').forEach(link => {
    link.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      hovered = link;
      placeUnderline();
    });
  });
  nav?.addEventListener('pointerleave', () => { hovered = null; placeUnderline(); });
  nav?.addEventListener('focusin', () => { hovered = null; placeUnderline(); });
  nav?.addEventListener('focusout', () => requestAnimationFrame(placeUnderline));

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.stratumTarget;
      if (!targetId) return;
      const target = document.getElementById(targetId);
      target?.scrollIntoView({ block: 'start' });
    });
  });

  const update = (resize = false) => {
    const scrollTop = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));

    // Y 从 +64 线性平滑下潜到 -64
    const yVal = Math.round(64 - ratio * 128);
    if (readOut.textContent !== `Y=${yVal}`) readOut.textContent = `Y=${yVal}`;
    progressBar.style.transform = `scaleY(${ratio})`;

    // 判断当前激活的地层节点
    let next = STRATA[0].id;
    const probeY = scrollTop + window.innerHeight * 0.35;
    for (const sec of sections) {
      if (sec.offsetTop <= probeY) {
        next = sec.id;
      }
    }

    if (next !== activeId || resize) {
      activeId = next;
      activeLink = links.find(link => link.hash === '#' + next && nav?.contains(link));
      for (const link of links) {
        if (link.hash === '#' + next) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
      placeUnderline();
      for (const btn of buttons) {
        const active = btn.dataset.stratumTarget === next;
        btn.classList.toggle('is-active', active);
        if (active) {
          btn.setAttribute('aria-current', 'location');
          ruler.style.setProperty('--stop-y', `${btn.offsetTop + btn.offsetHeight / 2}px`);
        } else btn.removeAttribute('aria-current');
      }
    }

    // 滚到最底部页脚时自动淡出海拔标尺，避免遮挡右侧页脚按钮
    if (footer) {
      const fRect = footer.getBoundingClientRect();
      ruler.classList.toggle('is-hidden-footer', fRect.top < window.innerHeight * 0.72);
    }
  };

  window.addEventListener('scroll', () => update(), { passive: true });
  window.addEventListener('resize', () => update(true), { passive: true });
  // 自传展开或折叠时，正文高度会在没有滚动事件的情况下变化。
  new ResizeObserver(() => update()).observe(document.body);
  update(true);
}
