// The Android Trail's pictures, drawn a pixel at a time on a 232 by 112
// screen in the six colours an Apple II had in high resolution: black, white,
// green, purple, orange, blue. Anything in between is dithered. Nothing here
// is an image file; y grows down and `y` on a figure is the ground it stands on.
import GLYPHS from './glyphs.json' with { type: 'json' };

export const W = 232, H = 112, GROUND = 92;
export const PALETTE = ['#000000', '#ffffff', '#38cb33', '#c165f7', '#f2803a', '#2f9df7'];
const [K, WH, GR, PU, OR, BL] = [0, 1, 2, 3, 4, 5];
export type Ink = number | [number, number, number]; // a colour, or two and how much (0–16) of the second
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const RGBA = new Uint32Array(PALETTE.map((h) => { const n = parseInt(h.slice(1), 16); return (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16); }));

export class Pix {
  buf = new Uint8Array(W * H);
  ox = 0; oy = 0; flip = 0; // where the figure being drawn has its origin; flip mirrors it about a line
  set(x: number, y: number, c: Ink) {
    x = Math.round(x); y = Math.round(y);
    let v = c as number;
    if (typeof c !== 'number') v = BAYER[(y & 3) * 4 + (x & 3)] < c[2] ? c[1] : c[0];
    x += this.ox; y += this.oy;
    if (this.flip) y = 2 * this.flip - y;
    if (x >= 0 && y >= 0 && x < W && y < H && v >= 0) this.buf[y * W + x] = v;
  }
  clear(c = K) { this.buf.fill(c); this.ox = this.oy = this.flip = 0; }
  rect(x: number, y: number, w: number, h: number, c: Ink) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  disc(cx: number, cy: number, rx: number, ry: number, c: Ink, top = false) {
    for (let j = -Math.ceil(ry); j <= (top ? 0 : Math.ceil(ry)); j++) for (let i = -Math.ceil(rx); i <= Math.ceil(rx); i++)
      if ((i / (rx + 0.35)) ** 2 + (j / (ry + 0.35)) ** 2 <= 1) this.set(cx + i, cy + j, c);
  }
  ring(cx: number, cy: number, r: number, c: Ink, w = 1) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d <= r + 0.35 && d > r + 0.35 - w) this.set(cx + i, cy + j, c); }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Ink, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; if (w === 1) this.set(x, y, c); else this.rect(Math.round(x - (w - 1) / 2), Math.round(y - (w - 1) / 2), w, w, c); }
  }
  poly(pts: number[][], c: Ink) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs: number[] = [];
      pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if (a[1] <= y !== b[1] <= y) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= xs[i + 1]; x++) this.set(x, y, c);
    }
  }
  text(s: string, x: number, y: number, c: Ink, k = 1) {
    for (const ch of s) {
      const g = (GLYPHS as Record<string, number[]>)[ch] ?? (GLYPHS as Record<string, number[]>)['?'];
      g.forEach((col, i) => { for (let j = 0; j < 8; j++) if ((col >> j) & 1) this.rect(x + i * k, y + j * k, k, k, c); });
      x += 6 * k;
    }
  }
  centre(s: string, cx: number, y: number, c: Ink, k = 1) { this.text(s, Math.round(cx - (s.length * 6 * k - k) / 2), y, c, k); }
  at(x: number, y: number, draw: () => void) { const [a, b] = [this.ox, this.oy]; this.ox += Math.round(x); this.oy += Math.round(y); draw(); this.ox = a; this.oy = b; }
  blit(ctx: CanvasRenderingContext2D) {
    const img = ctx.createImageData(W, H);
    const out = new Uint32Array(img.data.buffer);
    for (let i = 0; i < out.length; i++) out[i] = RGBA[this.buf[i]];
    ctx.putImageData(img, 0, 0);
  }
}

const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const mod = (a: number, n: number) => ((a % n) + n) % n;

// ---------------------------------------------------------------------- figures

function ant(p: Pix, x: number, y: number, f: number) {
  p.at(x, y, () => {
    for (let i = 0; i < 3; i++) { const s = (f + i) % 2 ? 2 : -2; p.line(9 + i * 2, -6, 6 + i * 4 + s, -1, OR); p.line(6 + i * 4 + s, -1, 5 + i * 4 + s, 0, OR); }
    p.disc(19, -7, 6, 4, OR); p.disc(19, -8, 4, 1, [OR, WH, 6]);
    p.disc(11, -7, 3, 2, OR); p.disc(5, -8, 3, 3, OR);
    p.set(4, -9, K); p.line(3, -11, 0, -14, OR); p.line(5, -11, 3, -15, OR);
    p.line(2, -6, 0, -5, OR);
  });
}

