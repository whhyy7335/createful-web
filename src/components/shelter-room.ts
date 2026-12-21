import { clamp, smoothstep } from './machine-layer';
import { hash3, makeGlow, type TexMap } from './pixel-textures';
import { showAdvancement } from './toast';

const TAU = Math.PI * 2;
const HEIGHT = 64;
const FLOOR = 55;
const warm = makeGlow(255, 143, 33);
const aqua = makeGlow(24, 226, 210);
const magic = makeGlow(170, 62, 251);
const maintenanceLines = [
  'yifu喝下了一瓶迅捷药水',
  '理塘喝下了一瓶瞬间恢复药水',
  'why喝下了一瓶再生药水',
];

type Art = HTMLCanvasElement;
function surface() {
  const canvas = document.createElement('canvas');
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return ctx;
}

/** 房间按 64 像素高合成，横向随开窗宽度延展，确保家具比例不变。 */
export class ShelterRoom {
  readonly window: HTMLButtonElement;
  private readonly id: string;
  private readonly backdrop = surface();
  private readonly frame = surface();
  private ctx = this.frame;
  private width = 0;
  private mid = 0;
  private activeAt = -Infinity;
  private opened = false;
  private opens = 0;
  private lit = false;
  private hovering = false;
  private winter = false;
  private festive = false;

  setWinter(enabled: boolean, festive = false): void {
    this.winter = enabled;
    this.festive = enabled && festive;
  }

  constructor(readonly card: HTMLElement, private readonly tex: TexMap) {
    this.id = card.dataset.room!;
    this.window = card.querySelector<HTMLButtonElement>('.feature-card__window')!;
  }

  bind(invalidate: () => void, reduce: MediaQueryList): void {
    const buttons = this.card.querySelectorAll<HTMLButtonElement>('[data-interact]');
    const notify = (title: string, text: string, icon: string) => showAdvancement(title, text, icon, 'shelter');
    if (this.id === 'community') {
      for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) {
        this.window.addEventListener(event, () => {
          this.hovering = this.window.matches(':hover,:focus-visible');
          invalidate();
        });
      }
    }

