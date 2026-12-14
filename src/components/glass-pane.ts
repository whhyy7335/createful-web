import { hash3 } from './pixel-textures';
import type { TntBlock } from './tnt-block';

type Ctx = CanvasRenderingContext2D;
const TILE = 16;
const TAU = 2 * Math.PI;
const SPLIT = 0.1;
const STEP = 0.07;
const OPEN = SPLIT + STEP * 2;

// 连通玻璃的高光只占几个像素，不在方块之间画边框。
function shine(ctx: Ctx, x: number, y: number, length: number): void {
  for (let p = 0; p < length; p++) ctx.fillRect(x + p, y - p, 1, 1);
}

function drawReflections(ctx: Ctx, w: number, h: number): void {
  for (let y = 0; y < h; y += 32) {
    for (let x = 0; x < w; x += 32) {
      const seed = hash3(x, y, 54);
      const u = x + 4 + Math.floor(hash3(x, y, 3) * 13);
      const v = y + 11 + Math.floor(hash3(x, y, 11) * 16);
      ctx.fillStyle = seed > 0.65 ? '#cfecff42' : '#bde6fa29';
      shine(ctx, u, v, 4);
      shine(ctx, u + 5, v - 5, 2);
      if (seed > 0.26) shine(ctx, u + 4, v - 1, 3);
      ctx.fillStyle = '#d6f4ff1f';
      shine(ctx, x + 26, y + 6, 2);
    }
  }
}

/** 一整面玻璃，沿四周和炸空的格子包边。两个缺口连上时不留内框。 */
export class GlassPane {
  private readonly sheet = document.createElement('canvas');
  private readonly unit: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly missing = new Set<number>();
  private readonly stages: Uint8Array;

  constructor(width: number, height: number, cell: number, private readonly blocks: TntBlock[]) {
    this.unit = cell / TILE;
    this.cols = Math.ceil(width / cell);
    this.rows = Math.ceil(height / cell);
    this.sheet.width = Math.ceil(width / this.unit);
    this.sheet.height = Math.ceil(height / this.unit);
    this.stages = new Uint8Array(blocks.length);
    this.paint();
  }

  private paint(): void {
    // 低分辨率的静态纹理仅在破损范围变化时更新，滚动时直接复用。
    const ctx = this.sheet.getContext('2d', { willReadFrequently: true })!;
    const { width: w, height: h } = this.sheet;
    const { cols, rows, missing } = this;
    missing.clear();
    this.blocks.forEach((block, i) => {
      const radius = this.stages[i];
      if (!radius) return;
      // 从中心一格开始，随后沿相邻方块扩散，保留部分边角。
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = block.x + dx, y = block.y + dy;
          if (x < 0 || x >= cols || y < 0 || y >= rows || Math.abs(dx) + Math.abs(dy) >= radius) continue;
          if (dx && dy && hash3(x, y, 46) < 0.52) continue;
          missing.add(y * cols + x);
        }
      }
    });

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0c15258b';
    ctx.fillRect(0, 0, w, h);
    drawReflections(ctx, w, h);
    ctx.fillStyle = '#bde6fab0';
    ctx.fillRect(0, 0, w, 1);
    ctx.fillRect(0, 0, 1, h);
    ctx.fillStyle = '#97d1e995';
    ctx.fillRect(0, h - 1, w, 1);
    ctx.fillRect(w - 1, 0, 1, h);
    // 先沿缺口向外扩一像素，再统一挖空，拐角与重叠处也能连续包边。
    for (const i of missing) {
      const x = (i % cols) * TILE, y = Math.floor(i / cols) * TILE;
      ctx.fillStyle = '#97d1e995';
      ctx.fillRect(x - 1, y - 1, TILE + 2, 1);
      ctx.fillRect(x - 1, y, 1, TILE);
      ctx.fillStyle = '#bde6fab0';
      ctx.fillRect(x - 1, y + TILE, TILE + 2, 1);
      ctx.fillRect(x + TILE, y, 1, TILE);
      ctx.fillStyle = '#e0faff75';
      if (!missing.has(i - cols)) shine(ctx, x + 1, y - 3, 3);
      if (!missing.has(i + cols)) shine(ctx, x + 11, y + TILE + 5, 4);
    }
    for (const i of missing) {
      ctx.clearRect((i % cols) * TILE, Math.floor(i / cols) * TILE, TILE, TILE);
    }
  }

  draw(ctx: Ctx, offsetY: number, time: number): void {
    let changed = false;
    this.blocks.forEach((block, i) => {
      const t = block.burstAge(time);
      const stage = t < SPLIT ? 0 : !block.featured || t < SPLIT + STEP ? 1 : t < OPEN ? 2 : 3;
      if (stage !== this.stages[i]) {
        this.stages[i] = stage;
        changed = true;
      }
    });
    if (changed) this.paint();
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.translate(0, -offsetY);
    ctx.scale(this.unit, this.unit);
    ctx.drawImage(this.sheet, 0, 0);
    for (const block of this.blocks) {
      const age = block.burstAge(time);
      if (age >= 0 && age < OPEN + 1) drawShatter(ctx, block, age);
    }
    ctx.restore();
  }
}

// 像素裂纹仅在碎裂的一瞬间出现。随后是透亮的玻璃颗粒，随烟团飞出并落下。
function drawShatter(ctx: Ctx, block: TntBlock, age: number): void {
  ctx.save();
  ctx.translate(block.x * TILE + 8, block.y * TILE + 8);
  const seed = hash3(block.x, block.y, 72);
  const scale = block.featured ? 1 : 0.55;
  if (age < OPEN) {
    const radius = Math.round(scale * Math.min(33, 6 + age * 185));
    ctx.fillStyle = '#d5f8ff';
    ctx.globalAlpha = 0.8 * (1 - age / OPEN);
    for (let i = 0; i < 9; i++) {
      const a = TAU * (seed + i / 9);
      for (let r = 0; r < radius; r++) {
        const bend = Math.round(Math.sin(r * 0.51 + i) * r * 0.08);
        ctx.fillRect(Math.round(Math.cos(a) * r) + bend, Math.round(Math.sin(a) * r) - bend, 1, 1);
      }
    }
  }
  const count = block.featured ? 36 : 12;
  for (let i = 0; i < count; i++) {
    const t = age - SPLIT - (i % 3) * STEP;
    if (t < 0 || t >= 1) continue;
    const angle = TAU * (seed + i / count);
    const distance = scale * (9 + i % 3 * 7 + t * (36 + hash3(block.x, block.y, i) * 62));
    const x = Math.round(Math.cos(angle) * distance);
    const y = Math.round(Math.sin(angle) * distance - 24 * t + 94 * t * t);
    const size = 2 + i % 4;
    const face = Math.floor(t * 8 + i) % 4;
    const width = face % 2 ? 1 : size;
    ctx.globalAlpha = Math.min(1, (1 - t) * 1.7);
    ctx.fillStyle = face === 0 ? '#bde6faba' : '#80c6e27d';
    ctx.fillRect(x, y, width, size);
    ctx.fillStyle = '#e6fcffdb';
    ctx.fillRect(x, y, width, 1);
    ctx.fillRect(x, y, 1, size);
    if (width >= 4) shine(ctx, x + 2, y + size - 2, 2);
  }
  ctx.restore();
}
