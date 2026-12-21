import { DayController } from './day-cycle';
import { reducedMotion, setPanelOpen } from './motion';

function fmtHour(hour: number): string {
  const totalMin = Math.round(((hour % 24) + 24) % 24 * 60) % 1440;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
}

/**
 * 红石时间机器（REDSTONE DAY CONTROL）：
 * 默认跟随访客真实本地时间，点开后可 00:00-24:00 连续拖动看太阳/月亮升落与整站昼夜色彩变换。
 */
export function initTimeMachine(dayCycle: DayController): void {
  const toggle = document.getElementById('tm-toggle');
  const toggleLabel = document.getElementById('tm-toggle-time');
  const panel = document.getElementById('tm-panel');
  const slider = document.getElementById('tm-slider') as HTMLInputElement | null;
  const timeOut = document.getElementById('tm-time');
  const phaseLabel = document.getElementById('tm-phase-label');
  const resetBtn = document.getElementById('tm-now');
  const closeBtn = document.getElementById('tm-close');

  if (!toggle || !panel || !slider || !timeOut || !resetBtn) return;

  let isOpen = false;
  const presets = Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-tm-jump]'));
  let travel = 0;
  const moveThumb = (mins: number) => {
    cancelAnimationFrame(travel);
    const from = slider.valueAsNumber;
    if (!isOpen || reducedMotion.matches || Math.abs(mins - from) < 2) {
      slider.valueAsNumber = mins;
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 320));
      slider.valueAsNumber = Math.round(from + (mins - from) * (1 - (1 - t) ** 3));
      if (t < 1) travel = requestAnimationFrame(step);
    };
    travel = requestAnimationFrame(step);
  };

  const syncUi = (hour: number, manual: boolean) => {
    const mins = Math.round(((hour % 24) + 24) % 24 * 60) % 1440;
    moveThumb(mins);
    const text = fmtHour(hour);
    slider.setAttribute('aria-valuetext', text);
    for (const btn of presets) {
      btn.setAttribute('aria-pressed', String(manual && Number(btn.dataset.tmJump) * 60 === mins));
    }
    timeOut.textContent = text;
    if (toggleLabel) toggleLabel.textContent = text;
    if (phaseLabel) phaseLabel.textContent = dayCycle.getPhaseLabel(hour);
    resetBtn.hidden = !manual;
  };

  dayCycle.onChange(syncUi);

  const setOpen = (next: boolean, restoreFocus = true) => {
    isOpen = next;
    setPanelOpen(panel, next);
    toggle.setAttribute('aria-expanded', String(next));
    toggle.classList.toggle('is-active', next);
    if (next) {
      syncUi(dayCycle.getHour(), dayCycle.isManual());
    } else {
      cancelAnimationFrame(travel);
      if (restoreFocus) toggle.focus({ preventScroll: true });
    }
  };

  toggle.addEventListener('click', () => setOpen(!isOpen));
  document.addEventListener('click', e => {
    if (isOpen && e.target instanceof Element && e.target.closest('.cluster-dock, .cluster-map, .island-pin, .surface-canvas')) {
      setOpen(false, false);
    }
  }, true);
  closeBtn?.addEventListener('click', () => setOpen(false));

  slider.addEventListener('pointerdown', () => cancelAnimationFrame(travel));
  slider.addEventListener('input', () => {
    const hour = Number(slider.value) / 60;
    dayCycle.setManualHour(hour, true);
  });

  slider.addEventListener('change', () => {
    const hour = Number(slider.value) / 60;
    dayCycle.setManualHour(hour, false);
  });

  resetBtn.addEventListener('click', () => {
    dayCycle.followClock();
  });

  presets.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetHour = Number(btn.dataset.tmJump);
      if (!Number.isNaN(targetHour)) {
        dayCycle.setManualHour(targetHour, false);
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen && !document.querySelector('.settings-panel.is-open, .lightbox.is-open, .mc-chat.is-open')) {
      setOpen(false);
    }
  });
}