    buttons.forEach(button => {
      if (this.id === 'community') button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        const now = performance.now() / 1000;
        if (this.id === 'perf' && now - this.activeAt < 1.5) return;
        if (this.id === 'community' && now - this.activeAt < .24) return;
        this.activeAt = now;
        this.lit = true;
        if (this.id === 'perf') {
          const intercepted = () => notify('反作弊系统已拦截', '可疑外挂无处遁形 · BGP 三线优化', '🛡️');
          if (reduce.matches) intercepted();
          else window.setTimeout(intercepted, 480);
        } else if (this.id === 'community') {
          this.opened = !this.opened;
          buttons.forEach(b => b.setAttribute('aria-pressed', String(this.opened)));
          const verb = this.opened ? '合上箱子' : '偷看没锁的箱子';
          this.card.querySelector('.feature-card__verb')!.textContent = verb;
          this.window.title = verb;
          this.window.setAttribute('aria-label', '没上锁的温馨木屋，' + verb);
          const lines = ['你打开了没锁的箱子，但什么也没拿', '箱子里的钻石安静地看着你', '面包还热着，留给晚归的朋友'];
          const winterLines = ['外面在下雪，箱子里的面包还是热的', '冬夜围炉中，顺手给晚归的朋友留了把火把', '雪落满屋顶了，箱子里的钻石安静地发着光'];
          const pool = this.winter ? winterLines : lines;
          notify('君子协定', this.opened ? pool[this.opens++ % pool.length] : '只是看看，顺手把箱子关好了', '📦');
        } else {
          const line = maintenanceLines[Math.floor(Math.random() * maintenanceLines.length)];
          notify('深夜维护中', line, '🧪');
        }
        invalidate();
      });
    });
  }

  energized(passed: boolean, above: boolean, time: number): boolean {
    if (above && time - this.activeAt > 1.5) this.lit = false;
    return !time || passed || this.lit;
  }

  get activated(): boolean { return this.lit; }

  isPlaying(time: number): boolean {
    return time > 0 && time - this.activeAt < 1.6;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(100, Math.round(HEIGHT * width / height));
    this.mid = Math.round(this.width / 2);
    for (const ctx of [this.backdrop, this.frame]) {
      ctx.canvas.width = this.width;
      ctx.imageSmoothingEnabled = false;
    }
    const icon = this.card.querySelector<HTMLCanvasElement>('h3 canvas')!.getContext('2d')!;
    icon.clearRect(0, 0, 16, 16);
    icon.drawImage(this.tex[this.id === 'perf' ? 'beacon' : this.id === 'staff' ? 'potion' : 'chest'], 0, 0, 16, 16);
    this.ctx = this.backdrop;
    this.buildInterior();
    this.ctx = this.frame;
  }

  private rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  private tile(name: string, x: number, y: number, w = 16, h = w): void {
    this.ctx.drawImage(this.tex[name], Math.round(x), Math.round(y), w, h);
  }

  private light(sprite: Art, x: number, y: number, radius: number, strength: number): void {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(strength, 0, 1);
    ctx.drawImage(sprite, x - radius, y - radius, 2 * radius, 2 * radius);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private buildInterior(): void {
    const w = this.width, m = this.mid;
    const lab = this.id === 'perf', library = this.id === 'staff';
    for (let x = 0; x < w; x += 16) {
      for (let y = 0; y < FLOOR; y += 16) {
        this.tile(lab ? 'stoneBricks' : 'oak', x, y);
      }
    }
    this.rect(0, 0, w, FLOOR, lab ? '#0819249c' : library ? '#201329bb' : '#250e0980');
    if (library) {
      for (let x = 6; x < m - 19; x += 16) {
        for (const side of [x, w - x - 16]) {
          for (let y = 7; y < FLOOR; y += 16) this.tile('bookshelf', side, y);
        }
      }
      this.rect(0, 5, w, FLOOR - 5, '#1f0b2e52');
      this.rect(m - 16, 5, 32, FLOOR - 5, '#2d1c38');
      for (let x = -14; x < 15; x += 7) this.rect(m + x, 7, 2, 35, '#54314e');
      this.rect(m - 9, 6, 18, 24, '#5c307a');
      this.rect(m - 7, 6, 14, 22, '#361c59');
      for (let i = -5; i <= 5; i++) {
        this.rect(m + i, 13 + Math.abs(i), 1, 11 - 2 * Math.abs(i), '#c282fb');
      }
      this.rect(m - 1, 16, 3, 5, '#ffebff');
    } else if (lab) {
      // 两路铜线穿过石砖墙，信标下方的绿宝石层逐级收窄。
      for (let x = 0; x < w; x += 10) this.tile('copper', x, 7, 10);
      this.rect(0, 6, w, 11, '#390e1460');
      for (const x of [m - 27, m + 22]) {
        this.rect(x - 1, 12, 7, 42, '#241c20');
        this.rect(x, 12, 5, 42, '#9a5133');
        this.rect(x + 1, 12, 2, 42, '#ed9e62');
        for (const y of [16, 38]) this.rect(x - 1, y, 7, 3, '#73402f');
      }
      for (let i = -2; i <= 2; i++) this.tile('emerald', m + i * 10 - 5, 46, 10);
      for (let i = -1; i <= 1; i++) this.tile('emerald', m + i * 10 - 5, 39, 10);
      this.rect(m - 26, 46, 52, 2, '#132b38ac');
      this.rect(m - 15, 39, 30, 1, '#99ffdb');
      this.rect(m - 25, 49, 50, 6, '#04263355');
      const control = Math.floor(m * .33);
      for (const side of [-1, 1]) {
        // 长房间多出来的墙面留给铜管和成排的机柜。
        for (let dx = 34; dx < m - control - 13; dx += 13) {
          const x = m + side * dx;
          this.tile('copper', x - 5, 41, 10, 14);
          this.rect(x - 4, 42, 8, 12, '#25191f');
          for (let r = 0; r < 3; r++) {
            this.rect(x - 3, 43 + r * 4, 6, 2, '#4c4140');
            this.rect(x + 1, 43 + r * 4, 1, 1, r ? '#ffa559' : '#4feab3');
          }
        }
      }
      this.tile('crafterOff', control - 7, 40, 15);
      this.tile('repeaterOn', w - control - 7, 40, 15);
      this.rect(w - control - 6, 22, 13, 13, '#2b1b15');
      this.rect(w - control - 5, 23, 11, 11, '#ce9752');
      this.rect(w - control - 4, 24, 9, 9, '#1b2e3a');
      this.rect(w - control, 25, 1, 4, '#ffe399');
      this.rect(w - control, 28, 4, 1, '#fff3ba');
    } else {
      this.rect(9, 27, 22, 28, '#37231d');
      for (const x of [10, 25]) this.tile('cobble', x, 29, 5, 26);
      this.tile('cobble', 9, 25, 22, 7);
      this.rect(10, 32, 20, 2, '#1b1114');
      this.rect(14, 34, 12, 20, '#231419');
      this.rect(8, 23, 24, 3, '#9f6336');
      this.rect(9, 23, 22, 1, '#efaf65');
      if (m > 85) {
        for (const x of [m - 49, m + 39]) {
          this.tile('bookshelf', x - 3, 28);
          this.rect(x - 5, 44, 20, 2, '#5a301c');
          this.rect(x - 5, 44, 20, 1, '#c48450');
        }
      }
      this.rect(w - 38, 50, 30, 5, '#522913');
      this.rect(w - 38, 50, 3, 5, '#b88559');
      this.rect(w - 38, 44, 30, 6, '#a81f2a');
      this.rect(w - 38, 43, 30, 3, '#eb4940');
      this.rect(w - 19, 42, 10, 5, '#fff0cc');
      this.rect(w - 39, 33, 7, 9, '#5e3626');
      this.rect(w - 40, 33, 9, 2, '#c7744c');
      this.rect(w - 36, 27, 1, 6, '#68ab4b');
      this.rect(w - 39, 29, 3, 2, '#80b449');
      this.rect(w - 37, 24, 4, 4, '#ef5253');
      this.rect(w - 36, 25, 2, 2, '#ffcd45');
    }

    // 立柱、横梁和地台压在后墙前，给窗口留一层可见的进深。
    for (let x = 0; x < w; x += 16) {
      this.tile('oak', x, 0, 16, 7);
      this.tile(lab ? 'smoothStone' : 'oak', x, FLOOR, 16, 10);
    }
    this.rect(0, 6, w, 3, '#0e0813aa');
    this.rect(0, FLOOR, w, 1, '#e9b379');
    this.rect(0, FLOOR + 1, w, 8, '#1c0f1488');
    this.rect(0, HEIGHT - 3, w, 3, '#191418b5');
    for (const x of [0, w - 7]) {
      for (let y = 0; y < HEIGHT; y += 16) this.tile('log', x, y, 7, 16);
      for (const y of [4, 49]) {
        this.rect(x, y, 7, 5, '#362e2d');
        this.rect(x, y, 7, 1, '#776b57');
        this.rect(x + 2, y + 2, 2, 2, '#d09c56');
      }
    }
    for (const x of [7, w - 15]) {
      for (let y = 0; y < 7; y++)
        this.rect(x === 7 ? x : x + y, 7 + y, 8 - y, 1, '#5c361d');
    }
  }

  private lantern(x: number, y: number, time: number, day: number, copper = false): void {
    this.rect(x, 6, 1, y - 6, '#2a2222');
    for (let j = 7; j < y; j += 3) this.rect(x - 1, j, 3, 1, '#877467');
    if (copper) this.tile('bulbOn', x - 4, y, 9);
    else if (this.tex.lantern) this.tile('lantern', x - 7, y - 3, 15);
    else {
      this.rect(x - 3, y, 7, 9, '#423136');
      this.rect(x - 2, y + 2, 5, 6, '#f49835');
      this.rect(x - 1, y + 3, 3, 4, '#fff3aa');
      this.rect(x - 4, y + 7, 9, 1, '#a55829');
    }
    this.light(warm, x, y + 4, 23, .55 + .22 * (1 - day) + .06 * Math.sin(time * 4 + x));
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, time: number, day: number): void {
    this.ctx.drawImage(this.backdrop.canvas, 0, 0);
    const age = time ? time - this.activeAt : Infinity;
    this.rect(0, 0, this.width, HEIGHT, 'rgba(7,8,24,' + (.22 * (1 - day)) + ')');
    if (this.id === 'perf') this.lab(time, day, age);
    else if (this.id === 'community') this.cabin(time, day, age);
    else this.library(time, day, age);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.frame.canvas, x, y, w, h);
  }

  private lab(time: number, day: number, age: number): void {
    const m = this.mid, left = Math.round(m * .33);
    const power = .6 + .15 * Math.sin(time * 3) + .2 * (1 - day);
    for (const x of [left, this.width - left]) this.lantern(x, 12, time, day, true);
    this.rect(m - 8, 0, 16, 31, '#4bffd43d');
    this.rect(m - 4, 0, 8, 31, '#5effe258');
    this.rect(m - 1, 0, 2, 31, '#d8ffffca');
    this.tile('beacon', m - 8, 23);
    this.light(aqua, m, 30, 34, power);
    for (let i = 0; i < 10; i++) {
      this.rect(m - 10 + (i * 17 % 21), 24 - (time * 10 + i * 7) % 26, 1, 2, '#d8ffffc2');
    }
    for (let i = 0; i < 3; i++) {
      this.rect(left - 5 + 4 * i, 43, 2, 2, Math.floor(time * 3 + i) % 4 ? '#6afcb5' : '#ff8264');
    }
    if (age > 1.5) return;
    // 小黑影探头，闪电击中后向外弹起，逐渐化成烟。
    const t = Math.max(0, age - 0.48);
    const x = left + 3 - Math.round(t * 32);
    const y = 54 - Math.round(19 * smoothstep(age / .36) + t * 55 - t * t * 70);
    if (t < .35) {
      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.rect(7, 7, this.width - 14, FLOOR - 7);
      this.ctx.clip();
      this.rect(x - 4, y + 8, 8, 12, '#1d1523');
      this.rect(x - 6, y, 12, 10, '#161121');
      this.rect(x - 4, y + 4, 8, 4, '#090b14');
      this.rect(x - 4, y + 5, 3, 1, '#ff4b58');
      this.rect(x + 1, y + 5, 3, 1, '#ff4b58');
      this.light(warm, x, y + 6, 9, .35);
      this.ctx.restore();
    }
    if (age > .46 && t < .25) {
      const tick = Math.floor(20 * t);
      for (let j = 0; j < 34; j++) {
        const dx = Math.round(Math.sin(j * .5 + tick) * 3);
        this.rect(left + dx - 1, j + 8, 5, 1, '#5ff9fb');
        this.rect(left + dx, j + 8, 2, 1, '#fff');
      }
      this.light(aqua, left, 37, 30, 1 - t * 2);
    }
    if (t > 0) {
      this.ctx.globalAlpha = Math.max(0, 1 - t);
      for (let i = 0; i < 22; i++) {
        const size = 1 + i % 4;
        this.rect(left + Math.cos(i) * t * 30, 40 + Math.sin(i) * t * 24 - t * 25, size, size,
          i % 3 ? '#bdd7dc' : '#57ffea');
      }
      this.ctx.globalAlpha = 1;
    }
  }

  private heart(x: number, y: number): void {
    this.rect(x - 2, y, 2, 1, '#ff6b81');
    this.rect(x + 1, y, 2, 1, '#ff6b81');
    for (let j = 0; j < 4; j++) this.rect(x - 3 + j, y + 1 + j, 7 - j * 2, 1, '#ff405a');
    this.rect(x - 2, y + 1, 1, 1, '#ffdecc');
  }

  private cabin(time: number, day: number, age: number): void {
    const m = this.mid;
    if (this.festive) {
      const lights = ['#ff5263', '#ffd25a', '#45f29a', '#6ceeff'];
      for (let x = 8; x < this.width - 8; x += 6) {
        const idx = Math.floor(x / 6) % lights.length;
        const lit = time === 0 || Math.sin(time * 3 + idx * 1.6) > -0.25;
        this.rect(x, 6, 4, 1, '#3b2416');
        this.rect(x + 1, 7, 2, 2, lit ? lights[idx] : '#54463c');
      }
      // 壁炉旁红白小袜子
      this.rect(30, 39, 3, 1, '#f7fbff');
      this.rect(30, 40, 3, 4, '#dc2f3f');
      this.rect(30, 44, 5, 2, '#dc2f3f');
    }
    this.lantern(m - 19, 10, time, day);
    const wx = this.width - 28;
    this.rect(wx, 10, 18, 21, '#301c12');
    if (this.winter) {
      this.rect(wx + 1, 11, 16, 18, day > .5 ? '#a4d9f0' : '#1b2b4d');
      this.rect(wx + 3, 13, 4, 4, day > .5 ? '#fff8df' : '#d2e6fa');
      this.rect(wx + 1, 24, 16, 5, day > .5 ? '#e6f4fc' : '#7390b3');
      if (time > 0) {
        for (let s = 0; s < 4; s++) {
          const sx = wx + 2 + Math.floor((hash3(s, 4, 71) * 14 + Math.sin(time * 1.4 + s * 2) * 1.5 + 14) % 14);
          const sy = 11 + Math.floor((time * (4.2 + s * 0.7) + s * 4.5) % 17);
          this.rect(sx, sy, 1, 1, '#ffffff');
        }
      }
    } else {
      this.rect(wx + 1, 11, 16, 18, day > .5 ? '#82c3d7' : '#303455');
      this.rect(wx + 3, 13, 4, 4, day > .5 ? '#ffefa4' : '#bdd3ed');
      this.rect(wx + 1, 24, 16, 5, day > .5 ? '#4f873b' : '#243d43');
    }
    this.rect(wx + 8, 10, 2, 20, '#4b2b1b');
    this.rect(wx, 19, 18, 2, '#4b2b1b');
    this.light(day > .5 ? warm : aqua, wx + 5, 17, 15, .23);
    if (this.tex.campfire) this.tile('campfire', 13, 38 + Math.round(Math.sin(time * 7)), 14);
    else for (let j = 0; j < 8; j++) {
      const tip = Math.round(5 + 6 * hash3(j, Math.floor(time * 8), 91));
      this.rect(14 + j * 1.5, 52 - tip, 2, tip, '#f05312');
      this.rect(14 + j * 1.5, 54 - tip, 2, tip - 2, '#ffb326');
      this.rect(14 + j * 1.5, 50, 2, 3, '#ffe892');
    }
    this.rect(12, 52, 16, 3, '#5f2a15');
    this.rect(15, 52, 10, 1, '#ff7221');
    this.light(warm, 19, 46, 34, .7 + .13 * Math.sin(time * 9) + .16 * (1 - day) + (this.winter ? .14 : 0));
    if (time) for (let i = 0; i < 6; i++) {
      const t = (time * .49 + i / 6) % 1;
      const size = 1 + Math.floor(t * 4);
      this.ctx.globalAlpha = (1 - t) * .58;
      this.rect(20 + Math.sin(i + t * 8) * 3, 43 - 26 * t, size, size, '#ffeddf');
    }
    this.ctx.globalAlpha = 1;
    const bounce = age < .42 ? Math.sin(Math.PI * smoothstep((age - .14) / .28)) * .12 : 0;
    const lid = this.opened ? smoothstep(age / .21) + bounce : 1 - smoothstep(age / .21);
    const lift = Math.round(lid * 10);
    this.rect(m - 17, 53, 34, 2, '#200e0a99');
    if (this.hovering || this.opened) {
      this.light(warm, m, 43, 26, .7);
      this.rect(m - 15, 34 - lift, 30, 21 + lift, '#ffd36e');
    }
    const chest = this.tex.chest;
    this.ctx.drawImage(chest, 0, 8, 16, 8, m - 14, 42, 28, 13);
    if (lift) this.ctx.drawImage(chest, 2, 8, 4, 3, m - 4, 42, 8, 5);
    this.rect(m - 14, 41 - lift, 28, 2 + lift, '#351b0e');
    this.ctx.drawImage(chest, 0, 2, 16, 6, m - 14, 34 - lift, 28, 9);
    this.rect(m - 2, 40 - lift, 4, 6, '#58351d');
    this.rect(m - 1, 40 - lift, 2, 5, '#f0e2b9');
    if (lid > 0) {
      this.light(warm, m, 40, 21, lid);
      this.rect(m - 12, 41, 24, 1, '#ffdb64');
      const dx = Math.min(24, m - 28);
      const catX = m + dx, catY = 49 - 12 * lid;
      this.rect(catX - 4, catY + 5, 9, 10, '#db984f');
      this.rect(catX - 5, catY, 11, 8, '#f5bb70');
      for (const d of [-5, 3]) {
        this.rect(catX + d, catY - 3, 3, 4, '#eaa966');
        this.rect(catX + d + 1, catY - 2, 1, 2, '#f98672');
        this.rect(catX + d + 1, catY + 3, 1, 2, '#293819');
      }
      this.rect(catX - 2, catY + 5, 5, 6, '#fff3d8');
      this.rect(catX, catY + 5, 1, 1, '#a5543c');
      const bob = Math.sin(time * 3) * 1.5;
      this.tile('diamond', m - 14, 33 - lid * 23 + bob, 14);
      this.tile('bread', m, 34 - lid * 21 - bob, 13);
      this.heart(catX + 2, catY - 11 - bob);
      if (age < 1.6) for (let i = 0; i < 4; i++) {
        const p = (age - i * .12) / 1.25;
        if (p > 0 && p < 1) this.heart(m + Math.cos(i * 3) * (10 + i * 3), 37 - p * 36);
      }
    }
  }

  private library(time: number, day: number, age: number): void {
    const m = this.mid, stand = m + Math.min(m - 16, 32);
    const burst = Math.max(0, 1 - age / 1.45);
    this.lantern(15, 10, time, day);
    this.lantern(this.width - 16, 12, time, day);
    for (let j = 0; j < 3; j++) {
      const x = m - 31 + j * 4, y = 44 - j % 2 * 4;
      this.rect(x, y, 3, FLOOR - y, '#eac095');
      this.rect(x + 1, y - 3, 1, 3, '#fff39d');
      this.light(warm, x, y - 2, 10, .48);
    }
    if (this.tex.brewingStand) this.tile('brewingStand', stand - 11, 32, 23);
    else {
      this.rect(stand - 8, 52, 17, 3, '#968680');
      this.rect(stand, 32, 2, 20, '#f2bd51');
      this.rect(stand - 6, 38, 14, 2, '#bf8c53');
    }
    for (const x of [stand - 7, stand + 3]) this.tile('potion', x, 41, 9, 12);
    for (let j = 0; j < 5 + burst * 15; j++) {
      const p = (time * .66 + j * .31) % 1;
      const x = stand + 6 * Math.sin(5 * p + j), y = 45 - p * (20 + burst * 17);
      this.rect(x, y, 2, 2, j % 2 ? '#bc8aff' : '#76fff0');
      this.rect(x, y, 1, 1, '#fff');
    }
    this.light(aqua, stand, 46, 15, .4 + burst * .5);
    if (this.tex.enchantingTable) this.tile('enchantingTable', m - 13, 29, 26);
    else {
      this.rect(m - 13, 38, 26, 17, '#130f25');
      this.rect(m - 13, 38, 26, 5, '#ae2243');
      this.rect(m - 12, 38, 24, 1, '#ff6e8d');
      for (const x of [m - 13, m + 8]) {
        this.rect(x, 38, 5, 6, '#2ecccc');
        this.rect(x + 1, 38, 4, 3, '#acfffd');
        this.rect(x + 1, 50, 4, 3, '#4d305d');
      }
      this.rect(m - 3, 45, 6, 6, '#492557');
      this.rect(m - 1, 47, 2, 2, '#bf96ef');
    }
    this.light(magic, m, 33, 34, .55 + (1 - day) * .2 + burst);
    const y = 29 + Math.round(Math.sin(time * 2.7) * 1.5 - burst * 4);
    for (let i = -10; i <= 10; i++) {
      const top = y - Math.round(Math.abs(i) * .4);
      this.rect(m + i, top + 1, 1, 8, '#763535');
      this.rect(m + i, top, 1, 7, i === 0 ? '#a16857' : '#ffe8b9');
      if (Math.abs(i) > 1 && Math.abs(i) < 9) {
        this.rect(m + i, top + 2, 1, 1, '#bb8658');
        this.rect(m + i, top + 4, 1, 1, '#d6a06e');
      }
    }
    for (let j = 0; j < 13; j++) {
      const p = (j * .31 + time * .4) % 1;
      const x = m + Math.round((j % 2 ? 1 : -1) * ((m - 20) * (1 - p) + 8));
      this.rune(x, 18 + 15 * hash3(j, 5, 13) - Math.sin(p * Math.PI) * 7, j, '#efd7ff');
    }
    if (burst > 0) {
      this.ctx.globalAlpha = Math.min(1, burst * 2);
      for (let i = 0; i < 18; i++) {
        const a = TAU * i / 18 + age * .68;
        const r = 7 + 37 * (1 - burst * burst);
        this.rune(m + r * Math.cos(a), 32 + r * .63 * Math.sin(a), i, '#efaeff');
      }
      this.ctx.globalAlpha = 1;
    }
  }

  private rune(x: number, y: number, i: number, color: string): void {
    this.rect(x, y, 1, 3, color);
    this.rect(x + 1, y + i % 3, 2, 1, color);
    this.rect(x + 2, y + (i % 2 ? 0 : 2), 1, 1, color);
  }
}
