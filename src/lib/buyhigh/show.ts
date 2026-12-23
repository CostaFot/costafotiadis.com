// The two set pieces, drawn on one fixed canvas over the whole page: the line
// falling out of the chart and through the floor, and the line leaving for the
// moon. Both are a function of the seconds since the click, so a slow phone
// skips frames and never runs late against the sound.
export const GREEN = '#1fd18a', RED = '#ff4d5e', PAPER = '#f6f1e3';
export const FALL = 1.15; // the line hits the bottom of the screen
export const MOON = 2.75; // it hits the moon
export const LAND = 4.7; // and the sky is handed back

type Pt = [number, number];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
/** The same made-up numbers every frame. */
const hash = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

function big(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, max: number, colour: string, tilt = 0) {
  c.save();
  c.translate(x, y); c.rotate(tilt);
  c.font = `800 ${size}px "Bricolage Grotesque Variable", "Bricolage Grotesque", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const w = c.measureText(text).width, k = Math.min(1, max / w);
  c.scale(k, k);
  c.lineWidth = size * 0.16; c.strokeStyle = '#0b0e11'; c.strokeText(text, 0, 0);
  c.fillStyle = colour; c.fillText(text, 0, 0);
  c.restore();
}
function trace(c: CanvasRenderingContext2D, pts: Pt[], colour: string, width: number) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = colour; c.globalAlpha = 0.25; c.lineWidth = width * 3.2; c.stroke();
  c.globalAlpha = 1; c.lineWidth = width; c.stroke();
}

/** The way down: jagged, faster and faster, from where the price was. */
export function plunge(head: Pt, right: number, floor: number): Pt[] {
  const out: Pt[] = [head], n = 15, x1 = Math.min(right - 26, head[0] + (right - head[0]) * 0.8);
  for (let i = 1; i <= n; i++) {
    const k = i / n, dead = i === n;
    out.push([head[0] + (x1 - head[0]) * k + (dead ? 0 : (hash(i) - 0.5) * 12), head[1] + (floor - head[1]) * k + (dead ? 0 : (i % 2 ? 1 : -1) * 13)]);
  }
  return out;
}
function upTo(pts: Pt[], k: number): Pt[] {
  const at = clamp(k) * (pts.length - 1), i = Math.floor(at), f = at - i;
  const out = pts.slice(0, i + 1);
  if (f && pts[i + 1]) out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]);
  return out;
}

/** t seconds into the crash. `past` is the chart up to the click, in screen pixels. */
export function crash(c: CanvasRenderingContext2D, W: number, H: number, t: number, past: Pt[], way: Pt[], lost: number, calm: boolean) {
  c.clearRect(0, 0, W, H);
  const k = calm ? 1 : clamp(t / FALL) ** 2.1, after = calm ? 9 : t - FALL;
  const red = after < 0 ? 0.3 * k : 0.3 * Math.exp(-after * 2.2);
  c.fillStyle = `rgba(190,10,30,${red})`; c.fillRect(0, 0, W, H);
  trace(c, past, GREEN, 3.5);
  const line = upTo(way, k), [hx, hy] = line[line.length - 1];
  trace(c, line, RED, 5);
  if (after < 0) { c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, hy, 7, 0, TAU); c.fill(); }
  else {
    // where it went through: cracks out of the hole, and what flew up
    const grow = calm ? 1 : ease(after / 0.16), [x, y] = way[way.length - 1], reach = Math.min(W, 900) * 0.62;
    c.strokeStyle = '#0b0e11'; c.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      let a = -Math.PI * (0.04 + (0.92 * i) / 10), px = x, py = y;
      const far = reach * (0.4 + hash(i, 1) * 0.6) * grow;
      for (let s = 0; s < 6; s++) {
        a += (hash(i, s + 2) - 0.5) * 0.7;
        const nx = px + (Math.cos(a) * far) / 6, ny = py + (Math.sin(a) * far) / 6;
        c.lineWidth = (6 - s) * 1.1 + 0.6; c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(px + 1.5, py + 1.5); c.lineTo(nx + 1.5, ny + 1.5); c.stroke();
        c.strokeStyle = '#0b0e11'; c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke();
        px = nx; py = ny;
      }
    }
    c.fillStyle = '#0b0e11'; c.beginPath(); c.ellipse(x, y + 4, 58 * grow, 24 * grow, 0, 0, TAU); c.fill();
    if (!calm && after < 2.4) for (let i = 0; i < 70; i++) {
      const a = -Math.PI * (0.08 + 0.84 * hash(i, 9)), v = H * (0.5 + hash(i, 10) * 1.15), s = 5 + hash(i, 11) * 17;
      const sx = x + Math.cos(a) * v * after, sy = y + Math.sin(a) * v * after + 1.15 * H * after * after;
      if (sy > H + 40) continue;
      c.save(); c.translate(sx, sy); c.rotate(after * (hash(i, 12) - 0.5) * 22);
      c.fillStyle = i % 3 ? RED : i % 2 ? '#0b0e11' : PAPER; c.fillRect(-s / 2, -s / 3, s, s * 0.66); c.restore();
    }
  }
  const pct = Math.round(lost * k), gone = calm ? 1 : 1 - ease((after - 1.5) / 0.5);
  if (gone > 0 && (calm ? t < 1.6 : true)) {
    const slam = after < 0 ? 1 : 1 + 0.35 * Math.exp(-after * 9);
    c.globalAlpha = gone;
    big(c, `-${pct}%`, W / 2, H * 0.4, Math.min(W * 0.34, H * 0.36) * (0.5 + 0.5 * k) * slam, W * 0.94, RED, after < 0 ? 0 : -0.06);
    c.globalAlpha = 1;
  }
}

/** t seconds into the way up. */
export function moon(c: CanvasRenderingContext2D, W: number, H: number, t: number, from: Pt, gain: number, words: string, calm: boolean) {
  c.clearRect(0, 0, W, H);
  if (calm) t = MOON + 1.2;
  const out = 1 - ease((t - LAND + 0.45) / 0.45);
  c.save();
  c.globalAlpha = out;
  // the sky: day for a blink, then none
  const up = clamp((t - 0.28) / (MOON - 0.28)), high = ease(up * 1.5);
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, `rgb(${22 - 18 * high},${52 - 45 * high},${120 - 98 * high})`);
  sky.addColorStop(1, `rgb(${70 - 60 * high},${150 - 134 * high},${220 - 180 * high})`);
  c.globalAlpha = out * ease((t - 0.2) / 0.3);
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const cam = up ** 1.7 * H * 9, speed = calm ? 0 : t < MOON ? up : 0;
  for (let i = 0; i < 130; i++) {
    const near = 0.15 + hash(i, 1) * 0.85, y = (hash(i, 2) * H + cam * near) % H;
    c.globalAlpha = out * high * (0.35 + near * 0.65); c.fillStyle = '#fff';
    c.fillRect(hash(i, 3) * W, y, 1 + near * 1.6, 1 + near * 1.6 + speed * near * 60);
  }
  for (let i = 0; i < 7; i++) {
    const y = -H * 0.25 - i * H * 0.33 + cam * 0.75, x = hash(i, 5) * W, r = 34 + hash(i, 6) * 46;
    if (y > H + 120 || y < -160) continue;
    c.globalAlpha = out * 0.9 * (1 - high * 0.7); c.fillStyle = '#fff';
    c.beginPath(); for (let j = 0; j < 5; j++) c.ellipse(x + (j - 2) * r * 0.75, y + (j % 2) * r * -0.35, r, r * 0.62, 0, 0, TAU); c.fill();
  }
  c.globalAlpha = out;
  // the moon comes down to meet it
  const R = Math.min(W, H) * 0.24, my = -R * 1.4 + ease((t - MOON + 1.1) / 1.1) * (R * 1.4 + H * 0.3), mx = W / 2;
  if (t > MOON - 1.2) {
    const hit = t - MOON, sx = hit > 0 && !calm ? Math.sin(hit * 34) * 9 * Math.exp(-hit * 5) : 0;
    c.fillStyle = '#e9e4d4'; c.beginPath(); c.arc(mx + sx, my, R, 0, TAU); c.fill();
    c.save(); c.clip();
    c.fillStyle = 'rgba(120,112,96,.32)';
    for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(mx + sx + (hash(i, 7) - 0.5) * R * 1.7, my + (hash(i, 8) - 0.5) * R * 1.7, R * (0.06 + hash(i, 9) * 0.15), 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(20,18,30,.34)'; c.beginPath(); c.arc(mx + sx + R * 0.95, my + R * 0.25, R * 1.25, 0, TAU); c.rect(mx + sx + R * 2.4, my - R, -R * 4.8, R * 2); c.fill('evenodd');
    c.restore();
  }
  // the line: from the bottom of the crash, off the top of everything
  const headY = t < MOON - 1.1 ? from[1] + (H * 0.42 - from[1]) * ease((t - 0.25) / 0.5) : H * 0.42 + (my + R * 0.86 - H * 0.42) * ease((t - MOON + 1.1) / 1.1);
  const headX = from[0] + (W / 2 - from[0]) * ease((t - 0.25) / 0.9);
  const pts: Pt[] = [];
  const bottom = t < 0.8 ? from[1] : H + 40;
  for (let i = 0; i <= 26; i++) {
    const y = bottom + (headY - bottom) * (i / 26), a = Math.floor((y + cam) / 34);
    pts.push([headX + (from[0] - headX) * (1 - i / 26) * (t < 0.8 ? 1 : 0) + (i === 26 ? 0 : (hash(a, 4) - 0.5) * 34), y]);
  }
  trace(c, pts, GREEN, 7);
  if (t < MOON) {
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(headX, headY - 24); c.lineTo(headX + 14, headY + 5); c.lineTo(headX - 14, headY + 5); c.fill();
  } else if (!calm) {
    const s = t - MOON;
    for (let i = 0; i < 150; i++) {
      const a = hash(i, 13) * TAU, v = H * (0.25 + hash(i, 14) * 0.85), drag = (1 - Math.exp(-s * 2.2)) / 2.2;
      const x = mx + Math.cos(a) * v * drag * 1.5, y = my + R * 0.86 + Math.sin(a) * v * drag * 1.5 + 190 * s * s;
      c.save(); c.translate(x, y); c.rotate(s * (hash(i, 15) - 0.5) * 18); c.scale(1, Math.cos(s * 9 + i));
      c.fillStyle = [GREEN, '#ffd34d', '#fff', '#ff8000'][i % 4]; c.fillRect(-6, -4, 12, 8); c.restore();
    }
    c.fillStyle = `rgba(255,255,255,${0.55 * Math.exp(-s * 7)})`; c.fillRect(0, 0, W, H);
  }
  const n = Math.round(gain * clamp((t - 0.3) / (MOON - 0.3)) ** 3), s = t - MOON;
  if (t > 0.5) big(c, `+${n.toLocaleString('en-GB')}%`, W / 2, H * 0.68, Math.min(W * 0.2, H * 0.22) * (s > 0 && !calm ? 1 + 0.3 * Math.exp(-s * 8) : 1), W * 0.92, GREEN);
  if (s > 0.35) big(c, words, W / 2, H * 0.68 + Math.min(W * 0.2, H * 0.22) * 0.78, Math.min(W * 0.09, 54), W * 0.9, '#fff', -0.03);
  c.restore();
}
