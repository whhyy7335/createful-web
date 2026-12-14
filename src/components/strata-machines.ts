import {
  DUST_COLORS,
  getTextures,
  hash3,
  makeGlow,
  ORE_COLORS,
  ORE_KEYS,
  RAW_KEYS,
  type TexMap,
} from './pixel-textures';
import { TntBlock } from './tnt-block';
import { GlassPane } from './glass-pane';

/**
 * 地层背景机关（逐格像素方块，随页面滚动驱动）：
 * - Y=16 红石层：观察者和黏性活塞推着红石块沿阶梯轨道
 *   从左上推到右下，沿途点亮红石粉、中继器、比较器、红石灯以及所有红石元件；
 * - Y=-16 深板岩层：红石块落到右下角后，信号沿竖井传进深板岩，激活右上角的矿车，
 *   矿车沿铁轨穿梭于几个矿洞之间，一路驶向左下角。
 */

interface Pt {
  x: number;
  y: number;
}
type Glow = [HTMLCanvasElement, number, number, number, number];

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smoothstep = (v: number): number => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};
const DIR_ANGLES = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const DIR_VECTORS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const dirCode = (d: Pt): number => (d.y < 0 ? 0 : d.x > 0 ? 1 : d.y > 0 ? 2 : 3);

// 不使用带 reveal / hover 位移的视觉边界，避免重排时线路跳动。
function localBox(el: HTMLElement, section: HTMLElement) {
  let x = 0;
  let y = 0;
  for (let node: HTMLElement | null = el; node && node !== section; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y, right: x + el.offsetWidth, bottom: y + el.offsetHeight };
}

function shaftX(width: number, cell: number): number {
  // 给悬浮海拔尺留出空间。
  return window.matchMedia('(max-width: 980px)').matches
    ? Math.floor(width / cell - 1.3)
    : Math.floor((width - 92) / cell) - 1;
}

function readDaylight(): number {
  const v = parseFloat(document.documentElement.style.getPropertyValue('--daylight'));
  return Number.isFinite(v) ? clamp(v / 100, 0, 1) : 1;
}

abstract class MachineLayer {
  readonly ctx: CanvasRenderingContext2D;
  readonly tex: TexMap = getTextures();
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
    const dt = this.lastTime && time - this.lastTime < 0.25 ? Math.min(0.1, time - this.lastTime) : Infinity;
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

/* =====================================================================
 * Y=16 红石机器
 * ===================================================================*/

const K_WALL = 0;
const K_PATH = 1;
const K_BAND = 2;
const K_WIRE = 3;
const K_LAMP = 4;
const K_DECO = 5;
const K_CHUTE = 6;
const K_LEVER = 7;

const COMPONENTS = [
  'redstoneTorch',
  'repeater',
  'comparator',
  'lever',
  'button',
  'pressurePlate',
  'observer',
  'piston',
  'stickyPiston',
  'slime',
  'honey',
  'lamp',
  'dispenser',
  'dropper',
  'hopper',
  'noteBlock',
  'tnt',
  'target',
  'daylightDetector',
  'tripwireHook',
  'trappedChest',
  'lectern',
  'lightningRod',
  'sculkSensor',
  'copperBulb',
  'crafter',
  'ironTrapdoor',
  'redstoneOre',
  'poweredRail',
  'detectorRail',
  'activatorRail',
  'rail',
  'calibrated',
  'tripwire',
  'jukebox',
  'bell',
  'dripleaf',
  'door',
  'gate',
  'goldPlate',
  'ironPlate',
  'dragon',
  'piglin',
  'command',
  'structure',
] as const;
type Comp = (typeof COMPONENTS)[number];

const DECO_LIST: Comp[] = [
  'observer',
  'target',
  'noteBlock',
  'dispenser',
  'dropper',
  'hopper',
  'daylightDetector',
  'lightningRod',
  'copperBulb',
  'crafter',
  'trappedChest',
  'lectern',
  'sculkSensor',
  'ironTrapdoor',
  'tnt',
  'redstoneTorch',
  'comparator',
  'repeater',
  'redstoneOre',
];
const DECO_IDX = DECO_LIST.map((c) => COMPONENTS.indexOf(c));
const ROTATING = new Set<Comp>(['piston', 'stickyPiston', 'observer', 'dispenser', 'dropper']);
const WALL_TEX = ['stoneBricks', 'crackedBricks', 'stone', 'redstoneOreStone'];

function compTexture(c: Comp, on: boolean): string {
  switch (c) {
    case 'redstoneTorch':
      return on ? 'torchRedOn' : 'torchRedOff';
    case 'repeater':
      return on ? 'repeaterOn' : 'repeaterOff';
    case 'comparator':
      return on ? 'comparatorOn' : 'comparatorOff';
    case 'lever':
      return on ? 'leverOn' : 'leverOff';
    case 'button':
      return on ? 'buttonOn' : 'buttonOff';
    case 'pressurePlate':
      return on ? 'plateOn' : 'plateOff';
    case 'observer':
      return on ? 'observerBackOn' : 'observerFace';
    case 'piston':
      return on ? 'pistonExt' : 'piston';
    case 'stickyPiston':
      return on ? 'pistonStickyExt' : 'pistonSticky';
    case 'lamp':
      return on ? 'lampOn' : 'lampOff';
    case 'daylightDetector':
      return on ? 'daylightOn' : 'daylightOff';
    case 'sculkSensor':
      return on ? 'sculkOn' : 'sculkOff';
    case 'copperBulb':
      return on ? 'bulbOn' : 'bulbOff';
    case 'crafter':
      return on ? 'crafterOn' : 'crafterOff';
    case 'ironTrapdoor':
      return on ? 'trapdoorOpen' : 'trapdoor';
    case 'redstoneOre':
      return on ? 'redstoneOreLit' : 'redstoneOreStone';
    case 'poweredRail':
      return on ? 'poweredRailOn' : 'poweredRailOff';
    case 'detectorRail':
      return on ? 'detectorRailOn' : 'detectorRailOff';
    case 'door':
    case 'gate':
    case 'calibrated':
    case 'goldPlate':
    case 'ironPlate':
    case 'bell':
    case 'dragon':
    case 'piglin':
    case 'dripleaf':
      return c + (on ? 'On' : 'Off');
    case 'activatorRail':
      return on ? 'activatorRailOn' : 'activatorRailOff';
    default:
      return c;
  }
}

class RedstoneWall extends MachineLayer {
  private path: Pt[] = [];
  private clock: number[] = [];
  private position = -1;
  private target = 0;
  private tnt: TntBlock[] = [];
  private glass?: GlassPane;
  readonly tntStops = [0, 0];

  hasBurst(featuredOnly = false): boolean {
    return this.tnt.some(block => block.animating && (!featuredOnly || block.featured));
  }

  private powerAt(i: number): number {
    return this.near[i] + this.dist[i] * 0.24;
  }

