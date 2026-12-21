/** 项目自绘的 16×16 像素材质，首次使用后缓存。 */
export type TexMap = Record<string, HTMLCanvasElement>;

export function hash3(x: number, y: number, s: number): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1013, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

class Painter {
  constructor(readonly ctx: CanvasRenderingContext2D) {}

  p(x: number, y: number, c: string): void {
    this.ctx.fillStyle = c;
    this.ctx.fillRect(x, y, 1, 1);
  }

  r(x: number, y: number, w: number, h: number, c: string): void {
    this.ctx.fillStyle = c;
    this.ctx.fillRect(x, y, w, h);
  }

  /** 加权随机噪点：数组越靠前的颜色出现得越多 */
  noise(cols: string[], seed: number, x0 = 0, y0 = 0, w = 16, h = 16): void {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const v = Math.pow(hash3(x, y, seed), 1.6);
        this.p(x, y, cols[Math.min(cols.length - 1, Math.floor(v * cols.length))]);
      }
    }
  }

  copy(src: HTMLCanvasElement): void {
    this.ctx.drawImage(src, 0, 0);
  }
}

function make(draw: (g: Painter) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  draw(new Painter(c.getContext('2d')!));
  return c;
}

export const ORE_COLORS: Record<string, [string, string, string]> = {
  coal: ['#5c5c5c', '#2c2c2c', '#141414'],
  iron: ['#ecc9ad', '#c99f80', '#957055'],
  copper: ['#f39367', '#c8693f', '#5fae8a'],
  gold: ['#fff384', '#f2cf2c', '#b48b17'],
  redstone: ['#ff6a55', '#e3200f', '#8c0a03'],
  lapis: ['#5a8af0', '#2953c2', '#16337c'],
  diamond: ['#b3fff4', '#4fe6d2', '#1a9a8a'],
  emerald: ['#6ef59c', '#17c95c', '#0a7533'],
};
export const ORE_KEYS = Object.keys(ORE_COLORS);
export const RAW_KEYS = ['rawIron', 'rawGold', 'rawCopper'];

const SPOTS: [number, number][] = [
  [2, 2], [9, 1], [12, 5], [5, 6], [1, 10], [8, 9], [13, 11], [4, 13], [10, 14], [6, 3],
];

function oreSpots(g: Painter, cols: [string, string, string], seed: number): void {
  const [hi, mid, lo] = cols;
  SPOTS.forEach(([x, y], i) => {
    if (hash3(i, 7, seed) > 0.72) return;
    g.p(x, y, mid);
    g.p(x + 1, y, hi);
    g.p(x, y + 1, lo);
    g.p(x + 1, y + 1, mid);
    if (hash3(i, 9, seed) > 0.5 && x + 2 < 16) g.p(x + 2, y + 1, lo);
  });
}

/** 原版红石粉颜色曲线：0 级暗红 → 15 级亮红 */
function dustColor(power: number): string {
  const f = power / 15;
  const r = power === 0 ? 0.3 : f * 0.6 + 0.4;
  const g = Math.max(0, f * f * 0.7 - 0.5);
  const b = Math.max(0, f * f * 0.6 - 0.7);
  return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
}
export const DUST_COLORS: string[] = Array.from({ length: 16 }, (_, p) => dustColor(p));

export function makeGlow(r: number, g: number, b: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.9)`);
  grad.addColorStop(0.35, `rgba(${r},${g},${b},0.35)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

const COBBLE = ['#7c7c7c', '#6f6f6f', '#878787', '#636363', '#919191'];
const WOOD = ['#b8905a', '#a8804a', '#c49c64', '#9a7442'];

let cache: TexMap | null = null;
export function getTextures(): TexMap {
  if (!cache) cache = buildTextures();
  return cache;
}