function elephant(p: Pix, x: number, y: number, f: number) {
  p.at(x, y, () => {
    const s = f % 2 ? 1 : -1;
    p.rect(12 + s, -7, 3, 7, [BL, K, 7]); p.rect(23 + s, -7, 3, 7, [BL, K, 7]);
    p.disc(18, -12, 9, 7, BL);
    p.rect(10 - s, -8, 4, 8, BL); p.rect(20 - s, -8, 4, 8, BL);
    p.disc(7, -15, 5, 5, BL);
    p.disc(11, -15, 3, 5, [BL, PU, 9]); p.line(14, -18, 14, -12, K);
    p.line(3, -14, 1, -8, BL, 3); p.line(1, -7, 0, -4, BL, 2); p.line(-1, -4, -3, -5 + (f % 2), BL);
    p.line(4, -10, 1, -11, WH); p.set(5, -16, K);
    p.line(27, -14, 29, -8 + s, BL);
  });
}

function robot(p: Pix, x: number, y: number, f: number) {
  p.at(x, y, () => {
    p.rect(1, -4, 14, 4, PU); for (let i = 0; i < 5; i++) p.set(2 + ((i * 3 + f) % 13), -2, K);
    p.rect(3, -13, 10, 9, WH); p.rect(5, -11, 6, 3, [WH, BL, 8]); p.set(11, -6, OR);
    p.rect(2, -21, 11, 7, GR); p.rect(3, -19, 8, 3, K); p.rect(4 + ((f >> 1) % 6 > 2 ? 6 - ((f >> 1) % 6) : (f >> 1) % 6) * 2, -19, 2, 3, OR);
    p.line(8, -22, 8, -25, WH); p.set(8, -26, f % 4 < 2 ? OR : K);
    p.line(3, -10, -2, -8, WH); p.set(-3, -9, WH); p.set(-3, -7, WH);
  });
}

export type Pull = 'ants' | 'elephants' | 'robots';
export interface Rig { pull: Pull; people: boolean[]; orange?: boolean }
const COATS = [GR, PU, BL, OR, WH];

export function wagon(p: Pix, x: number, y: number, turn: number, o: { orange?: boolean; lit?: boolean } = {}) {
  p.at(x, y, () => {
    const light = o.orange ? OR : WH;
    // the torch: it thins out as it goes
    if (o.lit !== false) for (let i = 0; i < 44; i++) for (let j = -i * 0.24; j <= i * 0.24; j++) p.set(-i, -24 + j, [-1, light, Math.round(11 - i * 0.24)]);
    p.disc(23, -17, 20, 16, WH, true);
    for (const r of [12, 23, 34]) p.line(r, -30, r, -18, [WH, K, 6]);
    p.rect(3, -18, 40, 1, K);
    p.text('APK', 15, -28, o.orange ? OR : K);
    p.rect(3, -17, 40, 8, OR); p.rect(3, -13, 40, 1, K); p.rect(3, -17, 40, 1, [OR, WH, 8]);
    p.rect(1, -26, 4, 5, light); p.rect(4, -22, 1, 6, WH);
    for (const [cx, r] of [[11, 6], [34, 7]]) {
      p.disc(cx, -r, r, r, K); p.ring(cx, -r, r, WH, 2);
      for (let i = 0; i < 3; i++) { const a = turn / r + (i * Math.PI) / 3; p.line(cx - Math.cos(a) * (r - 1), -r - Math.sin(a) * (r - 1), cx + Math.cos(a) * (r - 1), -r + Math.sin(a) * (r - 1), WH); }
      p.rect(cx - 1, -r - 1, 2, 2, OR);
    }
  });
}

export function person(p: Pix, x: number, y: number, f: number, coat: Ink, hat = false) {
  p.at(x, y, () => {
    p.rect(1, -14, 4, 4, WH); p.set(2, -13, K);
    if (hat) { p.rect(-1, -15, 8, 1, OR); p.rect(1, -17, 4, 2, OR); }
    p.rect(1, -9, 4, 5, coat);
    if (f % 2) { p.line(1, -4, 0, -1, coat); p.line(4, -4, 5, -1, coat); p.line(0, -8, -1, -5, coat); } else { p.rect(1, -4, 1, 4, coat); p.rect(4, -4, 1, 4, coat); p.line(0, -8, 0, -5, coat); }
  });
}