  isSettling(): boolean {
    return this.path.length >= 2 && Math.abs(this.target - this.position) > 0.002;
  }
  private dirs: Pt[] = [];
  private kind = new Uint8Array(0);
  private comp = new Int16Array(0);
  private dist = new Int16Array(0);
  private near = new Int32Array(0);
  private nearDir = new Uint8Array(0);
  private conn = new Uint8Array(0);
  private wallTex = new Uint8Array(0);
  private seed = new Float32Array(0);
  private pathAt = new Int32Array(0);
  private repeater = new Uint8Array(0);
  private power = new Uint8Array(0);
  private readonly redGlow = makeGlow(255, 46, 24);
  private readonly warmGlow = makeGlow(255, 196, 96);
  private readonly tealGlow = makeGlow(70, 236, 214);

  protected build(): void {
    const { cols, rows, cell } = this;
    const n = cols * rows;
    this.kind = new Uint8Array(n);
    this.comp = new Int16Array(n).fill(-1);
    this.dist = new Int16Array(n).fill(-1);
    this.near = new Int32Array(n).fill(-1);
    this.nearDir = new Uint8Array(n);
    this.conn = new Uint8Array(n);
    this.wallTex = new Uint8Array(n);
    this.seed = new Float32Array(n);
    this.pathAt = new Int32Array(n).fill(-1);
    this.path = [];
    this.dirs = [];
    this.tnt = [];
    this.tntStops.fill(0);
    if (cols < 9 || rows < 9) return;

    const cards = Array.from(this.section.querySelectorAll<HTMLElement>('.recipe-card'), (el) => localBox(el, this.section));
    if (cards.length < 6) return;
    const perRow = cards.filter(c => c.y === cards[0].y).length;
    const ex = shaftX(this.viewW, cell);
    const ey = rows - 3;
    const sy = Math.floor(cards[0].y / cell - 1.65);
    const sx = perRow === 3 ? 3 : 1;
    const lane = (n: number) => Math.floor((cards[n].right + cards[n + 1].x) / (2 * cell));
    const gap = (n: number) => Math.floor((cards[n - 1].bottom + cards[n].y) / (2 * cell));
    const corners: Pt[] = [{ x: sx, y: sy }];
    if (perRow === 3) {
      const mid = gap(3);
      corners.push({ x: lane(0), y: sy }, { x: lane(0), y: mid },
        { x: lane(1), y: mid }, { x: lane(1), y: ey });
    } else if (perRow === 2) {
      const mid = lane(0);
      corners.push({ x: sx, y: gap(2) }, { x: mid, y: gap(2) },
        { x: mid, y: gap(4) }, { x: ex, y: gap(4) });
    } else {
      corners.push({ x: sx, y: gap(3) }, { x: ex, y: gap(3) });
    }
    corners.push({ x: ex, y: ey });

    // 横段有自己的滚动行程，竖段跟随卡片高度。仅按总步数插值会让活塞跑出视口。
    const times = corners.map(p => (p.y + 0.5) * cell);
    for (let i = 1; i < corners.length; i++) {
      if (corners[i - 1].y !== corners[i].y) continue;
      const half = Math.min(3 * cell, window.innerHeight * 0.2);
      times[i - 1] -= half;
      times[i] += half;
    }
    times[times.length - 1] = this.wrapper.clientHeight;
    this.position = -1;
    this.path.push(corners[0]);
    this.clock = [times[0]];
    for (let i = 1; i < corners.length; i++) {
      const a = corners[i - 1], b = corners[i];
      const steps = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      for (let k = 1; k <= steps; k++) {
        this.path.push({ x: a.x + k * Math.sign(b.x - a.x), y: a.y + k * Math.sign(b.y - a.y) });
        this.clock.push(times[i - 1] + (times[i] - times[i - 1]) * k / steps);
      }
    }

    const L = this.path.length;
    for (let i = 0; i < L - 1; i++) {
      this.dirs.push({ x: this.path[i + 1].x - this.path[i].x, y: this.path[i + 1].y - this.path[i].y });
    }

    // 轨道上的红石线：每隔 13 格放一个中继器把信号补满到 15 级
    this.repeater = new Uint8Array(L);
    this.power = new Uint8Array(L);
    let lastSource = 0;
    for (let i = 0; i < L; i++) {
      const straight =
        i > 0 && i < L - 1 && this.dirs[i - 1].x === this.dirs[i].x && this.dirs[i - 1].y === this.dirs[i].y;
      if (straight && i % 13 === 6) {
        this.repeater[i] = 1;
        lastSource = i;
      }
      this.power[i] = clamp(15 - (i - lastSource), 1, 15);
    }

    const idx = (x: number, y: number): number => y * cols + x;

    // 多源 BFS：每个格子到轨道的距离 + 最近的轨道序号（决定它何时被点亮）
    const queue: number[] = [];
    this.path.forEach((p, i) => {
      const c = idx(p.x, p.y);
      this.kind[c] = K_PATH;
      this.pathAt[c] = i;
      this.dist[c] = 0;
      this.near[c] = i;
      queue.push(c);
    });
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q];
      const x = c % cols;
      const y = (c - x) / cols;
      for (const [ox, oy] of DIR_VECTORS) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const nc = idx(nx, ny);
        if (this.dist[nc] !== -1) continue;
        this.dist[nc] = this.dist[c] + 1;
        this.near[nc] = this.near[c];
        queue.push(nc);
      }
    }

    // 起点拉杆 + 终点向下的红石竖井（把信号送进 Y=-16）
    const leverCell = idx(0, sy);
    if (this.kind[leverCell] === K_WALL) this.kind[leverCell] = K_LEVER;
    for (let y = ey + 1; y < rows; y++) this.kind[idx(ex, y)] = K_CHUTE;

    // 配方 6 的 TNT 独立接到右侧竖线。两列和单列时改接卡片边缘的主线。
    const tntIndex = COMPONENTS.indexOf('tnt');
    const crossing = gap(perRow === 2 ? 2 : 3);
    const center = (cards[5].x + cards[5].right) / (2 * cell) - 0.5;
    const branchX = perRow === 3 ? 6 * Math.round((center - 1) / 6) + 1
      : perRow === 2 ? Math.round(center) : ex - 1;
    const branchY = perRow === 3 ? crossing : perRow === 2 ? gap(4) - 1 : gap(5);
    const branch = idx(branchX, branchY);
    const contact = branch + (perRow === 2 ? cols : 1);
    this.kind[branch] = K_DECO;
    this.comp[branch] = tntIndex;
    if (this.kind[contact] === K_WALL) this.kind[contact] = K_WIRE;

    // 把元件优先排在玻璃窗内能看见的格子。遮住的格子仍承载支路、灯与砖石。
    const panels = [...cards, ...Array.from(this.section.querySelectorAll<HTMLElement>('.stratum__head, .recipe-footnote'),
      (el) => localBox(el, this.section))];
    const band: number[] = [];
    for (let c = 0; c < n; c++) {
      if (this.kind[c] !== K_WALL || this.dist[c] > 3) continue;
      const x = (c % cols + 0.5) * cell;
      const y = (Math.floor(c / cols) + 0.5) * cell;
      if (x > this.viewW - cell / 2 || y > this.wrapper.clientHeight - cell / 2) continue;
      if (panels.some(b => x >= b.x - cell * 0.3 && x <= b.right + cell * 0.3 &&
                         y >= b.y - cell * 0.3 && y <= b.bottom + cell * 0.3)) continue;
      band.push(c);
    }
    band.sort((a, b) => this.dist[a] - this.dist[b] || this.near[a] - this.near[b]);
    const slots = band.slice(0, Math.max(COMPONENTS.length, band.filter(c => this.dist[c] === 1).length));
    slots.sort((a, b) => this.near[a] - this.near[b] || a - b);
    const placed = COMPONENTS.map((_, j) => slots[Math.floor(j * slots.length / COMPONENTS.length)]);
    // 竖槽只有一两格宽，让主 TNT 在卡片行间的横段爆炸，给烟圈留出空间。
    const open = slots.filter(c => this.dist[c] === 1 && this.path[this.near[c]].y === crossing &&
      Math.abs(Math.floor(c / cols) - crossing) === 1 && c % cols >= 2 && c % cols < cols - 2);
    const besideTarget = placed[COMPONENTS.indexOf('target')] - 1;
    const slot = [besideTarget, placed[tntIndex]].find(c => open.includes(c)) ?? open[Math.floor(open.length / 2)];
    if (slot !== undefined && slot !== placed[tntIndex]) {
      const other = placed.indexOf(slot);
      if (other !== -1) placed[other] = placed[tntIndex];
      placed[tntIndex] = slot;
    }
    placed.forEach((c, j) => {
      if (c === undefined) return;
      this.kind[c] = K_BAND;
      this.comp[c] = j;
      const p = this.path[this.near[c]];
      const x = c % cols;
      const y = (c - x) / cols;
      this.nearDir[c] = dirCode({ x: p.x - x, y: p.y - y });
    });

    // 支路上的元件接回主线。
    for (const c of slots) {
      if (this.kind[c] !== K_BAND) continue;
      let wire = c;
      while (this.dist[wire] > 1) {
        const next = [wire - cols, wire + cols, wire - 1, wire + 1].find(other =>
          this.dist[other] === this.dist[wire] - 1 && Math.abs(other % cols - wire % cols) <= 1);
        if (next === undefined || this.kind[next] !== K_WALL) break;
        this.kind[next] = K_WIRE;
        wire = next;
      }
    }

    // 其余格子：红石线网格 + 交叉点红石灯 + 零散元件 + 石砖墙
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = idx(x, y);
        this.seed[c] = hash3(x, y, 7);
        const h = hash3(x, y, 19);
        this.wallTex[c] = h < 0.68 ? 0 : h < 0.84 ? 1 : h < 0.96 ? 2 : 3;
        if (this.kind[c] !== K_WALL) continue;
        const lx = x % 6 === 2;
        const ly = y % 5 === 2;
        if (lx && ly) this.kind[c] = K_LAMP;
        else if (lx || ly) this.kind[c] = K_WIRE;
        else if (hash3(x, y, 23) < 0.09) {
          this.kind[c] = K_DECO;
          this.comp[c] = DECO_IDX[Math.floor(hash3(x, y, 29) * DECO_IDX.length)];
        }
      }
    }

    for (let c = 0; c < n; c++) {
      if (this.comp[c] !== tntIndex) continue;
      const main = this.kind[c] === K_BAND;
      const source = c === branch ? contact : c;
      // 推头伸完时底座还在跟进，支路则等相邻红石线真正亮起。
      const trigger = main ? this.near[c] - 0.55 : this.powerAt(source);
      this.tnt.push(new TntBlock(c % cols, Math.floor(c / cols), trigger, main || c === branch));
      if (main || c === branch) this.tntStops[main ? 0 : 1] = this.clock[Math.ceil(trigger)];
    }
    this.glass = new GlassPane(this.viewW, this.wrapper.clientHeight, cell, this.tnt);

    // 红石粉连接方向（上1 右2 下4 左8）
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = idx(x, y);
        const k = this.kind[c];
        if (k !== K_PATH && k !== K_WIRE && k !== K_CHUTE) continue;
        let m = 0;
        DIR_VECTORS.forEach(([ox, oy], d) => {
          const bit = 1 << d;
          const nx = x + ox;
          const ny = y + oy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) {
            if ((k === K_CHUTE && bit === 4) || k === K_WIRE) m |= bit;
            return;
          }
          const nc = idx(nx, ny);
          const nk = this.kind[nc];
          if (k === K_PATH) {
            if (nk === K_PATH && Math.abs(this.pathAt[nc] - this.pathAt[c]) === 1) m |= bit;
            else if (nk === K_CHUTE || nk === K_WIRE || nc === branch) m |= bit;
          } else if (k === K_CHUTE) {
            if (bit === 1 || bit === 4) m |= bit;
          } else if (nk === K_WIRE || nk === K_LAMP || nk === K_BAND || nk === K_PATH || nk === K_DECO) {
            m |= bit;
          }
        });
        this.conn[c] = m;
      }
    }
  }

  protected draw(time: number, dt: number, d: number): void {
    const L = this.path.length;
    if (L < 2) return;
    const C = this.cell;
    const y = this.scanY;
    const rebuilt = this.position < 0;
    let step = 0;
    while (step < L - 2 && this.clock[step + 1] < y) step++;
    this.target = step + clamp((y - this.clock[step]) / (this.clock[step + 1] - this.clock[step]), 0, 1);
    if (this.position < 0 || Math.abs(this.target - this.position) > 7 || y >= this.wrapper.clientHeight) {
      this.position = this.target;
    } else {
      this.position += (this.target - this.position) * (1 - Math.exp(-dt * 17));
      if (!this.isSettling()) this.position = this.target;
    }
    const k = Math.floor(this.position);
    const f = this.position - k;
    const started = this.position > 0;
    const done = k >= L - 1;
    const wallA = 0.24 + 0.04 * d;
    const compA = 0.91;
    const glowMul = 1 - 0.13 * d;
    const [r0, r1] = this.rowRange();
    const glows: Glow[] = [];
    const cellPower = (i: number): number => (started && this.powerAt(i) <= this.position ? Math.max(0, 15 - this.dist[i]) : 0);

    for (let cy = r0; cy <= r1; cy++) {
      for (let cx = 0; cx < this.cols; cx++) {
        const i = cy * this.cols + cx;
        const kd = this.kind[i];
        const wx = cx * C + C / 2;
        const wy = cy * C + C / 2;
        if (kd !== K_PATH && kd !== K_LAMP) this.tile(WALL_TEX[this.wallTex[i]], cx, cy, wallA);

        switch (kd) {
          case K_PATH: {
            const pi = this.pathAt[i];
            this.tile('smoothStone', cx, cy, 0.57);
            const pw = started && pi <= k ? this.power[pi] : 0;
            if (this.repeater[pi]) {
              this.tileAt(pw ? 'repeaterOn' : 'repeaterOff', wx, wy, compA, this.dirs[pi]?.y ? Math.PI / 2 : 0);
              if (pw) glows.push([this.redGlow, wx, wy, C * 0.9, 0.34 * glowMul]);
            } else {
              this.dust(cx, cy, pw, this.conn[i], compA);
              if (pw) glows.push([this.redGlow, wx, wy, C * 0.75, (0.1 + (0.22 * pw) / 15) * glowMul]);
            }
            break;
          }
          case K_WIRE: {
            const pw = cellPower(i);
            this.dust(cx, cy, pw, this.conn[i], pw ? 0.63 : 0.52);
            if (pw > 6) glows.push([this.redGlow, wx, wy, C * 0.6, ((0.1 * pw) / 15) * glowMul]);
            break;
          }
          case K_LAMP: {
            const on = cellPower(i) > 0;
            this.tile(on ? 'lampOn' : 'lampOff', cx, cy, on ? 0.77 : 0.62);
            if (on) glows.push([this.warmGlow, wx, wy, C * 1.4, 0.36 * glowMul]);
            break;
          }
          case K_BAND:
          case K_DECO: {
            const c = COMPONENTS[this.comp[i]];
            if (c === 'tnt') break;
            const active = kd === K_BAND ? started && this.near[i] <= k : cellPower(i) > 0;
            const fresh = kd === K_BAND && active && k - this.near[i] < 3;
            this.drawComp(c, active, i, cx, cy, time, fresh ? 0.98 : kd === K_BAND ? 0.74 : 0.48, glowMul, glows);
            break;
          }
          case K_LEVER:
            this.tile(started ? 'leverOn' : 'leverOff', cx, cy, compA);
            break;
          case K_CHUTE:
            this.dust(cx, cy, done ? 15 : 0, this.conn[i] || 5, compA);
            if (done) glows.push([this.redGlow, wx, wy, C * 0.8, 0.32 * glowMul]);
            break;
          default:
            break;
        }
      }
    }

    this.flushGlows(glows);
    this.drawCarrier(k, f, done, 1, glowMul, time);
    // 先画完整墙面，再叠加跨格粒子，避免被下一行方块盖掉。
    for (const block of this.tnt) {
      block.update(this.position, time, rebuilt);
      if (block.y >= r0 - 4 && block.y <= r1 + 4) {
        block.draw(this.ctx, this.tex, C, this.offsetY, time);
      }
    }
    this.glass?.draw(this.ctx, this.offsetY, time);
  }

  private drawComp(
    c: Comp,
    on: boolean,
    i: number,
    cx: number,
    cy: number,
    time: number,
    alpha: number,
    glowMul: number,
    glows: Glow[]
  ): void {
    const C = this.cell;
    const u = C / 16;
    const ctx = this.ctx;
    const wx = cx * C + C / 2;
    const wy = cy * C + C / 2;
    const sy = wy - this.offsetY;
    const isBand = this.kind[i] === K_BAND;
    const angle = ROTATING.has(c) && isBand ? DIR_ANGLES[this.nearDir[i]] : 0;
    this.tileAt(compTexture(c, on), wx, wy, alpha, angle);
    if (!on) return;
    const seed = this.seed[i];

    switch (c) {
      case 'redstoneTorch':
      case 'repeater':
      case 'comparator':
      case 'redstoneOre':
      case 'poweredRail':
      case 'detectorRail':
      case 'activatorRail':
      case 'observer':
        glows.push([this.redGlow, wx, wy, C * 0.85, 0.28 * glowMul]);
        break;
      case 'lamp':
      case 'copperBulb':
      case 'crafter':
        glows.push([this.warmGlow, wx, wy, C * 1.3, 0.34 * glowMul]);
        break;
      case 'daylightDetector':
        glows.push([this.tealGlow, wx, wy + C * 0.2, C * 0.8, 0.16 * glowMul]);
        break;
      case 'calibrated':
      case 'sculkSensor':
      case 'target': {
        // 循声波纹 / 标靶受击波纹
        const ph = (time * 0.75 + seed) % 1;
        ctx.globalAlpha = (1 - ph) * 0.7 * alpha;
        ctx.strokeStyle = c !== 'target' ? '#5ef4e4' : '#ff5a4a';
        ctx.lineWidth = 1.2 * u;
        ctx.beginPath();
        ctx.arc(wx, sy, C * (0.25 + ph * 0.75), 0, Math.PI * 2);
        ctx.stroke();
        if (c !== 'target') glows.push([this.tealGlow, wx, wy, C, 0.22 * glowMul]);
        break;
      }
      case 'jukebox':
      case 'noteBlock': {
        // 音符盒飘出彩色音符
        const ph = (time * 0.6 + seed) % 1;
        ctx.globalAlpha = (1 - ph) * alpha;
        ctx.fillStyle = `hsl(${Math.round((seed * 360 + time * 50) % 360)}, 85%, 62%)`;
        const nx = wx + Math.sin(ph * 6 + seed * 10) * u * 2;
        const ny = sy - C * 0.45 - ph * C * 0.9;
        ctx.fillRect(nx, ny - 4 * u, u, 4 * u);
        ctx.fillRect(nx - 2 * u, ny - u, 3 * u, 2 * u);
        ctx.fillRect(nx + u, ny - 4 * u, 2 * u, u);
        break;
      }
      case 'dispenser':
      case 'dropper': {
        // 发射器 / 投掷器朝轨道吐出物品
        const ph = (time * 0.9 + seed) % 1;
        const [vx, vy] = isBand ? DIR_VECTORS[this.nearDir[i]] : DIR_VECTORS[0];
        ctx.globalAlpha = (1 - ph) * alpha;
        ctx.fillStyle = c === 'dispenser' ? '#f2cc45' : '#e8e2d8';
        ctx.fillRect(wx + vx * ph * C * 0.9 - u, sy + vy * ph * C * 0.9 - u, 2 * u, 2 * u);
        break;
      }
      case 'lightningRod':
        if ((time * 0.5 + seed) % 1 < 0.06) glows.push([this.tealGlow, wx, wy - C * 0.4, C * 0.7, 0.6]);
        break;
      default:
        break;
    }
  }

  /** 观察者触发黏性活塞，推头先伸出，底座再跟进一格 */
  private drawCarrier(k: number, f: number, done: boolean, alpha: number, glowMul: number, time: number): void {
    const C = this.cell;
    const u = C / 16;
    const ctx = this.ctx;
    const dir = this.dirs[Math.min(k, this.dirs.length - 1)] ?? { x: 1, y: 0 };
    const push = done ? 0 : smoothstep(f / 0.42);
    const follow = done ? 0 : smoothstep((f - 0.45) / 0.42);
    const p = this.path[k];
    const bx = (p.x + dir.x * push) * C + C / 2;
    const by = (p.y + dir.y * push) * C + C / 2;
    const qx = (p.x - dir.x + dir.x * follow) * C + C / 2;
    const qy = (p.y - dir.y + dir.y * follow) * C + C / 2;
    const angle = DIR_ANGLES[dirCode(dir)];

    const screenY = by - this.offsetY;
    if (screenY < -3 * C || screenY > this.viewH + 3 * C) return;

    // 一格宽的推杆始终在卡片之间。
    this.flushGlows([[this.redGlow, bx, by, C * 2.4, 0.85]]);
    ctx.globalAlpha = 0.84;
    ctx.fillStyle = '#120c12';
    ctx.fillRect(Math.min(qx - dir.x * C, bx) - C / 2 - u, Math.min(qy - dir.y * C, by) - this.offsetY - C / 2 - u,
      Math.abs(bx - qx + dir.x * C) + C + 2 * u, Math.abs(by - qy + dir.y * C) + C + 2 * u);
    const obsOn = !done && f > 0.45 && f < 0.66;
    this.tileAt(obsOn ? 'observerBackOn' : 'observerBack', qx - dir.x * C, qy - dir.y * C, alpha, angle);

    const D = Math.hypot(bx - qx, by - qy);
    if (D <= C + 0.5) {
      this.tileAt('pistonSticky', qx, qy, alpha, angle);
    } else {
      this.tileAt('pistonStickyExt', qx, qy, alpha, angle);
      ctx.save();
      ctx.translate(qx, qy - this.offsetY);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      const plateTop = -(D - C / 2);
      const rodH = Math.max(0, -C / 2 - (plateTop + 4 * u));
      ctx.fillStyle = '#a27d4b';
      ctx.fillRect(-2 * u, plateTop + 4 * u, 4 * u, rodH);
      ctx.fillStyle = '#c29a62';
      ctx.fillRect(-2 * u, plateTop + 4 * u, u, rodH);
      ctx.drawImage(this.tex.pistonHeadSticky, -C / 2, plateTop, C, C);
      ctx.restore();
    }

    if (obsOn) this.flushGlows([[this.redGlow, qx - dir.x * C, qy - dir.y * C, C * 0.7, 0.4 * glowMul]]);
    this.flushGlows([[this.redGlow, bx, by, C * 2.2, 0.38 + 0.3 * glowMul]]);
    this.tileAt('redstoneBlock', bx, by, 1);
    ctx.fillStyle = '#ff7258';
    ctx.globalAlpha = 0.9;
    ctx.fillRect(bx - C / 2, screenY - C / 2, C, u);
    for (let n = 0; n < 10; n++) {
      const a = (time * 1.4 + n * 0.39) % 1;
      ctx.globalAlpha = 1 - a;
      ctx.fillStyle = n % 3 ? '#ff2a13' : '#ffb09b';
      ctx.fillRect(bx + Math.cos(n * 4) * (0.5 + a * 0.38) * C, screenY + (Math.sin(n * 4) * 0.6 - a * 0.5) * C, 1.5 * u, 1.5 * u);
    }
  }
}

