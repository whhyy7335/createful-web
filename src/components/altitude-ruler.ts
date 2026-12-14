import { showAdvancement } from './toast';

export interface StratumStop {
  id: string;
  yLabel: string;
  name: string;
}

export const STRATA: StratumStop[] = [
  { id: 'surface', yLabel: 'Y=64', name: '地表主城' },
  { id: 'features', yLabel: 'Y=48', name: '浅石特性' },
  { id: 'recipes', yLabel: 'Y=16', name: '红石配方' },
  { id: 'timeline', yLabel: 'Y=-16', name: '深板岩志' },
  { id: 'story', yLabel: 'Y=-32', name: '四年自传' },
  { id: 'gallery', yLabel: 'Y=-48', name: '幽匿展厅' },
  { id: 'team', yLabel: 'Y=-56', name: '管理团队' },
  { id: 'bedrock', yLabel: 'Y=-64', name: '基岩信标' },
];

/**
 * 右侧吸顶海拔标尺（Y=64 → Y=-64）：
 * 用 2px 发光脉冲光轨传递信标意象，不遮挡正文阅读。
 */
export function initAltitudeRuler(): void {
  const ruler = document.getElementById('altitude-ruler');
  const progressBar = document.getElementById('altitude-beam-pulse');
  const readOut = document.getElementById('altitude-current-y');
  if (!ruler || !progressBar || !readOut) return;

  const buttons = Array.from(ruler.querySelectorAll<HTMLButtonElement>('[data-stratum-target]'));
  const sections = STRATA.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.stratumTarget;
      if (!targetId) return;
      const target = document.getElementById(targetId);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  let bedrockNotified = false;

  const update = () => {
    const scrollTop = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));

    // Y 从 +64 线性平滑下潜到 -64
    const yVal = Math.round(64 - ratio * 128);
    readOut.textContent = `Y=${yVal}`;
    progressBar.style.height = `${(ratio * 100).toFixed(1)}%`;

    // 判断当前激活的地层节点
    let activeId = STRATA[0].id;
    const probeY = scrollTop + window.innerHeight * 0.35;
    for (const sec of sections) {
      if (sec.offsetTop <= probeY) {
        activeId = sec.id;
      }
    }

    buttons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.stratumTarget === activeId);
    });

    // 滚到最底部页脚时自动淡出海拔标尺，避免遮挡右侧页脚按钮
    const footer = document.getElementById('about');
    if (footer) {
      const fRect = footer.getBoundingClientRect();
      ruler.classList.toggle('is-hidden-footer', fRect.top < window.innerHeight * 0.72);
    }

    if (yVal <= -60 && !bedrockNotified) {
      bedrockNotified = true;
      showAdvancement('深潜抵达基岩层！', '你已阅览创见四年全剖面 · 点击信标可直返地表', '💎');
    }
  };

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  update();
}
