import { hash3, makeGlow, type TexMap } from './pixel-textures';

const PRIME = 2.6;
const BURST = 1.4;
const TAU = Math.PI * 2;

// 像素烟团从实心逐帧散成月牙。每个方块共用同一套小图。
const smoke = Array.from({ length: 10 }, (_, frame) => {
  const image = document.createElement('canvas');
  image.width = image.height = 16;
  const ctx = image.getContext('2d')!;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 7.8 || Math.hypot(x - 5, y - 9) < frame * 1.12) continue;
      ctx.fillStyle = d > 6.7 ? '#c9c7c4' : y > 10 ? '#e2dfdc' : '#fffefa';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return image;
});
const flare = makeGlow(255, 141, 41);

export class TntBlock {
  // null 等待通电，有限时间为动画起点，-Infinity 表示爆炸已结束。
  private litAt: number | null = null;
  private readonly seed: number;

  constructor(
    readonly x: number,
    readonly y: number,
    readonly trigger: number,
    readonly featured: boolean,
  ) {
    this.seed = hash3(x, y, 112);
  }

  /** 每次经过只播放一次。回退半格再复位，避免滚轮在边界微动时连续引发闪光。 */
  update(position: number, time: number, rebuilt: boolean): void {
    if (position <= 0 || position < this.trigger - 0.5) this.litAt = null;
    else if (this.litAt === null && position >= this.trigger) {
      this.litAt = rebuilt || !time ? -Infinity : time;
    }
    if (this.litAt !== null && (!time || time - this.litAt >= PRIME + BURST)) this.litAt = -Infinity;
  }

  get animating(): boolean {
    return this.litAt !== null && Number.isFinite(this.litAt);
  }

  /** 玻璃和烟团共用爆炸时刻。未触发时为负无穷，动画结束后为正无穷。 */
  burstAge(time: number): number {
    return this.litAt === null ? -Infinity : time - this.litAt - PRIME;
  }

  draw(ctx: CanvasRenderingContext2D, tex: TexMap, cell: number, offsetY: number, time: number): void {
    const age = this.litAt === null ? -1 : time - this.litAt;
    ctx.save();
    ctx.translate((this.x + 0.5) * cell, (this.y + 0.5) * cell - offsetY);
    ctx.scale(cell / 16, cell / 16);
    if (age < 0) {
      ctx.globalAlpha = this.featured ? 0.88 : 0.48;
      ctx.drawImage(tex.tnt, -8, -8, 16, 16);
    } else if (age < PRIME) {
      this.drawPriming(ctx, tex, age);
    } else {
      ctx.globalAlpha = 0.92;
      ctx.drawImage(tex.crackedBricks, -8, -8, 16, 16);
      ctx.fillStyle = '#1a1213bd';
      ctx.fillRect(-8, -8, 16, 16);
      ctx.drawImage(tex.caveAir, -6, -5, 12, 10);
      ctx.drawImage(tex.caveAir, -4, -7, 7, 14);
      if (this.animating) this.drawBurst(ctx, tex, (age - PRIME) / BURST);
    }
    ctx.restore();
  }

  private drawPriming(ctx: CanvasRenderingContext2D, tex: TexMap, age: number): void {
    const t = age / PRIME;
    // 通电先弹起落地，之后持续冒烟，最后 0.7 秒才膨胀。
    const jump = Math.min(1, age / 0.56);
    const lift = Math.round(20 * jump * (1 - jump));
    const swell = Math.max(0, (age - (PRIME - 0.7)) / 0.7);
    const half = 8 + Math.round(3 * swell * swell);
    const wobble = Math.round(swell * Math.sin(age * 44));
    const top = 8 - lift - 2 * half;
    // 连续变速的白光脉冲，从每秒约 1 次加快到 2.5 次。
    const pulse = (0.5 - 0.5 * Math.cos(TAU * (t * 2.5 + t * t * 2))) ** 2;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#100b12';
    ctx.fillRect(-8, 5, 16, 3);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.28 + t * 0.37 + pulse * 0.29;
    ctx.drawImage(flare, -25, -25 - lift, 50, 50);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(tex.tnt, wobble - half, top, 2 * half, 2 * half);
    ctx.globalAlpha = pulse * (0.55 + 0.37 * t);
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(wobble - half, top, 2 * half, 2 * half);
    for (let j = 0; j < 7; j++) {
      const p = (age * 1.24 + j / 7) % 1;
      if (p > age * 1.24) continue;
      const dx = Math.sin(j * 5 + p * 3 + this.seed * TAU);
      const size = 1 + Math.floor(4 * p);
      ctx.globalAlpha = 0.9 * (1 - p);
      ctx.fillStyle = p < 0.2 ? '#ffcc52' : j % 2 ? '#c1b9ad' : '#4a4040';
      ctx.fillRect(Math.round(dx * (1 + 6 * p)), top - Math.round(16 * p) - size, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff4bc';
    ctx.fillRect(wobble - 1, top - 1, 2, 2);
  }

  private drawBurst(ctx: CanvasRenderingContext2D, tex: TexMap, t: number): void {
    // 其余零散的 TNT 缩小烟团，避免抢过两处主要动画。
    if (!this.featured) ctx.scale(0.62, 0.62);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, 1 - t * 2.5);
    ctx.drawImage(flare, -54, -54, 108, 108);
    ctx.globalCompositeOperation = 'source-over';

    // 前后两层烟环错开起始帧，扩张后上浮并逐渐散开。
    for (let j = 0; j < 12; j++) {
      const outer = j < 7;
      const p = (t - (outer ? 0 : 0.09) - hash3(this.x, this.y, j) * 0.08) / (outer ? 0.66 : 0.76);
      if (p < 0 || p >= 1) continue;
      const angle = TAU * (this.seed + j / (outer ? 7 : 5));
      const r = (outer ? 28 : 13) * (1 - (1 - p) ** 3);
      const size = Math.round((outer ? 17 : 24) * (0.55 + Math.sin(p * Math.PI) * 0.62));
      ctx.save();
      ctx.translate(Math.round(Math.cos(angle) * r), Math.round(Math.sin(angle) * r * 0.86 - p * p * 13));
      ctx.rotate(Math.round((angle + 0.6) / (Math.PI / 2)) * Math.PI / 2);
      ctx.globalAlpha = Math.min(1, (1 - p) * 2.5) * (outer ? 0.84 : 1);
      ctx.drawImage(smoke[Math.floor(p * smoke.length)], -Math.floor(size / 2), -Math.floor(size / 2), size, size);
      ctx.restore();
    }
    if (t < 0.22) {
      ctx.globalAlpha = 1 - t / 0.22;
      ctx.drawImage(smoke[0], -14, -14, 28, 28);
    }

    // 从方块材质取样的小碎片与火星沿抛物线落下。
    for (let j = 0; j < 24; j++) {
      const angle = TAU * (this.seed + j / 24);
      const speed = 64 + 68 * hash3(this.x, this.y, 30 + j);
      const x = Math.round(Math.cos(angle) * speed * t);
      const y = Math.round(Math.sin(angle) * speed * t * 0.78 - 24 * t + 98 * t * t);
      ctx.globalAlpha = (1 - t) ** 1.4;
      if (j % 3 === 0) {
        ctx.drawImage(j % 2 ? tex.tnt : tex.crackedBricks, j % 12, j % 5, 3, 3, x, y, 4, 4);
      } else {
        ctx.fillStyle = j % 2 ? '#fff6ba' : '#ff972c';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
}
