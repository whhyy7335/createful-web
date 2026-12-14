import { GALLERY } from '../data/content';

export function initGalleryLightbox(): void {
  const modal = document.getElementById('gallery-lightbox');
  const imgEl = document.getElementById('lb-img') as HTMLImageElement | null;
  const captionEl = document.getElementById('lb-caption');
  const counterEl = document.getElementById('lb-counter');
  const closeBtn = document.getElementById('lb-close');
  const prevBtn = document.getElementById('lb-prev');
  const nextBtn = document.getElementById('lb-next');
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-gallery-index]'));

  if (!modal || !imgEl || !captionEl || !counterEl || !triggers.length) return;

  let current = 0;

  const show = (index: number) => {
    current = (index + GALLERY.length) % GALLERY.length;
    const item = GALLERY[current];
    imgEl.src = item.src;
    imgEl.alt = item.alt;
    captionEl.textContent = item.caption;
    counterEl.textContent = `${current + 1} / ${GALLERY.length}`;
  };

  const open = (index: number) => {
    show(index);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn?.focus();
  };

  const close = () => {
    modal.hidden = true;
    document.body.style.overflow = '';
  };

  triggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      open(Number(btn.dataset.galleryIndex || 0));
    });
  });

  closeBtn?.addEventListener('click', close);
  prevBtn?.addEventListener('click', () => show(current - 1));
  nextBtn?.addEventListener('click', () => show(current + 1));

  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  window.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(current - 1);
    else if (e.key === 'ArrowRight') show(current + 1);
  });
}
