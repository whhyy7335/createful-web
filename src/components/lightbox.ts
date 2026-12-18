import { GALLERY, RECIPES } from '../data/content';
import { reducedMotion, setPanelOpen } from './motion';

export function initGalleryLightbox(): void {
  const modal = document.getElementById('gallery-lightbox');
  const imgEl = document.getElementById('lb-img') as HTMLImageElement | null;
  const captionEl = document.getElementById('lb-caption');
  const counterEl = document.getElementById('lb-counter');
  const closeBtn = document.getElementById('lb-close');
  const prevBtn = document.getElementById('lb-prev');
  const nextBtn = document.getElementById('lb-next');
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-gallery-index], [data-recipe-index]'));

  if (!modal || !imgEl || !captionEl || !counterEl || !triggers.length) return;

  const recipePhotos = RECIPES.map(({ image, name }) => ({ src: image, alt: name + '服务器截图', caption: name + ' · 玩法截图' }));
  let items: {src: string; alt: string; caption: string}[] = GALLERY;
  let current = 0;
  let trigger: HTMLButtonElement | null = null;
  let request = 0;
  let change: Animation | undefined;

  const show = async (index: number, direction = 0) => {
    const id = ++request;
    current = (index + items.length) % items.length;
    const item = items[current];
    if (direction) {
      // 快速翻页时保留旧画面，最后选中的图片解码后才替换。
      const image = new Image();
      image.src = item.src;
      await image.decode().catch(() => undefined);
      if (id !== request) return;
    }
    change?.cancel();
    imgEl.src = item.src;
    imgEl.alt = item.alt;
    captionEl.textContent = item.caption;
    counterEl.textContent = `${current + 1} / ${items.length}`;
    if (direction && !reducedMotion.matches) {
      change = imgEl.animate([
        { translate: `${direction * 28}px 0`, opacity: .35, scale: .987 },
        { translate: '0 0', opacity: 1, scale: 1 },
      ], { duration: 310, easing: 'cubic-bezier(.18,.85,.28,1.08)' });
    }
  };

  const open = (btn: HTMLButtonElement) => {
    trigger = btn;
    const recipe = btn.dataset.recipeIndex;
    items = recipe === undefined ? GALLERY : recipePhotos;
    modal.setAttribute('aria-label', recipe === undefined ? '作品大图查看' : '服务器配方截图');
    void show(Number(recipe ?? btn.dataset.galleryIndex ?? 0));
    setPanelOpen(modal, true);
    document.body.style.overflow = 'hidden';
    closeBtn?.focus({ preventScroll: true });
  };

  const close = () => {
    ++request;
    setPanelOpen(modal, false);
    document.body.style.overflow = '';
    trigger?.focus({ preventScroll: true });
  };

  triggers.forEach((btn) => {
    btn.addEventListener('click', () => open(btn));
  });

  closeBtn?.addEventListener('click', close);
  prevBtn?.addEventListener('click', () => void show(current - 1, -1));
  nextBtn?.addEventListener('click', () => void show(current + 1, 1));

  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  window.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') void show(current - 1, -1);
    else if (e.key === 'ArrowRight') void show(current + 1, 1);
    else if (e.key === 'Tab' && e.shiftKey && document.activeElement === closeBtn) nextBtn?.focus();
    else if (e.key === 'Tab' && !e.shiftKey && document.activeElement === nextBtn) closeBtn?.focus();
    else return;
    e.preventDefault();
  });
}
