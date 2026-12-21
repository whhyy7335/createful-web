import { reducedMotion, setPanelOpen } from './motion';
import { showAdvancement } from './toast';

export type SeasonPreference = 'auto' | 'winter' | 'default';
export type SnowIntensity = 'off' | 'light' | 'heavy';

export interface SiteSettings {
  season: SeasonPreference;
  snow: SnowIntensity;
}

export interface ResolvedSettings extends SiteSettings {
  isWinterCalendar: boolean;
  isWinter: boolean;
  isFestive: boolean;
  effectiveSnow: SnowIntensity;
}

export interface SettingsController {
  getState: () => ResolvedSettings;
  onChange: (cb: (state: ResolvedSettings) => void) => () => void;
}

const STORAGE_KEY = 'createful.settings.v1';

export function isWinterMonth(date = new Date()): boolean {
  const month = date.getMonth() + 1;
  return month === 12 || month <= 2;
}

function isFestiveDate(date = new Date()): boolean {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return month === 12 && day >= 21 && day <= 26;
}

function defaultSettings(): SiteSettings {
  return {
    season: 'auto',
    snow: reducedMotion.matches ? 'off' : 'light',
  };
}

function loadSettings(): SiteSettings {
  const fallback = defaultSettings();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SiteSettings>;
    const season: SeasonPreference =
      parsed.season === 'auto' || parsed.season === 'winter' || parsed.season === 'default'
        ? parsed.season
        : fallback.season;
    const snow: SnowIntensity =
      parsed.snow === 'off' || parsed.snow === 'light' || parsed.snow === 'heavy'
        ? parsed.snow
        : fallback.snow;
    return { season, snow };
  } catch {
    return fallback;
  }
}

function saveSettings(settings: SiteSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 隐私模式或禁用存储时静默降级，不影响当前会话体验
  }
}

function resolveSettings(settings: SiteSettings, now = new Date()): ResolvedSettings {
  const isWinterCalendar = isWinterMonth(now);
  const isWinter = settings.season === 'winter' || (settings.season === 'auto' && isWinterCalendar);
  return {
    ...settings,
    isWinterCalendar,
    isWinter,
    isFestive: isWinter && isFestiveDate(now),
    effectiveSnow: isWinter ? settings.snow : 'off',
  };
}

function statusDescription(state: ResolvedSettings): string {
  if (state.season === 'auto') {
    return state.isWinterCalendar ? '自动 · 当前为冬日雪境（12~2月）' : '自动 · 当前为原版四季（3~11月）';
  }
  return state.isWinter ? '已手动开启 · 冬日雪境' : '已手动切换 · 原版四季';
}

/**
 * 站点设置中心：管理冬日主题（12~2月自动默认，支持手动覆盖与持久化）与飘雪档位。
 */