function rig(p: Pix, x: number, y: number, off: number, r: Rig) {
  const f = Math.floor(off / 4);
  p.line(x - 6, y - 10, x + 5, y - 10, WH);
  if (r.pull === 'ants') { ant(p, x - 32, y, f); ant(p, x - 60, y, f + 1); }
  else if (r.pull === 'elephants') { elephant(p, x - 38, y, f); elephant(p, x - 70, y, f + 1); }
  else { robot(p, x - 22, y, f); robot(p, x - 42, y, f + 3); robot(p, x - 62, y, f + 5); }
  wagon(p, x, y, -off, { orange: r.orange });
  let i = 0;
  r.people.forEach((on, n) => { if (on) person(p, x + 50 + i++ * 11, y, f + n, COATS[n], !n); });
}

// ------------------------------------------------------------------- the country

const ridge = (x: number, seed: number) => {
  let h = 0, amp = 1;
  for (const w of [46, 23, 11, 5]) { const i = Math.floor(x / w), u = x / w - i; h += amp * (hash(i + seed * w) * (1 - u) + hash(i + 1 + seed * w) * u); amp *= 0.5; }
  return h / 1.875;
};

function sky(p: Pix, t: number, wet: boolean) {
  for (let i = 0; i < 46; i++) { const y = Math.floor(hash(i + 9) * 52); if ((i + Math.floor(t * 1.5)) % 17) p.set(Math.floor(hash(i) * W), y, i % 9 ? WH : BL); }
  if (wet) for (let i = 0; i < 70; i++) { const x = mod(hash(i) * W - t * 26, W), y = mod(hash(i + 50) * GROUND + t * 90, GROUND); p.line(x, y, x - 1, y + 3, BL); }
}

function land(p: Pix, off: number) {
  for (let x = 0; x < W; x++) {
    const a = Math.round(GROUND - 16 - ridge(x - off * 0.12 + 5000, 1) ** 1.5 * 66);
    for (let y = a; y < GROUND; y++) p.set(x, y, y < a + 1 ? WH : y < a + 4 + (hash(x) * 4) ? [PU, WH, 8] : [K, PU, y - a < 22 ? 9 : 5]);
    const b = Math.round(GROUND - 5 - ridge(x - off * 0.35 + 9000, 2) * 20);
    for (let y = b; y < GROUND; y++) p.set(x, y, y === b ? GR : [K, GR, 3]);
  }
  p.rect(0, GROUND, W, 1, GR);
  p.rect(0, GROUND + 1, W, H - GROUND - 1, K);
  for (let i = 0; i < 40; i++) { const x = mod(i * 37 + off, 300) - 30, y = GROUND + 3 + (i * 7) % 16; p.line(x, y, x + 3 + (i % 5), y, i % 3 ? GR : [K, GR, 8]); }
}

// What grows by the road, by year.
function prop(p: Pix, kind: number, x: number, y: number, t: number) {
  p.at(x, y, () => {
    if (kind === 0) { p.rect(5, -6, 2, 6, OR); for (let i = 0; i < 4; i++) p.poly([[6, -24 + i * 5], [0 + (3 - i), -15 + i * 4], [12 - (3 - i), -15 + i * 4]], i % 2 ? [GR, K, 5] : GR); } // a tree
    else if (kind === 1) { p.rect(0, -9, 22, 2, GR); p.rect(10, -12, 2, 3, WH); p.rect(2, -7, 2, 7, GR); p.rect(18, -7, 2, 7, GR); p.set(4 + Math.abs((t * 14) % 26 - 13), -12 - Math.abs((t * 28) % 12 - 6), WH); } // ping pong
    else if (kind === 2) { p.poly([[-2, -14], [10, -24], [22, -14]], OR); p.rect(0, -14, 21, 14, [K, PU, 8]); p.rect(3, -10, 6, 5, WH); p.rect(4, -9, 4, 3, BL); p.rect(13, -9, 5, 9, K); } // a house with a call going on
    else if (kind === 3) { p.rect(0, -26, 34, 26, [K, WH, 3]); p.rect(0, -26, 34, 1, WH); for (let i = 0; i < 4; i++) { p.rect(3 + i * 8, -22, 5, 22, K); for (let j = 0; j < 6; j++) p.set(4 + i * 8 + ((j * 3 + i) % 3), -20 + j * 3, hash(i * 9 + j + Math.floor(t * 3)) > 0.45 ? GR : OR); } p.disc(28, -31, 3, 2, [K, WH, 6]); p.disc(31, -36, 4, 2, [K, WH, 4]); } // a data centre
    else { p.poly([[-1, 0], [1, -6], [6, -8], [11, -5], [13, 0]], [BL, K, 5]); } // a rock
  });
}

