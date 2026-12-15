import { SERVER_INFO } from '../data/content';
import { reducedMotion } from './motion';

export function initTyping(): void {
  const el = document.getElementById('hero-type');
  if (!el) return;

  const phrases = SERVER_INFO.typingPhrases;
  let timer = 0;

  let pi = 0;
  let ci = 0;
  let deleting = false;

  const step = () => {
    const word = phrases[pi];
    if (!deleting) {
      ci++;
      if (ci >= word.length) {
        el.textContent = word;
        deleting = true;
        timer = window.setTimeout(step, 1700);
        return;
      }
    } else {
      ci--;
      if (ci <= 0) {
        deleting = false;
        pi = (pi + 1) % phrases.length;
      }
    }
    el.textContent = word.slice(0, ci);
    timer = window.setTimeout(step, deleting ? 42 : 115);
  };

  const sync = () => {
    window.clearTimeout(timer);
    if (reducedMotion.matches) el.textContent = phrases[pi];
    else step();
  };
  reducedMotion.addEventListener('change', sync);
  sync();
}