function buildTextures(): TexMap {
  const t: TexMap = {};

  // Y=48 的方块与物件。每个纹理只绘制一次，房间和标题图标共用。
  t.dirt = make(g => {
    g.noise(['#815638', '#986541', '#73462e', '#ac7850', '#80523b'], 181);
    for (let i = 0; i < 14; i++) g.r(i * 7 % 16, i * 3 % 16, 2, 1, i % 4 ? '#512e2166' : '#948372');
  });
  t.grass = make(g => {
    g.copy(t.dirt);
    for (let x = 0; x < 16; x++) {
      const fringe = 2 + Math.floor(hash3(x, 1, 183) * 4);
      g.r(x, 0, 1, fringe + 1, '#4e4721');
      g.noise(['#619235', '#7fac43', '#558636', '#85ae41'], x, x, 0, 1, fringe);
      g.p(x, 0, x % 3 === 0 ? '#88b54e' : '#aacb53');
    }
  });
  t.snowyGrass = make(g => {
    g.copy(t.dirt);
    for (let x = 0; x < 16; x++) {
      const fringe = 2 + Math.floor(hash3(x, 1, 183) * 4);
      g.r(x, 0, 1, fringe + 1, '#9ab2c8');
      g.noise(['#eef7ff', '#ffffff', '#dcebf8', '#f6fbff'], x + 17, x, 0, 1, fringe);
      g.p(x, 0, x % 3 === 0 ? '#e3f1fc' : '#ffffff');
    }
  });
  t.coarseDirt = make(g => g.noise(['#705236', '#735033', '#84654e', '#594030', '#a57c55'], 236));
  t.gravel = make(g => g.noise(['#857d74', '#6c655d', '#95867f', '#70635b', '#514e4b'], 183));
  t.andesite = make(g => g.noise(['#787571', '#8b847e', '#898583', '#726f6c'], 189));
  t.cobble = make(g => {
    g.noise(COBBLE, 193);
    for (let y = 0; y < 16; y += 4) {
      for (let x = -y % 7; x < 16; x += 7) {
        g.r(x, y, 7, 1, '#4d4b4e');
        g.r(x, y, 1, 4, '#585557');
        g.r(x + 1, y + 1, 4, 1, '#91908c');
        g.r(x + 5, y + 3, 2, 1, '#5d595b');
      }
    }
  });
  t.oak = make(g => {
    g.noise(['#aa7042', '#b77b45', '#bb834f', '#a96e3b'], 194);
    for (let y = 0; y < 16; y += 4) {
      g.r(0, y, 16, 1, '#694021');
      g.r(0, y + 1, 16, 1, '#ca9157');
      g.r((y * 2 + 3) % 16, y, 1, 4, '#7a4b29');
      g.r((y * 3 + 5) % 16, y + 2, 5, 1, '#8c522b');
    }
  });
  t.log = make(g => {
    g.noise(['#80502e', '#693e25', '#683f22', '#754428'], 196);
    for (let i = 0; i < 16; i++) {
      g.r(i, i * 5 % 13, 1, 9, i % 3 ? '#482513aa' : '#b87b42bb');
      g.r(i, 0, 1, i * 5 % 4, i % 2 ? '#593019' : '#a56c3a');
    }
    g.r(0, 0, 1, 16, '#bf8b4d');
    g.r(15, 0, 1, 16, '#3a2517');
  });
  t.bookshelf = make(g => {
    const covers = ['#af4736','#3a887c','#7655a3','#366391','#bd8545','#673146','#57823f'];
    g.r(0, 0, 16, 16, '#241526');
    for (const y of [0, 8]) {
      g.r(0, y, 16, 1, '#ae7241');
      g.r(0, y + 7, 16, 1, '#5f331f');
      for (let x = 1; x < 15; x += 2) {
        const k = Math.floor(hash3(x, y, 190) * covers.length);
        const h = 6 - k % 3;
        g.r(x, y + 7 - h, 2, h, covers[k]);
        g.r(x + 1, y + 7 - h, 1, h, '#150d2444');
        g.r(x, y + 8 - h, 2, 1, '#ffe2a454');
      }
    }
  });
  const metal = (colors: string[], edge: string, light: string) => make(g => {
    g.noise(colors, 193);
    g.r(0, 0, 16, 1, light);
    g.r(0, 1, 1, 14, light);
    g.r(0, 15, 16, 1, edge);
    g.r(15, 1, 1, 14, edge);
    for (const x of [2, 12]) for (const y of [2, 12]) g.r(x, y, 2, 2, edge);
  });
  t.copper = metal(['#b46240', '#bd6746', '#c07252'], '#783d30', '#f8ad7d');
  t.emerald = metal(['#169870', '#0c9362', '#11ab76'], '#084e49', '#75f7b2');
  t.beacon = make(g => {
    g.r(0, 0, 16, 16, '#70e9fb');
    g.r(1, 1, 14, 14, '#133945');
    g.r(2, 12, 12, 3, '#232037');
    g.r(3, 3, 10, 9, '#3fd7ca');
    g.r(4, 4, 8, 7, '#bdfff6');
    g.r(5, 5, 5, 4, '#f5ffff');
    g.r(1, 1, 4, 1, '#fff');
    g.p(2, 2, '#fff');
  });
  t.chest = make(g => {
    g.r(0, 2, 16, 14, '#261715');
    g.noise(['#bc732b','#ce8431','#c67c2a'], 191, 1, 3, 14, 12);
    g.r(1, 3, 14, 1, '#ffca68');
    g.r(1, 8, 14, 1, '#76451f');
    g.r(1, 14, 14, 1, '#794721');
    g.r(0, 7, 16, 1, '#281610');
    g.r(6, 6, 4, 5, '#382820');
    g.r(7, 6, 2, 4, '#bccacf');
    g.r(7, 6, 2, 1, '#fff');
  });
  t.potion = make(g => {
    g.r(6, 0, 4, 3, '#c57a41');
    g.r(5, 2, 6, 2, '#e4f5ff');
    g.r(6, 4, 4, 4, '#aab9ed');
    g.r(4, 7, 8, 8, '#b8cafe');
    g.r(3, 8, 10, 6, '#e4dcff');
    g.r(4, 9, 8, 4, '#b346fc');
    g.r(5, 12, 6, 2, '#7927c7');
    g.r(5, 8, 2, 3, '#fff');
    g.r(9, 10, 2, 1, '#f2b6fd');
  });
  t.diamond = make(g => {
    for (let y = 0; y < 12; y++) {
      const margin = y < 4 ? 5 - y : Math.round(2 + (y - 4) * .74);
      g.r(margin, y + 2, 16 - margin * 2, 1, '#075b73');
      g.r(margin + 1, y + 2, 14 - margin * 2, 1, y < 4 ? '#a7fffa' : '#35cede');
    }
    g.r(3, 5, 10, 1, '#eaffff');
    g.r(6, 4, 2, 5, '#fff');
  });
  t.bread = make(g => {
    for (let i = 0; i < 9; i++) {
      g.r(1 + i, 8 - Math.round(i * .7), 6, 7, '#592713');
    }
    for (let i = 0; i < 9; i++) {
      const x = 2 + i, y = 9 - Math.round(i * .7);
      g.r(x, y, 4, 5, '#e99230');
      g.r(x, y, 3, 3, '#ffce62');
      if (i % 3 === 1) g.r(x, y, 1, 3, '#b2601d');
    }
    g.r(3, 10, 2, 2, '#ffe299');
  });

  // ---------- 石材 ----------
  t.stone = make((g) => g.noise(['#7f7f7f', '#868686', '#777777', '#8f8f8f', '#6d6d6d'], 11));

  for (const key of ['coal','copper','iron']) {
    t[key + 'Ore'] = make(g => {
      g.copy(t.stone);
      oreSpots(g, ORE_COLORS[key], 206 + key.length);
    });
  }

  t.stoneBricks = make((g) => {
    g.noise(['#7a7a7a', '#818181', '#747474', '#6c6c6c', '#888888'], 12);
    g.r(0, 0, 16, 1, '#949494');
    g.r(0, 8, 16, 1, '#949494');
    g.r(0, 7, 16, 1, '#555555');
    g.r(0, 15, 16, 1, '#555555');
    g.r(11, 0, 1, 7, '#555555');
    g.r(3, 8, 1, 7, '#555555');
  });

  t.crackedBricks = make((g) => {
    g.copy(t.stoneBricks);
    const crack: [number, number][] = [[4, 1], [5, 2], [5, 3], [6, 4], [6, 5], [12, 9], [11, 10], [11, 11], [10, 12], [10, 13]];
    crack.forEach(([x, y]) => g.p(x, y, '#474747'));
  });

  t.smoothStone = make((g) => {
    g.noise(['#a4a4a4', '#9d9d9d', '#ababab', '#979797'], 13);
    g.r(0, 0, 16, 1, '#bdbdbd');
    g.r(0, 0, 1, 16, '#b5b5b5');
    g.r(0, 15, 16, 1, '#787878');
    g.r(15, 0, 1, 16, '#7f7f7f');
  });

  t.redstoneOreStone = make((g) => {
    g.copy(t.stone);
    oreSpots(g, ORE_COLORS.redstone, 21);
  });
  t.redstoneOreLit = make((g) => {
    g.copy(t.stone);
    oreSpots(g, ['#ffd0c0', '#ff5a40', '#d0200c'], 21);
  });

  // ---------- 深层岩石与矿石 ----------
  t.deepslate = make((g) => {
    g.noise(['#4f4f55', '#48484e', '#57575d', '#414146', '#5e5e64'], 31);
    for (const y of [2, 7, 12]) {
      for (let x = 0; x < 16; x++) if (hash3(x, y, 32) < 0.6) g.p(x, y, '#38383d');
    }
  });

  t.cobbledDeepslate = make((g) => {
    g.noise(['#4a4a50', '#404046', '#55555b', '#37373c'], 33);
    const blocks: [number, number, number, number][] = [
      [0, 0, 6, 5], [6, 0, 10, 4], [0, 5, 5, 6], [5, 4, 7, 6], [12, 4, 4, 7], [0, 11, 7, 5], [7, 10, 9, 6],
    ];
    for (const [x, y, w, h] of blocks) {
      g.r(x, y, w, 1, '#2c2c31');
      g.r(x, y, 1, h, '#2c2c31');
      g.p(x + 1, y + 1, '#66666c');
    }
  });

  t.tuff = make((g) => g.noise(['#6d6e67', '#63645d', '#777870', '#5a5b54', '#808178'], 34));
  t.caveAir = make((g) => g.noise(['#0d1016', '#10131a', '#0b0d13', '#131720'], 35));

  ORE_KEYS.forEach((key, i) => {
    t[`ore_${key}`] = make((g) => {
      g.copy(t.deepslate);
      oreSpots(g, ORE_COLORS[key], 40 + i);
    });
  });

  t.rawIron = make((g) => {
    g.noise(['#d6ad90', '#c29578', '#e6c2a5', '#a67a60'], 50);
    g.r(0, 0, 16, 1, '#ecd0b8');
    g.r(0, 15, 16, 1, '#8d634b');
  });
  t.rawGold = make((g) => {
    g.noise(['#f2cf3c', '#dcae26', '#ffe56a', '#b98f1c'], 51);
    g.r(0, 0, 16, 1, '#fff08a');
    g.r(0, 15, 16, 1, '#9a7414');
  });
  t.rawCopper = make((g) => {
    g.noise(['#c9704a', '#b35d3a', '#de8a5e', '#8f4a2d'], 52);
    g.r(0, 0, 16, 1, '#eda07a');
    g.r(0, 15, 16, 1, '#7a3c22');
  });

  // ---------- 红石核心 ----------
  t.redstoneBlock = make((g) => {
    g.noise(['#b01c09', '#c2260f', '#9a1405', '#d23519', '#e2452a'], 53);
    g.r(0, 0, 16, 1, '#e65a40');
    g.r(0, 0, 1, 16, '#d84a32');
    g.r(0, 15, 16, 1, '#6e0b02');
    g.r(15, 0, 1, 16, '#7a0d03');
    for (const y of [2, 13]) g.r(2, y, 12, 1, '#ff4626');
    for (const x of [2, 13]) g.r(x, 3, 1, 10, '#931009');
    g.r(4, 4, 8, 2, '#f22b17');
    g.r(4, 6, 2, 5, '#ed220d');
    g.r(5, 10, 7, 2, '#ad1201');
    g.r(10, 7, 2, 4, '#8e0900');
    const sp: [number, number][] = [[3, 3], [10, 4], [6, 9], [12, 11], [4, 12]];
    sp.forEach(([x, y]) => {
      g.p(x, y, '#ff7a5a');
      g.p(x + 1, y + 1, '#8a1004');
    });
  });

  const lamp = (on: boolean) =>
    make((g) => {
      g.noise(on ? ['#f4ba6a', '#fdd592', '#e7a352', '#ffe2a8'] : ['#6b4428', '#5c3920', '#7b4f2e', '#4f311b'], on ? 55 : 54);
      const line = on ? '#a3642c' : '#2f1c0e';
      for (const v of [0, 5, 10, 15]) {
        g.r(v, 0, 1, 16, line);
        g.r(0, v, 16, 1, line);
      }
      if (on) {
        g.r(6, 6, 4, 4, '#fff3d0');
        g.r(1, 1, 4, 4, '#ffe7b4');
        g.r(11, 11, 4, 4, '#ffe7b4');
      }
    });
  t.lampOff = lamp(false);
  t.lampOn = lamp(true);

  const torch = (head: string, core: string, halo?: string) =>
    make((g) => {
      if (halo) g.r(6, 3, 4, 5, halo);
      g.r(7, 7, 2, 9, '#7a5634');
      g.r(7, 7, 1, 9, '#957043');
      g.r(7, 5, 2, 2, head);
      g.p(7, 5, core);
    });
  t.torchRedOn = torch('#ff3b2a', '#ffc2ae', 'rgba(255,80,50,0.35)');
  t.torchRedOff = torch('#5c1a12', '#7a2a1e');
  t.torch = torch('#ffcf3f', '#fff6c2', 'rgba(255,200,80,0.35)');

  const diode = (on: boolean, comparator: boolean) =>
    make((g) => {
      g.noise(['#a8a8a8', '#9c9c9c', '#b2b2b2', '#939393'], comparator ? 63 : 62, 0, 10, 16, 6);
      g.r(0, 10, 16, 1, '#c6c6c6');
      g.r(0, 15, 16, 1, '#6e6e6e');
      g.r(1, 12, 14, 1, on ? '#ff2a18' : '#4a0d06');
      const posts: [number, number][] = comparator ? [[2, 6], [12, 6], [7, 4]] : [[3, 4], [11, 4]];
      posts.forEach(([x, y]) => {
        g.r(x, y + 2, 2, 10 - (y + 2), '#7a5634');
        g.r(x, y, 2, 2, on ? '#ff3b2a' : '#5c1a12');
        if (on) g.p(x, y, '#ffc4b0');
      });
    });
  t.repeaterOn = diode(true, false);
  t.repeaterOff = diode(false, false);
  t.comparatorOn = diode(true, true);
  t.comparatorOff = diode(false, true);

  const lever = (on: boolean) =>
    make((g) => {
      g.noise(COBBLE, 64, 4, 12, 8, 4);
      g.r(4, 12, 8, 1, '#a0a0a0');
      for (let i = 0; i < 7; i++) {
        const x = on ? 8 + Math.round((i * 4) / 6) : 6 - Math.round((i * 4) / 6);
        g.r(x, 11 - i, 2, 1, i > 4 ? '#6b4a2b' : '#94693f');
      }
    });
  t.leverOn = lever(true);
  t.leverOff = lever(false);

  const button = (on: boolean) =>
    make((g) => {
      const y = on ? 7 : 6;
      const h = on ? 3 : 4;
      g.r(5, y, 6, h, '#8f8f8f');
      g.r(5, y, 6, 1, '#b4b4b4');
      g.r(5, y + h - 1, 6, 1, '#646464');
    });
  t.buttonOn = button(true);
  t.buttonOff = button(false);

  const plate = (on: boolean) =>
    make((g) => {
      const y = on ? 14 : 13;
      g.r(1, y, 14, 16 - y, '#8f8f8f');
      g.r(1, y, 14, 1, on ? '#a8a8a8' : '#b8b8b8');
      g.r(1, 15, 14, 1, '#5e5e5e');
    });
  t.plateOn = plate(true);
  t.plateOff = plate(false);

  t.observerFace = make((g) => {
    g.noise(['#6e6e6e', '#656565', '#787878', '#5c5c5c'], 57);
    g.r(1, 1, 14, 14, '#3a3a3a');
    g.r(3, 4, 4, 3, '#8c8c8c');
    g.r(9, 4, 4, 3, '#8c8c8c');
    g.r(4, 5, 2, 1, '#2a2a2a');
    g.r(10, 5, 2, 1, '#2a2a2a');
    g.r(4, 10, 8, 2, '#565656');
  });
  const obsBack = (on: boolean) =>
    make((g) => {
      g.noise(['#6e6e6e', '#656565', '#787878', '#5c5c5c'], 58);
      g.r(0, 0, 16, 1, '#8a8a8a');
      g.r(0, 15, 16, 1, '#454545');
      g.r(5, 5, 6, 6, '#353535');
      g.r(6, 6, 4, 4, on ? '#ff3b2a' : '#4e1a14');
      if (on) g.p(7, 7, '#ffc0b0');
    });
  t.observerBack = obsBack(false);
  t.observerBackOn = obsBack(true);

  const piston = (sticky: boolean, extended: boolean) =>
    make((g) => {
      g.noise(COBBLE, sticky ? 68 : 67, 0, 4, 16, 12);
      g.r(0, 4, 16, 1, '#423725');
      for (const x of [1, 12]) {
        g.r(x, 4, 3, 9, '#3f3e40');
        g.r(x + 1, 4, 1, 8, '#bbb7b1');
        g.p(x + 1, 11, '#6d6158');
      }
      g.r(0, 15, 16, 1, '#4c4c4c');
      g.r(0, 4, 1, 12, '#8a8a8a');
      g.r(15, 4, 1, 12, '#5c5c5c');
      if (extended) {
        g.r(6, 0, 4, 4, '#a27d4b');
        g.r(6, 0, 1, 4, '#c29a62');
      } else {
        g.noise(WOOD, 69, 0, 0, 16, 4);
        g.r(0, 3, 16, 1, '#6e5030');
        if (sticky) {
          g.r(0, 0, 16, 2, '#78bd58');
          g.r(0, 2, 16, 1, '#5a9a3e');
        }
      }
    });
  t.piston = piston(false, false);
  t.pistonSticky = piston(true, false);
  t.pistonExt = piston(false, true);
  t.pistonStickyExt = piston(true, true);
  t.pistonHeadSticky = make((g) => {
    g.noise(WOOD, 70, 0, 0, 16, 4);
    g.r(0, 3, 16, 1, '#6e5030');
    g.r(0, 0, 16, 2, '#78bd58');
    g.r(0, 2, 16, 1, '#5a9a3e');
  });

  t.slime = make((g) => {
    g.r(0, 0, 16, 16, '#6cb54f');
    g.r(1, 1, 14, 14, '#7cc65d');
    g.r(3, 3, 10, 10, '#5ea443');
    g.r(4, 4, 8, 8, '#73bb55');
    g.r(2, 2, 3, 1, '#b7f29a');
    g.r(2, 2, 1, 3, '#b7f29a');
  });
  t.honey = make((g) => {
    g.r(0, 0, 16, 16, '#e48c18');
    g.r(1, 1, 14, 14, '#f5a524');
    g.r(3, 3, 10, 10, '#e08a17');
    g.r(4, 4, 8, 8, '#f3a020');
    g.r(2, 2, 3, 1, '#ffd27a');
    g.r(2, 2, 1, 3, '#ffd27a');
  });

  t.dispenser = make((g) => {
    g.noise(COBBLE, 65);
    g.r(0, 0, 16, 1, '#9a9a9a');
    g.r(0, 15, 16, 1, '#4f4f4f');
    g.r(4, 4, 8, 8, '#3c3c3c');
    g.r(5, 5, 6, 6, '#1a1a1a');
    g.r(6, 6, 4, 4, '#0d0d0d');
  });
  t.dropper = make((g) => {
    g.noise(COBBLE, 66);
    g.r(0, 0, 16, 1, '#9a9a9a');
    g.r(0, 15, 16, 1, '#4f4f4f');
    g.r(5, 6, 6, 4, '#3c3c3c');
    g.r(6, 7, 4, 2, '#111111');
  });
  t.hopper = make((g) => {
    g.r(0, 1, 16, 5, '#4b4b4b');
    g.r(0, 1, 16, 1, '#6e6e6e');
    g.r(2, 2, 12, 3, '#262626');
    g.r(3, 6, 10, 3, '#444444');
    g.r(3, 6, 1, 3, '#5a5a5a');
    g.r(5, 9, 6, 3, '#3d3d3d');
    g.r(6, 12, 4, 3, '#363636');
  });
  t.noteBlock = make((g) => {
    g.noise(['#5a3a24', '#4e321f', '#68452c', '#452b19'], 59);
    g.r(0, 0, 16, 1, '#7a5434');
    g.r(0, 15, 16, 1, '#2e1c10');
    g.r(0, 5, 16, 1, '#3d2615');
    g.r(0, 10, 16, 1, '#3d2615');
    g.r(5, 6, 6, 4, '#2a190d');
    g.r(6, 7, 4, 2, '#1a0f07');
  });
  t.tnt = make((g) => {
    g.noise(['#c73520', '#b12a18', '#d8432c'], 60);
    for (const x of [3, 7, 11, 15]) {
      g.r(x, 0, 1, 5, '#8e1e10');
      g.r(x, 11, 1, 5, '#8e1e10');
    }
    g.r(0, 5, 16, 6, '#ececec');
    g.r(0, 5, 16, 1, '#bdbdbd');
    g.r(0, 10, 16, 1, '#bdbdbd');
    const ink = '#2a2a2a';
    g.r(1, 6, 3, 1, ink);
    g.r(2, 7, 1, 3, ink);
    g.r(6, 6, 1, 4, ink);
    g.r(9, 6, 1, 4, ink);
    g.p(7, 7, ink);
    g.p(8, 8, ink);
    g.r(12, 6, 3, 1, ink);
    g.r(13, 7, 1, 3, ink);
  });
  t.target = make((g) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        const red = d < 1.8 || (d >= 3.6 && d < 5.4);
        const v = hash3(x, y, 71);
        g.p(x, y, red ? (v > 0.7 ? '#b52a20' : '#d03a2e') : v > 0.7 ? '#d9cfbd' : '#ece4d4');
      }
    }
  });

  const daylight = (on: boolean) =>
    make((g) => {
      g.noise(WOOD, 72, 0, 10, 16, 6);
      g.r(0, 15, 16, 1, '#6e5030');
      g.r(1, 9, 14, 2, on ? '#a8d8ff' : '#56627a');
      for (const x of [4, 8, 12]) g.r(x, 9, 1, 2, on ? '#6fa6d8' : '#3a4252');
      g.r(0, 9, 16, 1, on ? '#d8efff' : '#6a7690');
    });
  t.daylightOn = daylight(true);
  t.daylightOff = daylight(false);

  t.tripwireHook = make((g) => {
    g.r(0, 6, 7, 1, 'rgba(225,225,225,0.8)');
    g.r(5, 10, 6, 5, '#a07a48');
    g.r(5, 10, 6, 1, '#c09a62');
    g.r(7, 3, 2, 8, '#a8a8a8');
    g.r(7, 3, 5, 1, '#c4c4c4');
    g.r(11, 3, 1, 3, '#c4c4c4');
  });
  t.trappedChest = make((g) => {
    g.noise(['#a3692c', '#965f27', '#b07433'], 73, 1, 2, 14, 14);
    g.r(1, 2, 14, 1, '#c88644');
    g.r(1, 15, 14, 1, '#5a3410');
    g.r(1, 6, 14, 1, '#4e2c0c');
    g.r(1, 2, 1, 14, '#5a3410');
    g.r(14, 2, 1, 14, '#5a3410');
    g.r(7, 5, 2, 4, '#cfcfcf');
    g.r(7, 5, 2, 1, '#d8433a');
    g.r(7, 8, 2, 1, '#d8433a');
  });
  t.lectern = make((g) => {
    g.r(2, 13, 12, 3, '#9a7244');
    g.r(2, 13, 12, 1, '#b88a52');
    g.r(5, 6, 6, 7, '#86603a');
    g.r(5, 6, 1, 7, '#a5794a');
    g.r(1, 3, 14, 3, '#a87d48');
    g.r(2, 2, 12, 1, '#efe4c4');
    g.p(8, 2, '#c8b890');
  });
  t.lightningRod = make((g) => {
    g.r(7, 3, 2, 12, '#c8774c');
    g.r(7, 3, 1, 12, '#e39466');
    g.r(6, 1, 4, 2, '#e7a073');
    g.r(5, 15, 6, 1, '#9b5534');
  });

  const sculk = (on: boolean) =>
    make((g) => {
      g.noise(['#0f3a48', '#0b2f3b', '#134a5a', '#082630'], 74, 0, 10, 16, 6);
      g.r(0, 10, 16, 1, '#1d7584');
      for (const x of [3, 7, 11]) {
        g.r(x, 4, 2, 6, on ? '#5ef4e4' : '#1d7a82');
        g.r(x, 3, 2, 1, on ? '#d4fff9' : '#2aa3aa');
      }
    });
  t.sculkOn = sculk(true);
  t.sculkOff = sculk(false);

  const bulb = (on: boolean) =>
    make((g) => {
      g.noise(['#c06a3f', '#b05d36', '#d07a4c', '#9c4f2c'], 75);
      g.r(2, 2, 12, 12, '#7f4126');
      g.r(4, 4, 8, 8, on ? '#ffcf84' : '#4a2f22');
      if (on) g.r(6, 6, 4, 4, '#fff6d8');
      g.r(0, 0, 16, 1, '#e08c5c');
      g.r(0, 15, 16, 1, '#6e3519');
    });
  t.bulbOn = bulb(true);
  t.bulbOff = bulb(false);

  const crafter = (on: boolean) =>
    make((g) => {
      g.noise(['#717171', '#676767', '#7c7c7c'], 76);
      g.r(0, 0, 16, 1, '#949494');
      g.r(0, 15, 16, 1, '#454545');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.r(2 + i * 4, 2 + j * 4, 3, 3, '#2f2f2f');
      if (on) {
        g.r(6, 6, 3, 3, '#ff7a3a');
        g.r(2, 2, 3, 3, '#5a3a24');
      }
    });
  t.crafterOn = crafter(true);
  t.crafterOff = crafter(false);

  t.trapdoor = make((g) => {
    g.noise(['#cfcfcf', '#bfbfbf', '#dadada'], 77);
    g.r(0, 0, 16, 1, '#e8e8e8');
    g.r(0, 15, 16, 1, '#8a8a8a');
    g.r(0, 0, 1, 16, '#e0e0e0');
    g.r(15, 0, 1, 16, '#909090');
    const holes: [number, number][] = [[3, 3], [7, 3], [11, 3], [3, 7], [11, 7], [3, 11], [7, 11], [11, 11]];
    holes.forEach(([x, y]) => g.r(x, y, 2, 2, '#5a5a5a'));
  });
  t.trapdoorOpen = make((g) => {
    g.noise(['#cfcfcf', '#bfbfbf', '#dadada'], 78, 0, 0, 3, 16);
    g.r(2, 0, 1, 16, '#8a8a8a');
  });