export function grave(p: Pix, x: number, y: number, k = 1) {
  p.at(x, y, () => { p.disc(8 * k, -11 * k, 7 * k, 7 * k, WH, true); p.rect(k, -11 * k, 14 * k + 1, 11 * k, WH); p.rect(-2 * k, -1, 20 * k, 2, GR); });
}

export interface Travel { off: number; t: number; year: number; rig: Rig; wet: boolean; mark?: { id: string; near: number }; stone?: number }
export function travel(p: Pix, v: Travel) {
  p.clear(); sky(p, v.t, v.wet); land(p, v.off);
  for (let i = 0; i < 5; i++) {
    const x = mod(i * 83 + v.off * 0.6, 415) - 60;
    const era = v.year < 2014 ? 0 : v.year < 2020 ? 1 : v.year < 2023 ? 2 : 3;
    prop(p, i % 2 ? era : i === 2 ? 4 : 0, x, GROUND, v.t);
  }
  if (v.mark) p.at(-60 + v.mark.near * 78, 0, () => landmark(p, v.mark!.id, 0, GROUND, v.t));
  rig(p, 104, GROUND + 9, v.off, v.rig);
  if (v.stone !== undefined) grave(p, -20 + v.stone * (W + 40), GROUND + 17);
}

// --------------------------------------------------------------------- landmarks