/* =====================================================================
 * Y=-16 深板岩矿道
 * ===================================================================*/

const SOLIDS = ['deepslate', 'cobbledDeepslate', 'tuff', ...ORE_KEYS.map((key) => `ore_${key}`), ...RAW_KEYS];
const S_DEEP = 0;
const S_COBBLED = 1;
const S_TUFF = 2;
const S_ORE = 3;
const S_RAW = 3 + ORE_KEYS.length;
const SP_CHUTE = 1;
const SP_LAMP = 2;
const SP_HOPPER = 3;

interface Hole {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  pathIdx: number;
  ores: [string, string];
  raw: number;
}
class MineTunnel extends MachineLayer {
  private solid = new Uint8Array(0);
  private solidTex = new Uint8Array(0);
  private special = new Uint8Array(0);
  private torch = new Uint8Array(0);
  private supports = new Uint8Array(0);
  private rail: Pt[] = [];
  private pts: Pt[] = [];
  private cum: number[] = [];
  private travel: number[] = [];
  private railKind = new Uint8Array(0);
  private holes: Hole[] = [];
  private cartS = 0;
  private lastCartS = 0;
  private cartTarget = 0;
  private readonly warmGlow = makeGlow(255, 186, 90);
  private readonly redGlow = makeGlow(255, 50, 30);
  private readonly whiteGlow = makeGlow(255, 236, 200);

