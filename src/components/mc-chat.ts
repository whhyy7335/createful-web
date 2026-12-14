import { DayPhase, WorldController } from '../scene/world';
import { copyServerIp } from './server-status';
import { showAdvancement } from './toast';

const SECTION_ALIASES: Record<string, string> = {
  spawn: 'surface',
  top: 'surface',
  features: 'features',
  recipes: 'recipes',
  timeline: 'timeline',
  story: 'story',
  gallery: 'gallery',
  team: 'team',
  bedrock: 'bedrock',
};

const BLOCK_PALETTE = ['#5d9941', '#e07424', '#33a6e0', '#f59e0b', '#c93532', '#a855f7'];

/**
 * 按 T 或 / 唤出 Minecraft 聊天指令栏：
 * 支持 /help, /join, /time set day|dusk|night, /tp <zone>, /seed, /gamemode creative|survival
 */
export function initMcChat(world: WorldController): void {
  const bar = document.getElementById('mc-chat-bar');
  const form = document.getElementById('mc-chat-form') as HTMLFormElement | null;
  const input = document.getElementById('mc-chat-input') as HTMLInputElement | null;
  const log = document.getElementById('mc-chat-log');
  const openBtn = document.getElementById('open-chat-btn');
  const mobileOpenBtn = document.getElementById('mobile-open-chat-btn');
  const mobilePanel = document.getElementById('hud-mobile-panel');
  const closeBtn = document.getElementById('close-chat-btn');

  if (!bar || !form || !input || !log) return;

  let creativeMode = false;
  let blockIdx = 0;
  const placedBlocks: HTMLElement[] = [];

  const appendLog = (text: string, tone: 'info' | 'ok' | 'warn' = 'info') => {
    const line = document.createElement('div');
    line.className = `mc-chat__line is-${tone}`;
    line.textContent = text;
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
    while (log.children.length > 8) {
      log.firstElementChild?.remove();
    }
  };

  const open = (prefill = '/') => {
    bar.hidden = false;
    requestAnimationFrame(() => {
      input.value = prefill;
      input.focus();
      input.setSelectionRange(prefill.length, prefill.length);
    });
  };

  const close = () => {
    bar.hidden = true;
    input.blur();
  };

  const placeCreativeBlock = (x: number, y: number) => {
    const el = document.createElement('div');
    el.className = 'creative-pixel-block';
    el.style.left = `${x - 14}px`;
    el.style.top = `${y - 14}px`;
    el.style.background = BLOCK_PALETTE[blockIdx % BLOCK_PALETTE.length];
    blockIdx++;
    el.title = '左键再放 / 右键敲碎方块';
    el.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      el.remove();
    });
    document.body.appendChild(el);
    placedBlocks.push(el);
    if (placedBlocks.length > 40) {
      placedBlocks.shift()?.remove();
    }
  };

  document.addEventListener('click', (e) => {
    if (!creativeMode) return;
    const target = e.target as HTMLElement;
    if (target.closest('a, button, input, canvas, .mc-chat, .drawer')) return;
    placeCreativeBlock(e.pageX, e.pageY);
  });

  const handleCommand = async (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;
    appendLog(`> ${cmd}`);

    const parts = cmd.replace(/^\/+/, '').toLowerCase().split(/\s+/);
    const root = parts[0];

    if (root === 'help' || root === '?') {
      appendLog('可用指令: /join | /time set day|dusk|night | /tp gallery|spawn|recipes|bedrock | /seed | /gamemode creative', 'ok');
      return;
    }

    if (root === 'join') {
      await copyServerIp();
      appendLog('已复制服务器地址 mc.createful.cn (1.16.5+)', 'ok');
      return;
    }

    if (root === 'time' && parts[1] === 'set') {
      const target = parts[2] as DayPhase;
      if (target === 'day' || target === 'dusk' || target === 'night') {
        world.setDayPhase(target);
        appendLog(`已将时间设置为 ${target}`, 'ok');
      } else {
        appendLog('用法: /time set day | dusk | night', 'warn');
      }
      return;
    }

    if (root === 'tp') {
      const dest = SECTION_ALIASES[parts[1] || ''];
      if (dest) {
        document.getElementById(dest)?.scrollIntoView({ behavior: 'smooth' });
        appendLog(`已传送至 [${parts[1]}]`, 'ok');
      } else {
        appendLog('可传送地点: spawn, features, recipes, timeline, story, gallery, team, bedrock', 'warn');
      }
      return;
    }

    if (root === 'seed') {
      appendLog('世界种子: [20220809] —— YIFUMC 最初启航的日子', 'ok');
      showAdvancement('发现创世种子！', '2022.08.09 · 故事从一台面板服开始', '🌱');
      return;
    }

    if (root === 'gamemode') {
      const mode = parts[1];
      if (mode === 'creative' || mode === '1') {
        creativeMode = true;
        appendLog('已切换为创造模式：点击页面空白处放置彩色方块，右键可敲碎！', 'ok');
        showAdvancement('创造模式已开启', '点击页面空白处即可放置像素方块', '🧱');
      } else if (mode === 'survival' || mode === '0') {
        creativeMode = false;
        placedBlocks.forEach((b) => b.remove());
        placedBlocks.length = 0;
        appendLog('已切换回生存模式并清理方块', 'ok');
      } else {
        appendLog('用法: /gamemode creative | survival', 'warn');
      }
      return;
    }

    appendLog(`未知指令 "${cmd}"，输入 /help 查看所有可用指令`, 'warn');
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = input.value;
    input.value = '';
    void handleCommand(val);
  });

  openBtn?.addEventListener('click', () => open('/'));
  mobileOpenBtn?.addEventListener('click', () => {
    if (mobilePanel) mobilePanel.hidden = true;
    open('/');
  });
  closeBtn?.addEventListener('click', close);

  window.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');

    if (e.key === 'Escape' && !bar.hidden) {
      close();
      return;
    }
    if (isTyping) return;

    if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      open('');
    } else if (e.key === '/') {
      e.preventDefault();
      open('/');
    }
  });
}