const STONES: Record<string, string> = { ten: '10', twelve: '12', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17' };

export function landmark(p: Pix, id: string, x: number, y: number, t: number) {
  p.at(x, y, () => {
    const draw = SIGHTS[id];
    if (draw) draw(p, t);
    else if (STONES[id]) { DESSERTS[id]?.(p); stone(p, STONES[id]); }
    else if (id.startsWith('river')) { p.rect(-26, -3, 60, 4, BL); p.rect(-26, -3, 60, 1, WH); }
  });
}

function stone(p: Pix, n: string) {
  p.poly([[-17, 0], [-15, -46], [-9, -51], [11, -50], [16, -44], [18, 0]], [WH, K, 4]);
  p.poly([[-17, 0], [-15, -46], [-9, -51], [-6, -48], [-9, 0]], [WH, K, 9]);
  p.rect(-12, -40, 25, 20, K); p.text(n, -10, -37, WH, 2);
  p.line(-13, -8, 12, -8, [WH, K, 8]); p.line(-12, -5, 6, -5, [WH, K, 8]);
}

// What is behind the numbered stones.
const DESSERTS: Record<string, (p: Pix) => void> = {
  ten: (p) => { p.poly([[14, 0], [18, -8], [36, -8], [39, 0]], OR); p.disc(27, -9, 9, 4, [OR, WH, 5]); }, // quince tart
  twelve: (p) => { p.poly([[20, -14], [36, -14], [28, 0]], WH); p.disc(28, -16, 9, 7, BL); p.disc(25, -18, 4, 4, PU); }, // snow cone
  fourteen: (p) => { p.rect(16, -10, 24, 10, OR); p.rect(15, -13, 26, 4, [OR, WH, 7]); p.ring(24, -14, 3, WH); p.ring(33, -14, 3, WH); }, // upside down cake
  fifteen: (p) => { p.poly([[21, -14], [35, -14], [28, 0]], OR); p.disc(28, -18, 7, 7, WH); }, // vanilla ice cream
  sixteen: (p) => { for (let i = 0; i < 4; i++) p.poly([[16, -i * 3], [29, -7 - i * 3], [42, -i * 3], [29, 4 - i * 3]], i % 2 ? OR : [OR, WH, 8]); p.disc(29, -13, 3, 1, GR); }, // baklava
  seventeen: (p) => { p.disc(28, -9, 11, 9, OR); p.ring(28, -9, 8, WH); p.ring(28, -9, 4, WH); p.disc(28, -16, 7, 2, WH); }, // cinnamon bun
};

const SIGHTS: Record<string, (p: Pix, t: number) => void> = {
  froyo: (p) => {
    p.poly([[-15, -24], [15, -24], [10, 0], [-10, 0]], OR);
    for (let i = -2; i < 3; i++) p.line(i * 5.5, -24, i * 4, 0, WH);
    p.disc(0, -27, 18, 5, WH); p.disc(1, -34, 14, 5, WH); p.disc(-1, -40, 10, 4, WH); p.disc(1, -46, 6, 4, WH); p.line(1, -50, 4, -54, WH, 2);
    for (const [cx, cy, r] of [[0, -30, 15], [1, -37, 11], [0, -43, 7]]) p.line(cx - r, cy, cx + r, cy + 2, [WH, PU, 10]);
    for (const [x, y, c] of [[-9, -28, GR], [6, -29, OR], [-4, -35, BL], [8, -35, PU], [2, -41, GR]]) p.rect(x, y, 2, 1, c);
  },
  gingerbread: (p) => {
    p.line(-5, -24, -20, -31, OR, 8); p.line(5, -24, 20, -31, OR, 8); p.line(-5, -10, -11, -3, OR, 9); p.line(5, -10, 11, -3, OR, 9);
    p.disc(0, -20, 10, 13, OR); p.disc(0, -42, 11, 10, OR);
    p.disc(-4, -44, 1, 1, WH); p.disc(4, -44, 1, 1, WH); p.line(-5, -38, -2, -36, WH); p.line(-2, -36, 2, -36, WH); p.line(2, -36, 5, -38, WH);
    for (const y of [-25, -19, -13]) p.disc(0, y, 1, 1, GR);
    for (let i = 0; i < 4; i++) { p.set(-23 + i, -33 + (i % 2) * 2, WH); p.set(20 + i, -31 - (i % 2) * 2, WH); }
    for (let i = 0; i < 7; i++) { p.set(-15 + i, -3 + (i % 2), WH); p.set(9 + i, -3 + (i % 2), WH); }
  },
  honeycomb: (p, t) => {
    const hex = (cx: number, cy: number, c: Ink) => { const r = 9; const pts = [0, 1, 2, 3, 4, 5].map((i) => [cx + r * Math.cos((i * Math.PI) / 3 + Math.PI / 6), cy + r * Math.sin((i * Math.PI) / 3 + Math.PI / 6)]); p.poly(pts, c); pts.forEach((a, i) => { const b = pts[(i + 1) % 6]; p.line(a[0], a[1], b[0], b[1], OR, 2); }); };
    [[-16, -9], [0, -9], [16, -9], [-8, -23], [8, -23], [-16, -37], [0, -37], [16, -37], [-8, -50]].forEach(([x, y], i) => hex(x, y, i % 3 === 0 ? [OR, WH, 6] : i % 3 === 1 ? [K, OR, 6] : K));
    const bx = 26 + Math.sin(t * 2) * 5, by = -48 + Math.sin(t * 3.7) * 4;
    p.disc(bx, by, 4, 2, OR); p.line(bx - 1, by - 2, bx - 1, by + 2, K); p.line(bx + 2, by - 2, bx + 2, by + 2, K); p.disc(bx, by - 4, 2, Math.floor(t * 12) % 2 ? 2 : 1, WH);
  },
  ics: (p) => {
    for (const y of [-12, -45]) { p.rect(-22, y, 44, 12, [OR, K, 4]); p.rect(-22, y, 44, 1, OR); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) p.rect(-18 + i * 7, y + 3 + j * 4, 2, 2, K); }
    p.rect(-21, -33, 42, 21, WH); p.rect(-21, -16, 42, 4, [WH, BL, 6]);
    p.line(12, -14, 12, -8, WH, 3); p.line(-8, -14, -8, -10, WH, 2);
    p.disc(-6, -24, 1, 1, K); p.disc(6, -24, 1, 1, K); p.line(-3, -20, 3, -20, K);
  },
  jellybean: (p) => {
    p.rect(-18, -44, 36, 44, [K, WH, 1]); p.rect(-19, -44, 1, 43, WH); p.rect(18, -44, 1, 43, WH); p.rect(-18, -1, 36, 1, WH);
    p.rect(-15, -53, 30, 8, PU); p.rect(-15, -50, 30, 1, WH); p.rect(-17, -45, 34, 1, WH);
    const c = [GR, OR, BL, PU, WH];
    for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) { const x = -13 + i * 8.5 + (r % 2) * 3, y = -4 - r * 6; p.disc(x, y, 4, 2, c[(i * 2 + r) % 5]); p.set(x - 2, y - 1, WH); }
    p.line(-15, -40, -15, -10, WH);
  },
  kitkat: (p) => {
    for (let i = 0; i < 4; i++) { const x = -26 + i * 13, top = i === 3 ? -34 : -48; p.rect(x, top, 11, -top, OR); p.rect(x + 2, top + 2, 7, -top - 4, [OR, K, 5]); p.rect(x, top, 11, 1, WH); for (let y = -8; y > top + 8; y -= 11) p.rect(x + 3, y - 4, 5, 2, OR); }
    p.poly([[13, -34], [24, -34], [24, -40], [20, -36], [17, -41], [13, -37]], [WH, OR, 7]);
    p.at(33, -44, () => { p.rect(0, 0, 9, 14, OR); p.rect(1, 12, 7, 3, WH); });
    p.rect(-28, -6, 54, 6, WH); p.rect(-28, -6, 54, 1, BL);
  },
  lollipop: (p, t) => {
    p.rect(-1, -28, 3, 28, WH);
    for (let j = -18; j <= 18; j++) for (let i = -18; i <= 18; i++) { const d = Math.hypot(i, j); if (d <= 18.3) p.set(i, -38 + j, d > 17.2 ? WH : Math.sin(Math.atan2(j, i) * 3 + d * 0.42 - t * 0.6) > 0 ? PU : WH); }
  },
  marshmallow: (p, t) => {
    p.line(14, 0, 2, -40, OR, 2);
    for (const [x, y] of [[0, -44], [6, -24]]) { p.rect(x - 11, y - 8, 22, 15, WH); p.disc(x, y - 8, 11, 3, WH); p.disc(x, y + 7, 11, 3, [WH, OR, 7]); p.disc(x, y - 8, 7, 1, [WH, BL, 5]); }
    p.disc(-2, -45, 1, 1, K); p.disc(5, -45, 1, 1, K);
    for (let i = 0; i < 5; i++) { const h = 8 + 5 * Math.sin(t * 9 + i * 2); p.poly([[-24 + i * 5, 0], [-18 + i * 5, 0], [-21 + i * 5, -h]], i % 2 ? OR : [OR, WH, 8]); }
    p.line(-28, 0, 2, -2, [OR, K, 6], 2);
  },
  nougat: (p) => {
    p.poly([[-26, -8], [-18, -34], [26, -34], [20, -8]], WH); p.poly([[-26, -8], [20, -8], [20, 0], [-26, 0]], [WH, OR, 5]); p.poly([[20, 0], [20, -8], [26, -34], [27, -24]], [WH, K, 8]);
    for (let i = 0; i < 15; i++) p.disc(-17 + hash(i) * 34, -29 + hash(i + 30) * 18, 1 + (i % 2), 1, i % 3 ? OR : GR);
    p.poly([[-30, 2], [-26, -9], [-12, -9], [-14, 2]], BL); p.line(-26, -9, -12, -9, WH);
  },
  oreo: (p) => {
    p.disc(-8, -22, 22, 22, WH); p.disc(-8, -22, 20, 20, [K, BL, 3]); p.ring(-8, -22, 15, WH);
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; p.line(-8 + Math.cos(a) * 17, -22 + Math.sin(a) * 17, -8 + Math.cos(a) * 19, -22 + Math.sin(a) * 19, WH); }
    p.centre('8.0', -8, -26, WH);
    p.rect(17, -20, 9, 20, [K, BL, 3]); p.rect(26, -20, 4, 20, WH); p.rect(30, -20, 9, 20, [K, BL, 3]); p.rect(17, -21, 9, 1, WH); p.rect(30, -21, 9, 1, WH); p.rect(16, -20, 1, 20, WH); p.rect(39, -20, 1, 20, WH);
  },
  pie: (p, t) => {
    p.poly([[-26, -16], [26, -16], [19, 0], [-19, 0]], [WH, K, 6]); p.line(-26, -16, 26, -16, WH);
    p.disc(0, -17, 27, 13, OR, true); p.disc(0, -18, 23, 9, [OR, PU, 9], true);
    for (let i = -3; i < 4; i++) { p.line(i * 8 - 4, -18, i * 6 + 2, -27 + Math.abs(i), OR, 2); p.line(i * 8 + 4, -18, i * 6 - 2, -27 + Math.abs(i), OR, 2); }
    for (let i = -6; i < 7; i++) p.disc(i * 4, -17, 2, 1, i % 2 ? OR : [OR, WH, 8]);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) p.set(-10 + k * 10 + Math.sin(i * 0.7 + t * 3 + k) * 2, -33 - i, [K, WH, 13 - i]);
  },
};

