import { DUST_COLORS, getTextures, type TexMap } from './pixel-textures';

export type Glow = [HTMLCanvasElement, number, number, number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const smoothstep = (v: number): number => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};

// 不使用带 reveal / hover 位移的视觉边界，避免重排时线路跳动。
export function localBox(el: HTMLElement, section: HTMLElement) {
  let x = 0;
  let y = 0;
  for (let node: HTMLElement | null = el; node && node !== section; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y, right: x + el.offsetWidth, bottom: y + el.offsetHeight };
}

// 一列布局从最左边进线，三列布局在边界留一格石墙。
export function entryShaftX(): number {
  return window.matchMedia('(max-width: 980px)').matches ? 0 : 1;
}

export abstract class MachineLayer {
  readonly ctx: CanvasRenderingContext2D;
  readonly tex: TexMap = { ...getTextures() };
  cell = 48;
  cols = 0;
  rows = 0;
  dpr = 1;
  viewW = 0;
  viewH = 0;
  offsetY = 0;
  visible = false;
  private lastTime = 0;
  protected scanY = 0;

  constructor(
    readonly section: HTMLElement,
    readonly wrapper: HTMLElement,
    readonly canvas: HTMLCanvasElement
  ) {
    this.ctx = canvas.getContext('2d')!;
  }

  resize(): void {
    const w = this.wrapper.clientWidth;
    const h = this.wrapper.clientHeight;
    if (w < 40 || h < 40) return;
    this.cell = parseFloat(getComputedStyle(this.section).getPropertyValue('--cell')) || 40;
    this.cols = Math.ceil(w / this.cell);
    this.rows = Math.ceil(h / this.cell);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.viewW = w;
    this.viewH = this.canvas.clientHeight || Math.min(window.innerHeight, h);
    const bw = Math.round(w * this.dpr);
    const bh = Math.round(this.viewH * this.dpr);
    if (this.canvas.width !== bw) this.canvas.width = bw;
    if (this.canvas.height !== bh) this.canvas.height = bh;
    this.build();
  }

  render(time: number, daylight: number, probe: number): void {
    // 切换到减弱动态时，时钟归零，运动直接落到当前滚动位置。
    const elapsed = time - this.lastTime;
    const dt = this.lastTime && elapsed > 0 && elapsed < .25 ? Math.min(.1, elapsed) : Infinity;
    this.lastTime = time;
    const cRect = this.canvas.getBoundingClientRect();
    const sRect = this.wrapper.getBoundingClientRect();
    this.offsetY = Math.round(cRect.top - sRect.top);
    this.scanY = probe - sRect.top;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    ctx.imageSmoothingEnabled = false;
    this.draw(time, dt, daylight);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  protected abstract build(): void;
  protected abstract draw(time: number, dt: number, daylight: number): void;

  protected rowRange(): [number, number] {
    const r0 = Math.max(0, Math.floor(this.offsetY / this.cell));
    const r1 = Math.min(this.rows - 1, Math.ceil((this.offsetY + this.viewH) / this.cell));
    return [r0, r1];
  }

  protected tile(name: string, cx: number, cy: number, alpha: number): void {
    const img = this.tex[name];
    if (!img) return;
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(img, cx * this.cell, cy * this.cell - this.offsetY, this.cell, this.cell);
  }

  /** 以世界坐标中心点绘制贴图，可旋转（贴图默认朝上） */
  protected tileAt(name: string, wx: number, wy: number, alpha: number, angle = 0): void {
    const img = this.tex[name];
    if (!img) return;
    const c = this.cell;
    const ctx = this.ctx;
    ctx.globalAlpha = alpha;
    if (!angle) {
      ctx.drawImage(img, wx - c / 2, wy - this.offsetY - c / 2, c, c);
      return;
    }
    ctx.save();
    ctx.translate(wx, wy - this.offsetY);
    ctx.rotate(angle);
    ctx.drawImage(img, -c / 2, -c / 2, c, c);
    ctx.restore();
  }

  protected glow(sprite: HTMLCanvasElement, wx: number, wy: number, radius: number, alpha: number): void {
    if (alpha <= 0.01) return;
    this.ctx.globalAlpha = Math.min(1, alpha);
    this.ctx.drawImage(sprite, wx - radius, wy - this.offsetY - radius, radius * 2, radius * 2);
  }

  protected flushGlows(glows: Glow[]): void {
    this.ctx.globalCompositeOperation = 'lighter';
    for (const [s, x, y, r, a] of glows) this.glow(s, x, y, r, a);
    this.ctx.globalCompositeOperation = 'source-over';
  }

  /** 红石粉：按连接方向画十字/直线，颜色随信号强度 0~15 变化 */
  protected dust(cx: number, cy: number, power: number, conn: number, alpha: number): void {
    const C = this.cell;
    const u = C / 16;
    const ctx = this.ctx;
    const x = cx * C;
    const y = cy * C - this.offsetY;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = DUST_COLORS[clamp(Math.round(power), 0, 15)];
    if (!conn) {
      ctx.fillRect(x + 5 * u, y + 7 * u, 6 * u, 2 * u);
      ctx.fillRect(x + 7 * u, y + 5 * u, 2 * u, 6 * u);
      return;
    }
    ctx.fillRect(x + 6 * u, y + 6 * u, 4 * u, 4 * u);
    if (conn & 1) ctx.fillRect(x + 7 * u, y, 2 * u, 6 * u);
    if (conn & 2) ctx.fillRect(x + 10 * u, y + 7 * u, 6 * u, 2 * u);
    if (conn & 4) ctx.fillRect(x + 7 * u, y + 10 * u, 2 * u, 6 * u);
    if (conn & 8) ctx.fillRect(x, y + 7 * u, 6 * u, 2 * u);
  }
}