// 机械墙上的输入、反馈与可动元件。
  for (const on of [false, true]) {
    const state = on ? 'On' : 'Off';
    t['calibrated' + state] = make(g => {
      g.copy(t['sculk' + state]);
      g.r(6, 1, 4, 9, '#734b97');
      g.r(7, 0, 2, 8, on ? '#eed4ff' : '#b388e5');
      g.r(4, 6, 8, 3, '#895acd');
      g.r(6, 6, 3, 2, '#dfc2ff');
    });
    t['door' + state] = make(g => {
      g.r(4, 0, on ? 2 : 8, 16, '#787f82');
      g.r(4, 0, on ? 1 : 7, 15, '#c1c7c9');
      if (on) return;
      for (const x of [5, 8]) for (const y of [1, 4]) g.r(x, y, 2, 2, '#323337');
      g.r(5, 9, 5, 5, '#a4aaac');
      g.p(10, 8, '#20222a');
    });
    t['gate' + state] = make(g => {
      for (const x of [0, 13]) {
        g.noise(WOOD, x, x, 4, 3, 12);
        g.r(x, 4, 3, 1, '#e7be83');
      }
      if (on) return;
      for (const y of [5, 11]) g.noise(WOOD, y, 3, y, 10, 2);
      g.r(6, 5, 4, 8, '#83552f');
      g.r(7, 6, 1, 6, '#c39d60');
    });
    t['dripleaf' + state] = make(g => {
      g.r(7, 4, 2, 12, '#48733d');
      g.r(8, 6, 1, 9, '#789632');
      g.r(1, on ? 3 : 5, 14, 2, '#426739');
      g.r(2, on ? 2 : 4, 11, 2, '#89ae47');
      g.r(3, on ? 1 : 3, 6, 1, '#bbd265');
      if (!on) g.r(11, 6, 2, 4, '#528234');
    });
    for (const metal of ['gold', 'iron']) {
      t[metal + 'Plate' + state] = make(g => {
        const y = on ? 13 : 12;
        g.r(1, y, 14, 3, metal === 'gold' ? '#b76c12' : '#85878d');
        g.r(1, y, 14, 2, metal === 'gold' ? '#f9cf35' : '#d5d7df');
        g.r(2, y, 5, 1, '#fff8d6');
      });
    }
    for (const dragon of [true, false]) {
      t[(dragon ? 'dragon' : 'piglin') + state] = make(g => {
        const base = dragon ? '#25232f' : '#cc896f';
        const dark = dragon ? '#12111a' : '#945e4b';
        g.r(2, 4, 12, 10, dark);
        g.r(2, 3, 12, 10, base);
        for (const x of [0, 13]) {
          g.r(x, on ? 2 : 4, 3, 4, dark);
          g.r(x, on ? 2 : 4, 3, 1, dragon ? '#666475' : '#fcaf86');
          g.r(x ? 10 : 3, 7, 3, 1, dragon ? '#df7aff' : '#2f201e');
        }
        g.r(5, 9, 6, 3, dark);
        g.r(5, on && dragon ? 14 : 12, 6, 1, base);
        for (const x of [6, 9]) g.p(x, 10, '#0d0a16');
      });
    }
    t['bell' + state] = make(g => {
      g.noise(WOOD, 55, 1, 1, 14, 2);
      const x = on ? 5 : 4;
      g.r(x + 3, 3, 2, 2, '#967653');
      g.r(x, 5, 8, 8, '#d4821c');
      g.r(x, 5, 7, 7, '#ffcc30');
      g.r(x + 1, 6, 2, 4, '#fff9a7');
      g.r(x - 1, 11, 10, 2, '#ffdc54');
      g.r(x + 3, 13, 2, 2, '#9d613a');
    });
  }
  t.jukebox = make(g => {
    g.copy(t.noteBlock);
    g.r(1, 1, 14, 13, '#975335');
    g.r(2, 2, 12, 4, '#bb774c');
    g.r(3, 3, 10, 2, '#251712');
    for (let x = 2; x < 14; x++) for (let y = 7; y < 14; y++) {
      if ((x + y) % 2 === 0) g.p(x, y, '#522620');
    }
  });
  t.tripwire = make(g => {
    g.r(0, 8, 16, 1, '#cdcccc');
    for (let i = 0; i < 16; i += 4) g.r(i, 7, 2, 1, '#777d83');
  });
  for (const key of ['command', 'structure']) {
    t[key] = make(g => {
      const cmd = key === 'command';
      g.noise(cmd ? ['#af7252', '#d39060', '#e6b384'] : ['#514453', '#64516a', '#796882'], 89);
      g.r(3, 3, 10, 10, '#373041');
      g.r(4, 4, 8, 8, cmd ? '#c7b4a8' : '#a89bb9');
      for (const x of [1, 13]) for (const y of [1, 13]) g.r(x, y, 2, 2, '#44374d');
      for (const x of [5, 8, 10]) {
        g.r(x, 6, 1, 4, cmd ? ['#bf3640', '#428f98', '#ac6e31'][[5,8,10].indexOf(x)] : '#46314a');
      }
    });
  }
  // 斑驳深板岩与矿洞木支护
  for (let v = 0; v < 4; v++) {
    t['rock' + v] = make(g => {
      g.copy(t.deepslate);
      for (let y = 0; y < 16; y += 4) {
        let x = -Math.floor(hash3(y, v, 84) * 8);
        while (x < 16) {
          const len = 5 + Math.floor(hash3(x, y, v) * 7);
          g.r(x, y, len, 1, '#32333c');
          g.r(x, y + 1, 1, 3, '#363641');
          g.r(x + 1, y + 1, len - 2, 1, hash3(x, y, v + 14) < 0.5 ? '#575660' : '#60606a');
          g.r(x + 2, y + 3, len - 3, 1, '#41414d');
          x += len;
        }
      }
    });
  }
  t.beam = make(g => {
    g.noise(['#50301e', '#60442c', '#754d2c', '#915e37'], 81, 4, 0, 8, 16);
    g.r(4, 0, 1, 16, '#bd874d');
    g.r(11, 0, 1, 16, '#381c10');
    g.r(6, 0, 1, 11, '#784721');
    g.r(8, 6, 1, 10, '#432a19');
    g.r(4, 2, 8, 2, '#3e3631');
    g.p(5, 2, '#afa18a');
    g.p(10, 2, '#827863');
  });
  t.mineSupport = make(g => {
    g.noise(['#6d4124', '#885930', '#a0703e'], 82, 0, 0, 16, 6);
    g.r(0, 0, 16, 1, '#ca9355');
    g.r(0, 5, 16, 1, '#341e15');
    g.r(6, 3, 9, 1, '#663719');
    g.r(0, 0, 1, 6, '#492d18');
  });
  // ---------- 铁轨与矿车 ----------
  const rail = (hi: string, lo: string, tie: string, strip?: string) =>
    make((g) => {
      for (const x of [1, 6, 11]) {
        g.r(x, 13, 4, 3, tie);
        g.r(x, 13, 4, 1, '#8a6a40');
      }
      g.r(0, 11, 16, 1, hi);
      g.r(0, 12, 16, 1, lo);
      if (strip) g.r(0, 14, 16, 1, strip);
    });
  t.rail = rail('#c6c6c6', '#7a7a7a', '#6b4c2a');
  t.poweredRailOn = rail('#f5d24e', '#b18a1c', '#6b4c2a', '#ff3b2a');
  t.poweredRailOff = rail('#d9b53e', '#9a7818', '#6b4c2a', '#5a1a12');
  t.activatorRailOn = rail('#c6c6c6', '#7a7a7a', '#7a2a1e', '#ff5a3a');
  t.activatorRailOff = rail('#c6c6c6', '#7a7a7a', '#5a2418', '#4a120c');
  const detector = (on: boolean) =>
    make((g) => {
      g.copy(t.rail);
      g.r(5, 10, 6, 1, '#9a9a9a');
      g.r(7, 9, 2, 1, on ? '#ff3b2a' : '#5a1a12');
    });
  t.detectorRailOn = detector(true);
  t.detectorRailOff = detector(false);

  t.minecart = make((g) => {
    g.noise(['#858585', '#767676', '#8e8e8e', '#6c6c6c'], 79, 1, 5, 14, 7);
    g.r(0, 4, 16, 2, '#a8a8a8');
    g.r(0, 4, 16, 1, '#ecebef');
    g.r(1, 6, 1, 4, '#b7bac2');
    g.r(14, 6, 1, 5, '#454450');
    g.r(3, 9, 9, 1, '#888a92');
    for (const x of [2, 13]) for (const y of [6, 10]) g.p(x, y, '#37343f');
    g.r(1, 8, 14, 1, '#5a5a5a');
    g.r(1, 11, 14, 1, '#4a4a4a');
    g.r(2, 12, 4, 3, '#2c2c2c');
    g.r(10, 12, 4, 3, '#2c2c2c');
    g.p(3, 13, '#7a7a7a');
    g.p(11, 13, '#7a7a7a');
  });

  return t;
}