// ------------------------------------------------------------------ whole screens

export function sight(p: Pix, id: string, t: number, r: Rig) {
  p.clear(); sky(p, t, false); land(p, 900 + id.length * 77);
  landmark(p, id, 58, GROUND, t);
  p.at(0, 9, () => { wagon(p, 118, GROUND, 0, { orange: r.orange }); });
  const x = 170; let i = 0;
  r.people.forEach((on, n) => { if (on) person(p, x + i++ * 12, GROUND + 9, 0, COATS[n], !n); });
}

export function title(p: Pix, t: number) {
  p.clear(); sky(p, t, false); land(p, t * 14);
  for (const [dy, c] of [[1, PU], [0, WH]] as const) { p.centre('THE', W / 2 + dy, 3 + dy, c); p.centre('ANDROID TRAIL', W / 2 + dy, 13 + dy, c, 2); }
  p.centre('2010 – 2026', W / 2, 32, OR);
  const k = Math.floor(t / 7) % 3;
  rig(p, 104, GROUND + 9, t * 40, { pull: (['ants', 'elephants', 'robots'] as const)[k], people: [true, true, true, true, true] });
}

// The river, the near bank on the right. `at` runs from 0 to 1 across; `how`
// is how it is going, and after `sunk` seconds of a bad one the wagon is over.
export function river(p: Pix, t: number, at: number, o: { rig: Rig; ft: number; ferry?: boolean; float?: boolean; sunk?: number }) {
  p.clear(); sky(p, t, false); land(p, 400);
  p.poly([[52, GROUND], [180, GROUND], [192, H], [40, H]], BL);
  const sink = at > 0.12 && at < 0.8 && !o.ferry ? Math.min(o.float ? 5 : 9, 2 + o.ft * 1.4) : 0;
  const x = 187 - at * 184, bob = at > 0.05 && at < 0.95 ? Math.round(Math.sin(t * 5)) : 0;
  const y = GROUND + 9 + sink + bob;
  if (o.sunk) {
    p.flip = (GROUND - 8 + y + Math.min(3, o.sunk * 2)) / 2; wagon(p, x, y, 0, { lit: false }); p.flip = 0; // wheels up
    for (let i = 0; i < 6; i++) p.rect(x - 10 + i * 13 - o.sunk * 6, GROUND + 6 + (i * 5) % 9 + Math.sin(t * 4 + i), 4, 4, i % 2 ? OR : WH);
  } else {
    if (o.ferry) { p.rect(x - 6, y - 1, 56, 4, OR); p.rect(x - 6, y - 1, 56, 1, WH); }
    wagon(p, x, y, at > 0.95 || at < 0.05 ? -t * 20 : 0, { orange: o.rig.orange });
    if (o.float) { p.rect(x, y - 11, 46, 3, WH); }
  }
  // the water closes over whatever is in it
  for (let j = 0; j < H - GROUND - 8; j++) { const yy = GROUND + 9 + j, a = 52 - (j + 9) * 0.6, b = 180 + (j + 9) * 0.6; for (let i = Math.ceil(a); i < b; i++) if (j > 0 || (i + Math.floor(t * 9)) % 9 < 5) p.set(i, yy, [BL, WH, Math.sin(i * 0.35 + j * 1.7 + t * 3) > 0.86 ? 9 : 0]); }
  for (let i = 0; i < 16; i++) { const xx = 52 + mod(i * 31 + t * 7, 122), yy = GROUND + 2 + (i * 5) % 7; p.line(xx, yy, xx + 5, yy, WH); }
}

