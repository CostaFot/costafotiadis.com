// What is painted on the things in the room, all drawn here on 2D canvases:
// the wood, the clock on the second monitor, a harmonograph print, the mats.
import * as THREE from 'three';

type Ctx = CanvasRenderingContext2D;
type RGB = [number, number, number];

export function paint(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---- noise: a hash on a grid, smoothed, a few octaves -----------------------
function hash(x: number, y: number) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx *= fx * (3 - 2 * fx);
  fy *= fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + hash(ix + 1, iy + 1)) * fx * fy;
}
const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

/** Wood with the grain along x; `planks` boards of it, each a little different. */
export function wood(w: number, h: number, dark: RGB, light: RGB, planks = 1) {
  return paint(w, h, (c) => {
    const img = c.createImageData(w, h);
    const board = h / planks;
    for (let y = 0; y < h; y++) {
      const k = Math.floor(y / board);
      const seam = planks > 1 ? Math.min(1, Math.min(y % board, board - (y % board)) / 1.6) : 1;
      const tone = planks > 1 ? (hash(k, 7) - 0.5) * 0.3 : 0;
      for (let x = 0; x < w; x++) {
        const u = x + k * 517;
        const v = y + k * 91;
        const warp = fbm(u * 0.0032, v * 0.011);
        const rings = Math.sin(v * 0.05 + warp * 15);
        const fibre = noise(u * 0.014, v * 0.85);
        const pore = noise(u * 0.045, v * 1.6) > 0.8 ? -0.16 : 0;
        const t = Math.max(0, Math.min(1, 0.5 + rings * 0.2 + (fibre - 0.5) * 0.42 + pore + tone)) * (0.35 + 0.65 * seam);
        const i = (y * w + x) * 4;
        for (let j = 0; j < 3; j++) img.data[i + j] = dark[j] + (light[j] - dark[j]) * t;
        img.data[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  });
}

/** A soft round fall-off, white on nothing: contact shadows and glows. */
export const falloff = () => paint(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.2})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});

/** Dark along the top, gone by the bottom, soft at the sides: the wall under the desk. */
export const drape = () => paint(256, 128, (c, w, h) => {
  const img = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const side = Math.min(1, Math.min(x, w - x) / 46);
    img.data[(y * w + x) * 4 + 3] = 255 * (1 - y / h) ** 1.5 * side * side * (3 - 2 * side);
  }
  c.putImageData(img, 0, 0);
});

/** The mat under the keyboard: woven cloth with a stitched edge. */
export const cloth = () => paint(1024, 420, (c, w, h) => {
  c.fillStyle = '#23243a';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) {
    c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`;
    c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
  }
  c.strokeStyle = '#ff8000';
  c.lineWidth = 3;
  c.setLineDash([9, 5]);
  c.strokeRect(9, 9, w - 18, h - 18);
});

/** One of the lab's pendulum drawings, printed: two swings per axis, dying out. */
export const harmonograph = () => paint(720, 940, (c, w, h) => {
  c.fillStyle = '#f3ecdf';
  c.fillRect(0, 0, w, h);
  const s = w * 0.4;
  const at = (t: number) => {
    const swing = (f: number, p: number, d: number) => Math.sin(f * t + p) * Math.exp(-d * t);
    return [
      w / 2 + (s * (swing(2, 0, 0.0038) + 0.35 * swing(5.003, 0.5, 0.004))) / 1.35,
      h * 0.48 + (s * (swing(2.002, 1.4, 0.0036) + 0.35 * swing(5, 2.1, 0.004))) / 1.35,
    ] as const;
  };
  c.lineWidth = 1.7;
  c.lineJoin = 'round';
  for (let k = 0; k < 60; k++) {
    c.strokeStyle = `hsla(${16 + k * 0.3}, 92%, ${40 + k * 0.08}%, 0.5)`;
    c.beginPath();
    for (let i = 0; i <= 400; i++) c.lineTo(...at(k * 7 + (i / 400) * 7));
    c.stroke();
  }
});

/** A beer mat off the guestbook's table, with somebody's mark on it. */
export const beerMat = (ink: string, marks: number[][]) => paint(256, 256, (c) => {
  c.fillStyle = '#f0e6d0';
  c.beginPath();
  c.arc(128, 128, 128, 0, 7);
  c.fill();
  c.strokeStyle = '#8c3a00';
  c.lineWidth = 20;
  c.beginPath();
  c.arc(128, 128, 111, 0, 7);
  c.stroke();
  c.strokeStyle = ink;
  c.lineWidth = 7;
  c.lineCap = c.lineJoin = 'round';
  for (const m of marks) {
    c.beginPath();
    for (let i = 0; i < m.length; i += 2) c.lineTo(m[i], m[i + 1]);
    c.stroke();
  }
});

// ---- the always-on display --------------------------------------------------
// The second monitor runs his AOD plugin: hours over minutes, the date, what is
// playing and its spectrum, on black. London time, like the bar's clock.
const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function aod() {
  const W = 432;
  const H = 768;
  const tex = paint(W, H, () => {});
  const c = (tex.image as HTMLCanvasElement).getContext('2d')!;
  const bars = new Float32Array(28);
  const mono = '"JetBrains Mono Variable", "JetBrains Mono", monospace';
  function draw(t: number) {
    const now = Object.fromEntries(parts.formatToParts(new Date()).map((p) => [p.type, p.value]));
    c.fillStyle = '#020204';
    c.fillRect(0, 0, W, H);
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#b9c0e6';
    c.font = `200 196px ${mono}`;
    c.fillText(now.hour, W / 2, 285);
    c.fillStyle = '#ff9a3c';
    c.fillText(now.minute, W / 2, 462);
    c.fillStyle = '#6f77a3';
    c.font = `400 23px ${mono}`;
    c.fillText(`${now.weekday} ${now.day} ${now.month}`, W / 2, 516);
    const bw = 9;
    const x0 = (W - bars.length * bw) / 2;
    for (let i = 0; i < bars.length; i++) {
      const want = Math.max(0.05, (0.5 + 0.5 * Math.sin(t * (2.1 + (i % 5) * 0.63) + i * 1.7)) * (0.35 + 0.65 * noise(t * 2.4, i * 0.31)) * (1 - i / 44));
      bars[i] += (want - bars[i]) * 0.45;
      const n = Math.round(bars[i] * 11);
      for (let k = 0; k < n; k++) {
        c.fillStyle = `hsl(${262 - k * 13}, 62%, ${46 + k * 1.6}%)`;
        c.fillRect(x0 + i * bw, 668 - k * 8, bw - 3, 5);
      }
    }
    tex.needsUpdate = true;
  }
  draw(0);
  return { tex, draw };
}
