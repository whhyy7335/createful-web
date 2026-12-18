import { ISLANDS, islandIds, type IslandId } from '../data/islands';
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

export type ServerState = 'online' | 'maintenance' | 'offline' | 'pending';
export interface SubServerStatus {
  id: IslandId;
  name: string;
  shortName: string;
  state: ServerState;
  online: number | null;
  max: number | null;
  motd?: string;
}
export interface ClusterStatusSnapshot {
  totalOnline: number | null;
  totalMax: number | null;
  overallState: ServerState;
  servers: Record<IslandId, SubServerStatus>;
  updatedAt: number;
  source: 'dashboard' | 'mcsrvstat-hybrid' | 'fallback';
}

const count = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : null);
const state = (s: unknown): ServerState =>
  s === 'online' || s === 'offline' || s === 'maintenance' ? s : 'pending';

export function snapshot(data?: Partial<ClusterStatusSnapshot>): ClusterStatusSnapshot {
  const servers = {} as ClusterStatusSnapshot['servers'];
  for (const id of islandIds) {
    const sub = data?.servers?.[id];
    servers[id] = {
      id,
      name: ISLANDS[id].name,
      shortName: ISLANDS[id].short,
      state: state(sub?.state),
      online: count(sub?.online),
      max: count(sub?.max),
      motd: sub?.motd,
    };
  }
  return {
    overallState: state(data?.overallState),
    totalOnline: count(data?.totalOnline),
    totalMax: count(data?.totalMax),
    servers,
    updatedAt: data?.updatedAt ?? Date.now(),
    source: data?.source ?? 'fallback',
  };
}

async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function readCluster(url?: string) {
  if (url) {
    try {
      const payload = await getJson<ClusterStatusSnapshot>(url);
      if (payload.servers && payload.overallState) return snapshot({ ...payload, source: 'dashboard' });
    } catch {
      /* 独立接口暂不可用时只取全服数据 */
    }
  }
  try {
    const response = await getJson<McSrvStatResponse>('https://api.mcsrvstat.us/3/' + SERVER_INFO.ip);
    if (typeof response.online !== 'boolean') return snapshot();
    return snapshot({
      source: 'mcsrvstat-hybrid',
      overallState: response.online ? 'online' : 'offline',
      totalOnline: response.online ? response.players?.online : null,
      totalMax: response.online ? response.players?.max : null,
    });
  } catch {
    return snapshot();
  }
}

export function statusText(state: ServerState, online: number | null, max: number | null): string {
  if (state === 'maintenance') return '维护中';
  if (state === 'offline') return '离线';
  if (state === 'pending') return '';
  if (online === null) return '在线';
  return (max && max >= online ? online + '/' + max : String(online)) + ' 人';
}

export function initServerPulse(onChange: (s: ClusterStatusSnapshot) => void): void {
  let loading = false;
  let timer = 0;
  const refresh = async () => {
    clearTimeout(timer);
    if (document.hidden || loading) return;
    loading = true;
    try {
      const data = await readCluster(import.meta.env.VITE_CLUSTER_STATUS_URL);
      const status = statusText(data.overallState, data.totalOnline, data.totalMax);
      const text = status
        ? (data.overallState === 'online' && data.totalOnline !== null ? '全服在线 ' : '全服') + status
        : '人数暂不可用';
      document
        .querySelectorAll<HTMLElement>('[data-pulse-dot]')
        .forEach((el) => (el.dataset.state = data.overallState));
      document.querySelectorAll<HTMLElement>('[data-pulse-text]').forEach((el) => (el.textContent = text));
      onChange(data);
    } finally {
      loading = false;
      if (!document.hidden) timer = window.setTimeout(refresh, 30000);
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer);
    else void refresh();
  });
  void refresh();
}