export function tombstone(p: Pix, lines: string[], t: number) {
  p.clear(); sky(p, t, false);
  for (let x = 0; x < W; x++) { const a = Math.round(GROUND - 8 - ridge(x + 700, 1) ** 1.5 * 44); for (let y = a; y < H; y++) p.set(x, y, y === a ? PU : [K, PU, 3]); }
  p.rect(0, H - 8, W, 8, K); p.rect(0, H - 8, W, 1, GR);
  p.disc(W / 2, 50, 86, 44, WH, true); p.rect(W / 2 - 86, 50, 173, H - 58, WH);
  p.disc(W / 2, 50, 83, 41, K, true); p.rect(W / 2 - 83, 50, 167, H - 58, K);
  p.disc(W / 2, 50, 81, 39, WH, true); p.rect(W / 2 - 81, 50, 163, H - 59, WH);
  const y0 = Math.round(58 - (lines.length * 11) / 2);
  lines.forEach((l, i) => p.centre(l, W / 2, y0 + i * 11, K));
  for (let i = 0; i < 24; i++) { const x = 18 + i * 8.6; p.line(x, H - 8, x + (i % 3) - 1, H - 11 - (i % 3), GR); }
}

export function acceptance(p: Pix, t: number, r: Rig) {
  p.clear();
  // the sun coming up over it, the one time in the game the sky isn't black
  for (let y = 0; y < GROUND; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - 62, (y - 76) * 1.25); p.set(x, y, d < 25 ? WH : d < 28 ? OR : [K, d < 70 ? OR : PU, Math.max(0, Math.round(13 - d / 13))]); }
  for (let x = 0; x < W; x++) { const b = Math.round(GROUND - 6 - ridge(x + 4000, 2) * 22); for (let y = b; y < GROUND; y++) p.set(x, y, y === b ? WH : [K, GR, 10]); }
  p.rect(0, GROUND, W, H - GROUND, [GR, K, 5]); p.rect(0, GROUND, W, 1, GR);
  prop(p, 2, 24, GROUND + 2, t); prop(p, 0, 52, GROUND + 3, t); prop(p, 0, 6, GROUND + 4, t);
  wagon(p, 92, GROUND + 9, 0, { orange: r.orange, lit: false });
  let i = 0;
  r.people.forEach((on, n) => { if (on) person(p, 146 + i++ * 14, GROUND + 9 + (Math.floor(t * 4 + n * 1.7) % 4 === 0 ? -2 : 0), 0, COATS[n], !n); });
}