  isSettling(): boolean {
    return Math.abs(this.cartTarget - this.cartS) > 0.5;
  }

  protected build(): void {
    const { cols, rows, cell } = this;
    const n = cols * rows;
    this.solid = new Uint8Array(n).fill(1);
    this.solidTex = new Uint8Array(n);
    this.special = new Uint8Array(n);
    this.torch = new Uint8Array(n);
    this.supports = new Uint8Array(n);
    this.rail = [];
    this.holes = [];
    this.pts = [];
    this.cum = [];
    this.travel = [];
    if (cols < 9 || rows < 9) return;

    const idx = (x: number, y: number): number => y * cols + x;
    const inb = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < cols && y < rows;

    const items = Array.from(this.section.querySelectorAll<HTMLElement>('.tl-item'), (el) => localBox(el, this.section));
    if (items.length < 4) return;

    // 避开两组日志卡片，第四条日志上方的间隔是横穿两侧的主矿道。
    const start = { x: shaftX(this.viewW, cell), y: 3 };
    const mid = Math.floor((items[2].bottom + items[3].y) / (2 * cell));
    const endY = rows - 3;
    const farRight = start.x;
    const nearRight = Math.min(start.x - 2, Math.ceil(items[0].right / cell) + (cell >= 32 ? 1 : 0));
    const nearLeft = Math.max(4, Math.floor(items[3].x / cell) - (cell >= 32 ? 2 : 1));
    const stops: Pt[] = [start];
    const descend = (bottom: number, inner: number, outer: number): void => {
      const top = stops[stops.length - 1].y;
      const span = Math.abs(outer - inner);
      const pairs = Math.max(1, Math.round((bottom - top) / clamp(2 * span, 6, 16)));
      for (let j = 1; j <= pairs * 2; j++) {
        stops.push({ x: j % 2 ? inner : outer, y: top + Math.round((bottom - top) * j / (2 * pairs)) });
      }
    };
    descend(mid - 2, nearRight, farRight);
    const crossing = stops.length;
    stops.push({ x: 2, y: mid + 1 });
    descend(endY, nearLeft, 2);

    // 滚动时间按各洞口的实际高度分配。给长横段留足行程，进出洞口各有一小段平轨。
    const times = stops.map(point => (point.y + 0.8) * cell);
    times[crossing - 1] -= cell;
    times[crossing] += cell;
    this.rail.push(start);
    this.travel.push(times[0]);
    const turns = [0];
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1], b = stops[i];
      const count = Math.max(Math.abs(b.x - a.x), b.y - a.y, 2);
      const flat = count < 6 ? 0 : Math.min(0.15, 1 / count);
      const entry = i === 1 ? 1 / count : flat;
      const exit = i === stops.length - 1 ? 1 / count : flat;
      for (let step = 1; step <= count; step++) {
        const t = step / count;
        const v = clamp((t - entry) / (1 - entry - exit), 0, 1);
        const y = a.y + (b.y - a.y) * (0.8 * v + 0.2 * smoothstep(v));
        this.rail.push({ x: a.x + (b.x - a.x) * t, y });
        this.travel.push(times[i - 1] + (times[i] - times[i - 1]) * t);
      }
      turns.push(this.rail.length - 1);
    }

    // 每个洞口都有主矿脉、伴生矿和一簇粗矿块。窄屏上合并相邻的小洞。
    const veins: [string, string][] = [
      ['copper', 'iron'], ['gold', 'coal'], ['lapis', 'redstone'],
      ['iron', 'gold'], ['emerald', 'copper'], ['diamond', 'lapis'],
    ];
    turns.forEach((pi, j) => {
      if (turns.length > 8 && j % 2 && j < turns.length - 1 && j !== crossing) return;
      const p = this.rail[pi];
      const rx = clamp(cols * 0.12, 1.85, 4.3);
      const ry = 2.15 + hash3(j, 3, 91) * 0.58;
      const hx = p.x + (p.x < cols / 2 ? 1 : -1) * rx * 0.35;
      const hy = p.y - 1;
      for (let y = Math.floor(hy - ry - 1); y <= p.y; y++) {
        for (let x = Math.floor(hx - rx - 1); x <= Math.ceil(hx + rx + 1); x++) {
          if (!inb(x, y) || y < 1) continue;
          const edge = 0.9 + hash3(x, y, 31) * 0.32;
          if (((x - hx) / rx) ** 2 + ((y - hy) / ry) ** 2 <= edge) this.solid[idx(x, y)] = 0;
        }
      }
      const type = j === turns.length - 1 ? veins.length - 1 : this.holes.length % veins.length;
      this.holes.push({ cx: hx, cy: hy, rx, ry, pathIdx: pi, ores: veins[type], raw: [2, 1, 0][type % 3] });
    });

    // 沿斜坡采样凿除岩体，确保弯道、车顶与车轮都有空间。
    this.rail.forEach((p, i) => {
      const prev = this.rail[i - 1] ?? p;
      for (let k = 0; k <= 4; k++) {
        const x = Math.round(prev.x + (p.x - prev.x) * k / 4);
        const y = Math.ceil(prev.y + (p.y - prev.y) * k / 4);
        for (let dy = 0; dy <= 2; dy++) if (inb(x, y - dy)) this.solid[idx(x, y - dy)] = 0;
      }
    });

    // 洞壁火把
    for (const h of this.holes) {
      for (const side of [-1, 1]) {
        const tx = Math.round(h.cx + side * h.rx * 0.62);
        const ty = Math.round(h.cy - h.ry * 0.3);
        if (inb(tx, ty) && !this.solid[idx(tx, ty)]) this.torch[idx(tx, ty)] = 1;
      }
    }

    // 木梁卡在洞顶，立柱一直延伸到地面。
    for (const h of this.holes) {
      const left = Math.round(h.cx - 0.75 * h.rx);
      const right = Math.round(h.cx + 0.75 * h.rx);
      const top = Math.max(1, Math.floor(h.cy - h.ry * 0.65));
      for (let x = left; x <= right; x++) {
        if (!inb(x, top)) continue;
        const column = x === left || x === right;
        for (let y = top; y <= Math.min(rows - 1, h.cy + 3); y++) {
          const i = idx(x, y);
          if (this.solid[i]) {
            if (y > top) break;
            continue;
          }
          if (y === top) this.supports[i] = column ? 6 : 1;
          else if (column) this.supports[i] = 2;
        }
      }
      // 洞底矿堆，给轨道本身留出净空。
      const floor = this.rail[h.pathIdx].y;
      const edge = Math.round(h.cx < cols / 2 ? left : right);
      if (inb(edge, floor) && Math.abs(edge - this.rail[h.pathIdx].x) >= 2) {
        this.supports[idx(edge, floor)] = 3 + h.raw;
      }
    }

    // 从 Y=16 落下来的红石竖井 + 终点红石灯与漏斗
    for (let y = 0; y < start.y; y++) {
      const c = idx(start.x, y);
      this.solid[c] = 1;
      this.special[c] = SP_CHUTE;
    }
    const end = stops[stops.length - 1];
    if (inb(end.x - 1, end.y)) {
      const c = idx(end.x - 1, end.y);
      this.solid[c] = 1;
      this.special[c] = SP_LAMP;
    }
    if (inb(end.x, end.y + 1)) {
      const c = idx(end.x, end.y + 1);
      this.solid[c] = 1;
      this.special[c] = SP_HOPPER;
    }

    // 岩体材质：洞壁塞满矿石与粗矿块，远处是深板岩 / 凝灰岩 / 零星矿石
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = idx(x, y);
        if (!this.solid[i]) continue;
        const h = hash3(x, y, 95);
        const h2 = hash3(x, y, 96);
        const adjAir = DIR_VECTORS.some(([ox, oy]) => inb(x + ox, y + oy) && !this.solid[idx(x + ox, y + oy)]);
        let hole: Hole | null = null;
        for (const ho of this.holes) {
          if (((x - ho.cx) / (ho.rx + 1.6)) ** 2 + ((y - ho.cy) / (ho.ry + 1.6)) ** 2 <= 1) {
            hole = ho;
            break;
          }
        }
        let s = S_DEEP;
        if (hole && adjAir) {
          s = h < 0.5 ? S_ORE + ORE_KEYS.indexOf(hole.ores[h2 < 0.6 ? 0 : 1]) : h < 0.68 ? S_RAW + hole.raw : S_COBBLED;
        } else if (hole) {
          s = h < 0.18 ? S_ORE + ORE_KEYS.indexOf(hole.ores[0]) : h < 0.4 ? S_COBBLED : S_DEEP;
        } else if (adjAir) {
          s = h < 0.08 ? S_ORE + Math.floor(h2 * ORE_KEYS.length) : h < 0.42 ? S_COBBLED : S_DEEP;
        } else {
          const tuff = Math.sin(x * 0.45 + 1.3) * Math.cos(y * 0.38 + 0.7) > 0.55;
          s = tuff ? S_TUFF : h < 0.035 ? S_ORE + Math.floor(h2 * ORE_KEYS.length) : S_DEEP;
        }
        this.solidTex[i] = s;
      }
    }

    // 铁轨折线（铁轨顶面比地面高 3 像素）
    const lift = (cell * 3) / 16;
    this.pts = this.rail.map((p) => ({
      x: (p.x + 0.5) * cell,
      y: (p.y + 1) * cell - lift,
    }));
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) {
      this.cum.push(this.cum[i - 1] + Math.hypot(this.pts[i].x - this.pts[i - 1].x, this.pts[i].y - this.pts[i - 1].y));
    }

    // 0 普通铁轨 / 1 动力铁轨 / 2 探测铁轨 / 3 激活铁轨
    const L = this.rail.length;
    this.railKind = new Uint8Array(L);
    for (let i = 0; i < L; i++) this.railKind[i] = i >= L - 2 ? 3 : i % 6 === 0 || i < 2 ? 1 : 0;
    for (const h of this.holes.slice(1, -1)) this.railKind[h.pathIdx] = 2;
    this.cartS = -1;
    this.lastCartS = this.cartS;
  }

  protected draw(time: number, dt: number, d: number): void {
    if (this.pts.length < 2) return;
    const C = this.cell;
    const u = C / 16;
    const ctx = this.ctx;
    const off = this.offsetY;
    const y = this.scanY;
    const activated = y >= 0;
    let step = 0;
    while (step < this.travel.length - 2 && this.travel[step + 1] < y) step++;
    const progress = clamp((y - this.travel[step]) / (this.travel[step + 1] - this.travel[step]), 0, 1);
    this.cartTarget = this.cum[step] + (this.cum[step + 1] - this.cum[step]) * progress;
    if (!activated || this.cartS < 0 || Math.abs(this.cartS - this.cartTarget) > C * 9) {
      this.cartS = this.lastCartS = this.cartTarget;
    } else {
      this.cartS += (this.cartTarget - this.cartS) * (1 - Math.exp(-dt * 14));
    }
    if (!this.isSettling()) this.cartS = this.cartTarget;
    const speed = Math.abs(this.cartS - this.lastCartS) / Math.max(dt, 0.001);
    this.lastCartS = this.cartS;

    let seg = 0;
    while (seg < this.cum.length - 2 && this.cum[seg + 1] < this.cartS) seg++;
    const segLen = this.cum[seg + 1] - this.cum[seg] || 1;
    const tt = clamp((this.cartS - this.cum[seg]) / segLen, 0, 1);
    const A = this.pts[seg];
    const B = this.pts[seg + 1];
    const cartX = A.x + (B.x - A.x) * tt;
    const cartY = A.y + (B.y - A.y) * tt;
    const cartIdx = seg + tt;
    const leftward = B.x < A.x;
    const slope = (i: number): number => {
      if (i < 0 || i + 1 >= this.pts.length) return 0;
      const a = this.pts[i], b = this.pts[i + 1];
      return Math.atan((b.y - a.y) / (b.x - a.x));
    };
    const pitch = slope(seg);
    const angle = tt < 0.5
      ? pitch + (slope(seg - 1) - pitch) * (0.5 - tt)
      : pitch + (slope(seg + 1) - pitch) * (tt - 0.5);
    const ccx = cartX / C;
    const ccy = cartY / C;
    const arrived = activated && cartIdx >= this.pts.length - 1.1;

    const solidA = 0.72 - 0.08 * d;
    const [r0, r1] = this.rowRange();
    const glows: Glow[] = [];

    for (let cy = r0; cy <= r1; cy++) {
      for (let cx = 0; cx < this.cols; cx++) {
        const i = cy * this.cols + cx;
        const wx = cx * C + C / 2;
        const wy = cy * C + C / 2;
        if (this.solid[i]) {
          const sp = this.special[i];
          if (sp === SP_LAMP) {
            this.tile(arrived ? 'lampOn' : 'lampOff', cx, cy, 0.96);
            if (arrived) glows.push([this.warmGlow, wx, wy, C * 1.6, 0.5]);
            continue;
          }
          const ore = this.solidTex[i] >= S_ORE;
          const rock = this.solidTex[i] === S_DEEP ? 'rock' + Math.floor(hash3(cx, cy, 9) * 4) : SOLIDS[this.solidTex[i]];
          if (sp === SP_CHUTE) this.tile('smoothStone', cx, cy, 0.54);
          else this.tile(rock, cx, cy, ore ? 0.98 : solidA);
          if (sp === SP_CHUTE) {
            const live = y >= (cy + 0.5) * C;
            this.dust(cx, cy, live ? 15 : 0, 5, 0.95);
            if (live) glows.push([this.redGlow, wx, wy, C * 0.8, 0.3]);
          } else if (sp === SP_HOPPER) {
            this.tile('hopper', cx, cy, 0.95);
          } else if (activated && this.solidTex[i] >= S_ORE && this.solidTex[i] < S_RAW) {
            // 矿车经过时洞壁矿石闪光
            const dd = Math.hypot(cx + 0.5 - ccx, cy + 0.5 - ccy);
            if (dd < 3.4) {
              const tw = (time * 2.2 + hash3(cx, cy, 8)) % 1;
              if (tw < 0.5) {
                ctx.globalAlpha = Math.sin(tw * Math.PI * 2) * 0.9;
                ctx.fillStyle = '#ffffff';
                const sx = cx * C + (3 + hash3(cx, cy, 5) * 10) * u;
                const sy = cy * C - off + (3 + hash3(cx, cy, 6) * 10) * u;
                ctx.fillRect(sx - u, sy, 3 * u, u);
                ctx.fillRect(sx, sy - u, u, 3 * u);
              }
            }
          }
        } else {
          this.tile('caveAir', cx, cy, 1);
          // 洞顶阴影与岩壁高光分开，避免隧道看起来像画在石头上的线。
          ctx.fillStyle = '#00030a';
          ctx.globalAlpha = 0.52;
          if (cy > 0 && this.solid[i - this.cols]) ctx.fillRect(cx * C, cy * C - off, C, 4 * u);
          if (cx > 0 && this.solid[i - 1]) ctx.fillRect(cx * C, cy * C - off, 3 * u, C);
          const support = this.supports[i];
          if (support === 2 || support === 6) this.tile('beam', cx, cy, 0.78);
          if (support === 1 || support === 6) this.tile('mineSupport', cx, cy, 0.90);
          if (support >= 3 && support < 6) this.tile(RAW_KEYS[support - 3], cx, cy, 0.85);
          if (this.torch[i]) {
            this.tile('torch', cx, cy, 1);
            const near = Math.hypot(cx + 0.5 - ccx, cy + 0.5 - ccy) < 4.5 ? 0.25 : 0;
            const flicker = 0.9 + 0.1 * Math.sin(time * 9 + i);
            glows.push([this.warmGlow, wx, wy - C * 0.15, C * 1.9, (0.32 + near) * flicker]);
          }
        }
      }
    }

    const live = y >= 3 * C;
    this.drawRails(r0, r1, cartIdx, live, glows);
    glows.push([this.whiteGlow, cartX, cartY - C * 0.45, C * 2.3, live ? 0.44 : 0.12]);
    this.flushGlows(glows);

    // 矿车
    const screenY = cartY - off;
    if (screenY > -2 * C && screenY < this.viewH + 2 * C) {
      ctx.save();
      ctx.translate(cartX, screenY);
      ctx.rotate(angle);
      ctx.globalAlpha = 1;
      ctx.scale(1.32, 1.32);
      const top = -15 * u;
      // 到站时原矿落进车斗，上滚时按相同的位置逐站撤回。
      const passed = live ? this.holes.slice(0, -1).filter(h => cartIdx >= h.pathIdx) : [];
      passed.slice(-5).forEach((h, j) => {
        const drop = 1 - smoothstep((cartIdx - h.pathIdx) * 2);
        const dx = [-6, 1, -2, -5, 2][j] * u;
        const dy = top + (1 - Math.floor(j / 2) * 1.6 - drop * 6) * u;
        ctx.globalAlpha = 1 - drop;
        ctx.drawImage(this.tex[RAW_KEYS[h.raw]], dx, dy, 5 * u, 5 * u);
        ctx.fillStyle = ORE_COLORS[h.ores[0]][0];
        ctx.fillRect(dx + u, dy + u, 2 * u, u);
      });
      ctx.globalAlpha = 1;
      ctx.drawImage(this.tex.minecart, -C / 2, top, C, C);
      ctx.restore();

      // 车轮火花
      if (time && speed > C * 1.2) {
        ctx.fillStyle = '#ffb347';
        for (let s = 0; s < 4; s++) {
          const r = hash3(Math.floor(time * 30), s, 11);
          ctx.globalAlpha = 0.9 - r * 0.5;
          ctx.fillRect(cartX + (leftward ? 1 : -1) * (C * 0.35 + r * C * 0.4), screenY - r * u * 3, u, u);
        }
      }
    }
  }

  private drawRails(r0: number, r1: number, cartIdx: number, activated: boolean, glows: Glow[]): void {
    const C = this.cell;
    const u = C / 16;
    const ctx = this.ctx;
    const off = this.offsetY;
    const yMin = (r0 - 1) * C;
    const yMax = (r1 + 2) * C;
    ctx.lineCap = 'square';
    // 发车和卸货站各补半格平轨，支撑停靠时的两只车轮。
    for (const [i, dx] of [[0, 1], [this.pts.length - 1, -1]]) {
      const a = this.pts[i];
      const b = { x: a.x + dx * C * 0.5, y: a.y };
      this.line(a, b, 2.2 * u, '#624024', 2 * u);
      this.line(a, b, 1.3 * u, i === 0 ? '#f2cc45' : '#c4c4c4', 0);
      if (activated && cartIdx >= i - 1) this.line(a, b, u, '#ff3622', 2 * u);
    }
    for (let i = 0; i < this.pts.length - 1; i++) {
      const a = this.pts[i];
      const b = this.pts[i + 1];
      if (Math.max(a.y, b.y) < yMin || Math.min(a.y, b.y) > yMax) continue;
      const kind = this.railKind[i];

      // 枕木
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const ties = Math.max(1, Math.round(len / (C / 3)));
      ctx.globalAlpha = 1;
      ctx.fillStyle = kind === 3 ? '#6e2a1e' : '#6b4c2a';
      for (let s = 0; s < ties; s++) {
        const t = (s + 0.5) / ties;
        ctx.fillRect(a.x + (b.x - a.x) * t - 1.5 * u, a.y + (b.y - a.y) * t - off + 0.5 * u, 3 * u, 2.6 * u);
      }

      this.line(a, b, 1.1 * u, '#644523', 3.1 * u);
      // 铁轨
      const powered = kind === 1;
      const lit = activated && cartIdx >= i - 2;
      this.line(a, b, 1.15 * u, powered ? '#9c7a14' : '#666666', 1.1 * u);
      this.line(a, b, 1.25 * u, powered ? '#f2cc45' : '#c4c4c4', 0);
      if (powered || kind === 3) {
        this.line(a, b, 0.9 * u, lit ? (powered ? '#ff3b2a' : '#ff6a3a') : '#4e140c', 2.4 * u);
        if (lit) glows.push([this.redGlow, (a.x + b.x) / 2, (a.y + b.y) / 2, C * 0.55, 0.16]);
      }
      if (kind === 2) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const on = activated && Math.abs(cartIdx - i) < 0.9;
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#9a9a9a';
        ctx.fillRect(mx - 3 * u, my - off - 1.2 * u, 6 * u, u);
        ctx.fillStyle = on ? '#ff3b2a' : '#5a1a12';
        ctx.fillRect(mx - u, my - off - 2.2 * u, 2 * u, u);
        if (on) glows.push([this.redGlow, mx, my, C * 0.8, 0.4]);
      }
    }
  }

  private line(a: Pt, b: Pt, width: number, color: string, dy: number): void {
    const ctx = this.ctx;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - this.offsetY + dy);
    ctx.lineTo(b.x, b.y - this.offsetY + dy);
    ctx.stroke();
  }
}

