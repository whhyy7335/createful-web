const containerId = 'mc-toast-stack';

function ensureStack(): HTMLElement {
  let el = document.getElementById(containerId);
  if (!el) {
    el = document.createElement('div');
    el.id = containerId;
    el.className = 'toast-stack';
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  return el;
}

/**
 * 弹出 Minecraft 风格「进度达成」通知条
 */
export function showAdvancement(title: string, subtitle: string, icon = '⛏️', group?: string): void {
  const stack = ensureStack();
  const toast = document.createElement('div');
  toast.className = 'mc-toast';
  if (group) {
    toast.dataset.group = group;
    const previous = Array.from(stack.children).filter(el => (el as HTMLElement).dataset.group === group);
    const same = previous.find(el => el.querySelector('.mc-toast__title')?.textContent === title);
    if (same) same.remove();
    else if (previous.length >= 2) previous[0].remove();
  }
  toast.innerHTML = `
    <span class="mc-toast__icon" aria-hidden="true">${icon}</span>
    <div class="mc-toast__text">
      <strong class="mc-toast__title">${escapeHtml(title)}</strong>
      <span class="mc-toast__sub">${escapeHtml(subtitle)}</span>
    </div>
  `;
  stack.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('is-in'));

  window.setTimeout(() => {
    toast.classList.remove('is-in');
    toast.classList.add('is-out');
    window.setTimeout(() => toast.remove(), 320);
  }, 3600);
}

function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[ch] || ch;
  });
}