// ------------------------------------------------------------------- the bug hunt

export interface Bug { x: number; y: number; vx: number; vy: number; kind: 'bug' | 'heisen' | 'feature'; dead?: number }
export function field(p: Pix, t: number, bugs: Bug[], aim: { x: number; y: number }, shots: { x: number; y: number; t: number }[], hud: string) {
  p.clear();
  for (let i = 0; i < 60; i++) { const x = hash(i) * W, y = 14 + hash(i + 80) * (H - 18); p.line(x, y, x + 2, y - 2, [K, GR, 11]); p.set(x + 3, y - 1, GR); }
  for (const [x, y, k] of [[20, 44, 0], [196, 40, 0], [118, 70, 4], [54, 102, 0], [168, 104, 4], [92, 36, 4]]) prop(p, k, x, y, t);
  for (const b of bugs) {
    const f = Math.floor(t * 12);
    if (b.dead !== undefined) { if (t - b.dead < 1.2) { p.at(b.x, b.y, () => { p.line(-4, -4, 4, 4, OR); p.line(4, -4, -4, 4, OR); }); if (b.kind === 'feature') p.centre('FEATURE!', Math.min(W - 26, Math.max(26, b.x)), b.y - 14, WH); } continue; }
    if (b.kind === 'heisen' && Math.hypot(b.x - aim.x, b.y - aim.y) < 22 && f % 6) continue;
    p.at(b.x, b.y, () => {
      if (b.kind === 'feature') { const w = f % 4 < 2 ? 5 : 2; p.disc(-3, -1, w, 4, PU); p.disc(3, -1, w, 4, PU); p.line(0, -4, 0, 4, WH); return; }
      const c = b.kind === 'heisen' ? BL : OR, s = f % 2 ? 1 : -1, d = b.vx < 0 ? -1 : 1;
      for (let i = -1; i < 2; i++) { p.line(i * 3, 0, i * 3 + s, -6, c); p.line(i * 3, 0, i * 3 - s, 6, c); }
      p.disc(0, 0, 6, 4, c); p.line(-5, 0, 5, 0, K); p.disc(6 * d, 0, 2, 2, WH); p.line(7 * d, -2, 10 * d, -4, WH); p.line(7 * d, 2, 10 * d, 4, WH);
    });
  }
  for (const s of shots) if (t - s.t < 0.18) p.ring(s.x, s.y, 3 + Math.round((t - s.t) * 30), WH);
  const { x, y } = aim;
  for (const [a, b] of [[-7, -3], [3, 7]]) { p.line(x + a, y, x + b, y, WH); p.line(x, y + a, x, y + b, WH); }
  p.disc(x, y, 1, 1, OR);
  p.rect(0, 0, W, 11, K); p.text(hud, 3, 2, WH); p.rect(0, 11, W, 1, GR);
}