/* =====================================================================
 * 调度：滚动时逐帧，停止滚动后限频播放环境动画，离开两段即暂停。
 * ===================================================================*/

// 同一条扫描线跨过地层接缝时，红石块到位，矿道逐格送电。
export function initStrataMachines(readProbe = () => window.innerHeight * 0.53) {
  const recipes = document.getElementById('recipes');
  const timeline = document.getElementById('timeline');
  if (!recipes || !timeline) return;

  const pick = (sec: HTMLElement): [HTMLElement, HTMLCanvasElement] | null => {
    const wrap = sec.querySelector<HTMLElement>('.machine-layer');
    const canvas = wrap?.querySelector<HTMLCanvasElement>('canvas');
    return wrap && canvas ? [wrap, canvas] : null;
  };
  const a = pick(recipes);
  const b = pick(timeline);
  if (!a || !b) return;

  const wall = new RedstoneWall(recipes, a[0], a[1]);
  const mine = new MineTunnel(timeline, b[0], b[1]);
  const layers: MachineLayer[] = [wall, mine];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let frame = 0;
  let idleTimer = 0;
  const invalidate = (): void => {
    window.clearTimeout(idleTimer);
    if (!frame && layers.some(l => l.visible)) frame = requestAnimationFrame(render);
  };
  function render(now: number): void {
    frame = 0;
    const daylight = readDaylight();
    const probe = readProbe();
    for (const layer of layers) {
      if (layer.visible) layer.render(reduceMotion.matches ? 0 : now / 1000, daylight, probe);
    }
    if ((mine.visible && mine.isSettling()) || (wall.visible && (wall.isSettling() || wall.hasBurst()))) invalidate();
    else if (!reduceMotion.matches && layers.some(l => l.visible)) idleTimer = window.setTimeout(invalidate, 46);
  }
  reduceMotion.addEventListener('change', invalidate);
  let resizeTimer = 0;

  const resizeAll = (): void => {
    layers.forEach((l) => l.resize());
    invalidate();
  };
  const scheduleResize = (): void => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resizeAll, 160);
  };

  resizeAll();
  const ro = new ResizeObserver(scheduleResize);
  ro.observe(recipes);
  ro.observe(timeline);
  window.addEventListener('resize', scheduleResize);
  window.addEventListener('scroll', invalidate, { passive: true });

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        const layer = layers.find((l) => l.section === e.target);
        if (layer) layer.visible = e.isIntersecting;
      });
      document.body.classList.toggle('has-machine-view', layers.some(l => l.visible));
      invalidate();
    },
    { rootMargin: '160px 0px' }
  );
  io.observe(recipes);
  io.observe(timeline);
  return {
    tntStops: wall.tntStops,
    get playingTnt() { return wall.visible && wall.hasBurst(true); },
  };
}
