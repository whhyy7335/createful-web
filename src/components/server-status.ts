import { SERVER_INFO } from '../data/content';
import { showAdvancement } from './toast';

interface McSrvStatResponse {
  online?: boolean;
  players?: {
    online?: number;
    max?: number;
  };
  version?: string;
}

/**
 * 复制服务器 IP 并弹出 MC 进度通知
 */
export async function copyServerIp(): Promise<void> {
  try {
    await navigator.clipboard.writeText(SERVER_INFO.ip);
  } catch {
    const input = document.createElement('input');
    input.value = SERVER_INFO.ip;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
  }
  showAdvancement('已复制服务器地址！', `${SERVER_INFO.ip}（支持 ${SERVER_INFO.version}）`, '🧭');
}

/**
 * 查询 mc.createful.cn 实时在线状态（带 4 秒超时与优雅降级）
 */
export async function initServerPulse(): Promise<void> {
  const dotEls = document.querySelectorAll<HTMLElement>('[data-pulse-dot]');
  const textEls = document.querySelectorAll<HTMLElement>('[data-pulse-text]');

  const setStatus = (state: 'online' | 'offline' | 'fallback', text: string) => {
    dotEls.forEach((el) => {
      el.dataset.state = state;
    });
    textEls.forEach((el) => {
      el.textContent = text;
    });
  };

  setStatus('fallback', '探测服务器脉搏中…');

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`https://api.mcsrvstat.us/3/${SERVER_INFO.ip}`, {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = (await res.json()) as McSrvStatResponse;

    if (data.online) {
      const online = data.players?.online ?? 0;
      const max = data.players?.max ?? 100;
      setStatus('online', `在线运行中 · ${online}/${max} 人`);
    } else {
      setStatus('offline', '维护或休眠中 · 详情看仪表盘');
    }
  } catch {
    setStatus('fallback', `BGP 三线运行 · ${SERVER_INFO.version}`);
  } finally {
    window.clearTimeout(timer);
  }
}
