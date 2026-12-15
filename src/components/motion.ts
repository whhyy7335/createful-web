export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** 关闭时马上停止命中，退场结束后才移出布局。 */
export function setPanelOpen(panel: HTMLElement, open: boolean): void {
  if (open === panel.classList.contains('is-open')) return;
  if (open && panel.hidden) {
    panel.hidden = false;
    // 首次打开也要有过渡的起点。中途反向时交给 CSS 从当前帧继续。
    if (!reducedMotion.matches) void panel.offsetWidth;
  }
  panel.inert = !open;
  panel.classList.toggle('is-open', open);
  if (open) return;

  const hide = () => {
    if (!panel.classList.contains('is-open')) panel.hidden = true;
  };
  const exit = panel.getAnimations().find(a => 'transitionProperty' in a && a.transitionProperty === 'opacity');
  if (exit) void exit.finished.then(hide, hide);
  else hide();
}

export function removeAfterExit(el: HTMLElement, className: string): void {
  el.classList.add(className);
  const exit = el.getAnimations()[0];
  const remove = () => el.remove();
  if (exit) void exit.finished.then(remove, remove);
  else remove();
}

/** 轻触也会经过按下态。只延长视觉反馈，不延迟链接跳转或按钮事件。 */
export function initPressFeedback(): void {
  let pressed: HTMLElement | null = null;
  let start = 0;
  let timer = 0;
  const clear = () => {
    window.clearTimeout(timer);
    pressed?.classList.remove('is-pressed');
    pressed = null;
  };
  const press = (target: EventTarget | null) => {
    clear();
    if (reducedMotion.matches || !(target instanceof Element)) return;
    pressed = target.closest<HTMLElement>('button:enabled, a[href]');
    if (!pressed) return;
    pressed.classList.add('is-pressed');
    start = performance.now();
  };
  const release = () => {
    if (!pressed) return;
    window.clearTimeout(timer);
    const remaining = 74 - (performance.now() - start);
    if (remaining > 0) timer = window.setTimeout(clear, remaining);
    else clear();
  };
  document.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0) press(e.target);
  }, true);
  window.addEventListener('pointerup', release, true);
  window.addEventListener('pointercancel', clear, true);
  window.addEventListener('blur', clear);
  document.addEventListener('keydown', e => {
    if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) press(e.target);
  }, true);
  document.addEventListener('keyup', e => {
    if (e.key === 'Enter' || e.key === ' ') release();
  }, true);
}
