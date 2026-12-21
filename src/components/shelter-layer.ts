import { MachineLayer, entryShaftX, localBox, smoothstep, type Glow } from './machine-layer';
import { hash3, makeGlow } from './pixel-textures';
import { ShelterRoom } from './shelter-room';

interface WindowSlot {
  room: ShelterRoom;
  x: number;
  y: number;
  width: number;
  height: number;
  trigger: number;
  col: number;
  lamp: number;
  floor: number;
  on: boolean;
}

export class ShelterLayer extends MachineLayer {
  private readonly rooms = Array.from(this.section.querySelectorAll<HTMLElement>('.feature-card'),
    card => new ShelterRoom(card, this.tex));
  private readonly rock = document.createElement('canvas');
  private readonly wireGlow = makeGlow(255, 44, 18);
  private readonly lampGlow = makeGlow(255, 169, 55);
  private readonly skylight = makeGlow(255, 223, 158);
  private readonly frostLight = makeGlow(186, 232, 255);
  private windows: WindowSlot[] = [];
  private entry = 0;
  private openings: number[] = [];
  private winter = false;
  animating = false;

  setWinter(enabled: boolean, festive = false): void {
    const changed = this.winter !== enabled;
    this.winter = enabled;
    for (const room of this.rooms) room.setWinter(enabled, festive);
    if (changed && this.cols > 0 && this.rows > 0) this.build();
  }

  bind(invalidate: () => void, reduce: MediaQueryList): void {
    for (const room of this.rooms) room.bind(invalidate, reduce);
  }

  protected build(): void {
    this.entry = entryShaftX();
    const C = this.cell;
    this.windows = this.rooms.map((room, i) => {
      const { x, y, right, bottom } = localBox(room.window, this.section);
      const floor = localBox(room.card, this.section).bottom;
      const width = right - x, height = bottom - y;
      room.resize(width, height);
      // 横排也能按从左到右的顺序点灯，竖排逐间经过窗口中心。
      const trigger = y + height * (this.entry ? .2 + i * .3 : .5);
      const col = Math.floor((x + width / 2) / C);
      return { room, x, y, width, height, trigger, col, floor, lamp: Math.ceil(floor / C), on: false };
    });

    // 将不随昼夜变化的剖面缓存成一张低分辨率贴图。
    const { cols, rows } = this;
    this.openings = (cols < 18 ? [.34, .84] : [.12, .52, .87]).map(t => Math.floor(cols * t));
    this.rock.width = cols * 16;
    this.rock.height = rows * 16;
    const ctx = this.rock.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const v = hash3(x, y, 140);
        const depth = rows - y;
        let name: string;
        if (!y) name = this.winter ? 'snowyGrass' : 'grass';
        else if (y < 2 + Math.round(hash3(x, 0, 84) * 2)) {
          name = v < .64 ? 'dirt' : v < .94 ? 'coarseDirt' : 'gravel';
        } else if (depth <= 3) {
          name = v < .09 ? 'redstoneOreStone' : v < .31 ? 'crackedBricks' : v < .65 ? 'stoneBricks' : 'deepslate';
        } else {
          name = v < .55 ? 'stone' : v < .76 ? 'andesite' : v < .91 ? 'cobble'
            : v < .94 ? 'coalOre' : v < .97 ? 'ironOre' : 'copperOre';
        }
        ctx.drawImage(this.tex[name], x * 16, y * 16);
        ctx.fillStyle = 'rgba(16,10,15,' + ((y ? .03 : 0) + hash3(x, y, 302) * .11) + ')';
        ctx.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    for (let x = 0; x < cols; x++) {
      const r = hash3(x, 2, 95);
      if (r < .43) continue;
      const u = x * 16 + Math.floor(12 * r);
      for (let j = 0; j < 4 + Math.floor(r * 9); j++) {
        ctx.fillStyle = j % 3 ? '#5a4227' : '#462b1c';
        const bend = Math.round(Math.sin(j * .42) * 2);
        ctx.fillRect(u + bend, 10 + j * 2, 1, 3);
        if (j % 3 !== 0) {
          ctx.fillStyle = this.winter
            ? (j % 2 ? '#c9e4f5' : '#8cb3cc')
            : (j % 2 ? '#688738' : '#446131');
          ctx.fillRect(u + bend + (j % 2 ? 1 : -3), 10 + 2 * j, 3, 2);
        }
      }
    }
  }