export function initSettings(): SettingsController {
  let settings = loadSettings();
  let state = resolveSettings(settings);
  const listeners = new Set<(next: ResolvedSettings) => void>();

  const panel = document.getElementById('settings-panel');
  const closeBtn = document.getElementById('settings-close');
  const statusText = document.getElementById('settings-status-text');
  const snowGroup = document.getElementById('settings-snow-group');
  const snowHint = document.getElementById('settings-snow-hint');
  const triggers = [
    document.getElementById('settings-toggle'),
    document.getElementById('hud-settings-mobile'),
    document.getElementById('hud-settings-drawer-btn'),
  ].filter((el): el is HTMLButtonElement => Boolean(el));
  const seasonBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-setting-season]'));
  const snowBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-setting-snow]'));

  let activeTrigger: HTMLButtonElement | null = null;

  const syncDom = () => {
    document.documentElement.dataset.season = state.isWinter ? 'winter' : 'default';
    for (const btn of triggers) {
      btn.classList.toggle('is-winter-active', state.isWinter);
      btn.setAttribute('aria-pressed', String(state.isWinter));
    }
    for (const btn of seasonBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.settingSeason === settings.season));
    }
    for (const btn of snowBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.settingSnow === settings.snow));
      btn.disabled = !state.isWinter;
    }
    snowGroup?.classList.toggle('is-disabled', !state.isWinter);
    if (snowHint) {
      snowHint.textContent = state.isWinter ? '3D 群岛与浅层地表同步飘雪，进入地下自动停雪' : '开启冬日主题后生效';
    }
    if (statusText) {
      statusText.textContent = statusDescription(state);
    }
  };

  // 只按本地自然日切换场景，和时光机的模拟时间、持久化偏好分开。
  let calendarTimer = 0;
  const refreshCalendar = () => {
    window.clearTimeout(calendarTimer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    calendarTimer = window.setTimeout(refreshCalendar, Math.max(1, midnight.getTime() - now.getTime()));

    const next = resolveSettings(settings, now);
    if (next.isWinterCalendar === state.isWinterCalendar && next.isFestive === state.isFestive) return;
    const seasonChanged = next.isWinter !== state.isWinter;
    state = next;
    if (seasonChanged) syncDom();
    listeners.forEach((cb) => cb(state));
  };

  const applyUpdate = (next: SiteSettings, userTriggered: boolean) => {
    const wasWinter = state.isWinter;
    settings = next;
    state = resolveSettings(settings);
    saveSettings(settings);
    syncDom();
    if (userTriggered && !wasWinter && state.isWinter) {
      showAdvancement('凛冬已至', '创见世界开始下雪了', '❄️', 'season');
    }
    listeners.forEach((cb) => cb(state));
  };

  const setOpen = (open: boolean, sourceTrigger?: HTMLButtonElement) => {
    if (!panel) return;
    if (open) {
      activeTrigger = sourceTrigger ?? activeTrigger ?? triggers[0] ?? null;
      const mobilePanel = document.getElementById('hud-mobile-panel');
      const mobileToggle = document.getElementById('hud-menu-toggle');
      if (mobilePanel?.classList.contains('is-open')) {
        setPanelOpen(mobilePanel, false);
        mobileToggle?.setAttribute('aria-expanded', 'false');
      }
      const tmPanel = document.getElementById('tm-panel');
      if (tmPanel?.classList.contains('is-open')) {
        document.getElementById('tm-close')?.click();
      }
    }
    setPanelOpen(panel, open);
    for (const btn of triggers) {
      if (btn.id !== 'hud-settings-drawer-btn') {
        btn.setAttribute('aria-expanded', String(open));
      }
      btn.classList.toggle('is-open', open && btn === activeTrigger);
    }
    if (open) {
      closeBtn?.focus({ preventScroll: true });
    } else if (sourceTrigger) {
      activeTrigger?.focus({ preventScroll: true });
    }
  };

  triggers.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = panel?.classList.contains('is-open') ?? false;
      if (isOpen && btn === activeTrigger) {
        setOpen(false, btn);
      } else {
        setOpen(true, btn);
      }
    });
  });

  closeBtn?.addEventListener('click', () => setOpen(false, activeTrigger ?? undefined));

  seasonBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const value = btn.dataset.settingSeason as SeasonPreference | undefined;
      if (!value || value === settings.season) return;
      applyUpdate({ ...settings, season: value }, true);
    });
  });

  snowBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const value = btn.dataset.settingSnow as SnowIntensity | undefined;
      if (!value || value === settings.snow) return;
      applyUpdate({ ...settings, snow: value }, true);
    });
  });

  document.addEventListener('click', (e) => {
    if (!panel?.classList.contains('is-open')) return;
    const target = e.target;
    if (!(target instanceof Node)) return;
    if (panel.contains(target)) return;
    if (triggers.some((btn) => btn.contains(target))) return;
    setOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      panel?.classList.contains('is-open') &&
      !document.querySelector('.lightbox.is-open, .mc-chat.is-open')
    ) {
      setOpen(false, activeTrigger ?? undefined);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshCalendar();
  });
  window.addEventListener('pageshow', refreshCalendar);
  window.addEventListener('focus', refreshCalendar);
  refreshCalendar();
  syncDom();

  return {
    getState: () => state,
    onChange: (cb) => {
      listeners.add(cb);
      cb(state);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}
