import { DayController } from './day-cycle';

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

  const syncUi = (hour: number, manual: boolean) => {
    const mins = Math.round(((hour % 24) + 24) % 24 * 60) % 1440;
    if (document.activeElement !== slider) {
      slider.value = String(mins);
    }
    const text = fmtHour(hour);
    timeOut.textContent = text;
    if (toggleLabel) toggleLabel.textContent = text;
    if (phaseLabel) phaseLabel.textContent = dayCycle.getPhaseLabel(hour);
    resetBtn.hidden = !manual;
  };

  dayCycle.onChange(syncUi);

  const setOpen = (next: boolean) => {
    isOpen = next;
    panel.hidden = !next;
    toggle.setAttribute('aria-expanded', String(next));
    toggle.classList.toggle('is-active', next);
    if (next) {
      syncUi(dayCycle.getHour(), dayCycle.isManual());
    }
  };

  toggle.addEventListener('click', () => setOpen(!isOpen));
  closeBtn?.addEventListener('click', () => setOpen(false));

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

  panel.querySelectorAll<HTMLButtonElement>('[data-tm-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetHour = Number(btn.dataset.tmJump);
      if (!Number.isNaN(targetHour)) {
        dayCycle.setManualHour(targetHour, false);
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      setOpen(false);
    }
  });
}