  protected draw(time: number, _dt: number, day: number): void {
    const { ctx, offsetY, cell: C, viewW, viewH } = this;
    const h = this.rows * C;
    // 地表保留草叶和土壤的明度，屋后收暗，底端与玻璃后的红石墙同色。
    ctx.drawImage(this.rock, 0, -offsetY, this.cols * C, h);
    const shade = ctx.createLinearGradient(0, -offsetY, 0, h - offsetY);
    shade.addColorStop(0, 'rgba(15,18,33,' + (.57 - .5 * day) + ')');
    shade.addColorStop(2 * C / h, 'rgba(32,21,22,' + (.68 - .31 * day) + ')');
    shade.addColorStop(4 * C / h, 'rgba(20,16,19,' + (.76 - .18 * day) + ')');
    shade.addColorStop(1 - 3 * C / h, 'rgba(23,17,22,' + (.82 - .09 * day) + ')');
    shade.addColorStop(1, '#221e2bef');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, viewW, viewH);
    const glows: Glow[] = [];
    for (const col of this.openings) {
      const x = (col + .5) * C;
      const unit = C / 16;
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.winter
        ? (day > .55 ? '#cfefff' : '#253963')
        : (day > .55 ? '#a7e1ef' : '#34416e');
      ctx.fillRect(x - unit * 3, -offsetY, unit * 6, unit * 6);
      ctx.fillStyle = this.winter ? '#d8f3ff' : '#ffe4a6';
      for (let r = 0; r < 48; r++) {
        ctx.globalAlpha = day * .29 * (1 - r / 48) ** 2;
        ctx.fillRect(x + (Math.floor(r / 6) - 3) * unit, r * unit - offsetY, (6 + Math.floor(r / 4)) * unit, unit);
      }
      if (this.winter && time > 0) {
        ctx.fillStyle = '#f2fbff';
        for (let s = 0; s < 4; s++) {
          const p = (time * (.24 + s * .05) + s * .27) % 1;
          ctx.globalAlpha = .72 * (1 - p);
          const sx = x + Math.sin(time * 1.3 + s * 2.1 + col) * unit * 2.5;
          const sy = (p * 42) * unit - offsetY;
          ctx.fillRect(sx, sy, unit * 1.4, unit * 1.4);
        }
      }
      ctx.globalAlpha = 1;
      glows.push([this.winter ? this.frostLight : this.skylight, x, C * .25, C * 2.6, day * .52]);
    }

    this.animating = false;
    for (const slot of this.windows) {
      const { room, x, y, width, height, trigger, floor } = slot;
      slot.on = room.energized(this.scanY >= trigger, this.scanY < y - C, time);
      if (room.isPlaying(time)) this.animating = true;
      if (y + height > offsetY && y < offsetY + viewH) room.draw(ctx, x, y - offsetY, width, height, time, day);
      if (slot.on && floor > offsetY - 2 * C && floor < offsetY + viewH)
        glows.push([this.lampGlow, (slot.col + .5) * C, floor + C * .55, C * 1.25, .26]);
    }
    this.circuit(time, glows);
    this.flushGlows(glows);
  }

  private circuit(time: number, glows: Glow[]): void {
    if (!this.windows.length) return;
    const { ctx, cell: C, entry, windows, scanY } = this;
    const [first, last] = this.rowRange();
    const wire = (x: number, y: number, conn: number, on: boolean) => {
      if (y < first || y > last) return;
      this.tile('smoothStone', x, y, .19);
      this.dust(x, y, on ? 15 : 0, conn, .95);
      if (on) glows.push([this.wireGlow, (x + .5) * C, (y + .5) * C, C * .88, .34]);
    };
    const horizontal = entry === 1;
    for (const slot of windows) {
      const { col, lamp, on, floor, room } = slot;
      if (lamp < first - 1 || lamp > last + 1) continue;
      const cx = (col + .5) * C;
      ctx.globalAlpha = .9;
      ctx.fillStyle = on ? '#fd1d0d' : '#501516';
      ctx.fillRect(cx - C / 16, floor - this.offsetY, C / 8, lamp * C - floor + 1);
      this.tile(on ? 'lampOn' : 'lampOff', col, lamp, .95);
      if (on) glows.push([this.lampGlow, cx, (lamp + .5) * C, C * 1.4, room.isPlaying(time) ? .85 : .46]);
      if (!horizontal) {
        for (let x = entry + 1; x <= col; x++) wire(x, lamp + 1, x === col ? 9 : 10, on);
      }
    }
    const bus = windows[0].lamp + 1;
    let poweredAtEntry = false;
    if (horizontal) {
      const right = windows[windows.length - 1].col;
      // 任一支路都能把电送到最左端，留出不同支路依次点亮的行程。
      const fronts = windows.map(({ col, trigger, floor, room }) => {
        const progress = !time || room.activated ? 1 : smoothstep((scanY - trigger) / (floor - trigger));
        return col - progress * (col - entry);
      });
      const powered = (x: number) => windows.some((slot, i) =>
        slot.on && x <= slot.col && x >= fronts[i]);
      poweredAtEntry = powered(entry);
      for (let x = entry + 1; x <= right; x++) {
        const up = windows.some(slot => slot.col === x);
        wire(x, bus, 8 | (x !== right ? 2 : 0) | (up ? 1 : 0), powered(x));
      }
    }
    // 单列共用左侧总线，每间房各接一条横线，最后两格向下方竖井送电。
    const meeting = windows[windows.length - 1].lamp + 1;
    for (let y = Math.max(bus, first); y <= last; y++) {
      const junction = windows.find(slot => slot.lamp + 1 === y);
      const on = !time || (junction ? (horizontal ? poweredAtEntry : junction.on) : y > meeting
        ? scanY >= this.wrapper.clientHeight - C * (this.rows - y + 1)
        : scanY + C >= y * C);
      wire(entry, y, 4 | (junction ? 2 : 0) | (y > bus ? 1 : 0), on);
    }
  }
}
