// The Always-On Display showcase as a pure function of time: render(ms) puts
// the stage in the state it has at that moment, and scripts/showcase/render.mjs
// steps it frame by frame. Sizes, colours and timings follow the plugin's QML
// (Service.qml, BarWidget.qml in CostaFot/omarchy-aod) on omarchy-shell's
// defaults and the Tokyo Night theme, with the settings the terminal in the
// scene sets: the wallpaper behind the clock, now playing, the sound wave,
// unread icons, edge lighting, red at night, and the clock at 0.6 (the README's
// shots use about that; the default is 0.35). The track, its cover and the
// spectrum are made up, the way the README's demo track was.
//
// The desktop is 1280x720 and a camera frames it: close on the bar icon at the
// start and the end (the loop's seam, and the poster), pulled back while the
// screen is black. The keys pressed show in the corner, the way a screencast
// key display draws them.

const W = 800, H = 450, DW = 1280, DH = 720, BAR = 26, FPS = 30;
window.VIEWPORT = { width: W, height: H, scale: 2 };
const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const E = {
  linear: (t) => t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
};

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (i, j) => { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// A value over time: jumps and tweens, authored in time order.
class Track {
  constructor(v0) { this.v0 = v0; this.last = v0; this.segs = []; }
  set(t, v) { this.segs.push({ t0: t, t1: t, from: v, to: v, ease: E.linear }); this.last = v; return this; }
  to(t0, t1, v, ease = E.linear) { this.segs.push({ t0, t1, from: this.last, to: v, ease }); this.last = v; return this; }
  at(t) {
    let s = null;
    for (const g of this.segs) { if (g.t0 <= t) s = g; else break; }
    if (!s) return this.v0;
    if (t >= s.t1) return s.to;
    return s.from + (s.to - s.from) * s.ease((t - s.t0) / (s.t1 - s.t0));
  }
}

// ---- colours ---------------------------------------------------------------------
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const FG = hex('#a9b1d6'), URGENT = hex('#f7768e'), ACCENT = hex('#7aa2f7');
const mix = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u));
// Qt.lighter(c, 1.3): the HSV value times 1.3, the hue and saturation kept.
function lighter([r, g, b], f) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === 0) return [0, 0, 0];
  const v = Math.min(255, max * f), s = (max - min) / max;
  const k = v / max;
  return [r, g, b].map((c) => Math.round(v - (max - c) * k * (s > 0 ? 1 : 0)));
}
// Service.qml's Winamp ramp.
const RAMP = ['#2fbf1a', '#e0d010', '#ef3110'];
// The edge glow takes the most vivid colour of the app's icon.
const APPS = {
  discord: { glyph: '\u{f066f}', color: hex('#5865f2') },
  whatsapp: { glyph: '\u{f232}', color: hex('#25d366') },
};

// ---- the track -----------------------------------------------------------------------
const TRACK_LEN = 177;        // 2:57
const TRACK_AT = 82;          // 1:22 at t = 0
const clockText = (sec) => { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${s % 60 < 10 ? '0' : ''}${s % 60}`; };

// ---- the timeline ------------------------------------------------------------------
const keys = [];   // { t, label, kind: 'key' | 'mouse' }
const rings = [];  // { t, x, y }
const pulses = []; // { t, app }
const cam = { s: new Track(1), cx: new Track(0), cy: new Track(0) };
const cx = new Track(0), cy = new Track(0);
const T = {};

// Edge lighting: in to full (350, OutCubic), down to 0.35 and up again (700
// each, InOutSine), held 700, out over 1400 (InCubic).
function glowAt(t) {
  let p = null;
  for (const g of pulses) if (g.t <= t) p = g;
  if (!p) return { o: 0, app: null };
  const d = t - p.t;
  let o;
  if (d < 350) o = E.outCubic(d / 350);
  else if (d < 1050) o = 1 - 0.65 * E.inOutSine((d - 350) / 700);
  else if (d < 1750) o = 0.35 + 0.65 * E.inOutSine((d - 1050) / 700);
  else if (d < 2450) o = 1;
  else if (d < 3850) o = 1 - E.inCubic((d - 2450) / 1400);
  else o = 0;
  return { o, p };
}

function build(geo) {
  const A = { s: 1.3, cx: DW - W / 2 / 1.3, cy: 0 };
  const FULL = { s: W / DW, cx: DW / 2, cy: DH / 2 };
  const CLOSE = { s: geo.stackScale, cx: DW / 2, cy: DH / 2 };
  for (const k of ['s', 'cx', 'cy']) cam[k].v0 = cam[k].last = A[k];
  const move = (t0, t1, to) => {
    cam.s.to(t0, t1, to.s, E.inOutCubic); cam.cx.to(t0, t1, to.cx, E.inOutCubic); cam.cy.to(t0, t1, to.cy, E.inOutCubic);
  };
  const REST = [geo.iconX - 130, 150];
  cx.v0 = cx.last = REST[0]; cy.v0 = cy.last = REST[1];

  // A click on the monitor icon blacks out the monitor its bar is on.
  cx.to(250, 1050, geo.iconX, E.inOutCubic); cy.to(250, 1050, geo.iconY, E.inOutCubic);
  T.on = 1250;
  rings.push({ t: T.on, x: geo.iconX, y: geo.iconY });
  keys.push({ t: T.on, label: 'Left click', kind: 'mouse' });
  move(1450, 2650, FULL);

  // Two notifications: the edges glow in the app's colour and its icon stays
  // under the date until it is dismissed or clicked.
  T.discord = 4000; pulses.push({ t: T.discord, app: 'discord' });
  T.whatsapp = 7700; pulses.push({ t: T.whatsapp, app: 'whatsapp' });

  // In on the clock; the minute tick crosses 22:00, the start of the night
  // without Sunset Night Light, and it all fades to red over 3 s.
  move(11400, 12800, CLOSE);
  T.tick = 12600;

  // Esc on the focused screen brings the desktop back, the video still playing.
  T.off = 16600;
  keys.push({ t: T.off, label: 'Esc', kind: 'key' });
  move(16800, 17700, FULL);
  cx.to(17500, 18400, REST[0], E.inOutCubic); cy.to(17500, 18400, REST[1], E.inOutCubic);
  move(18200, 19500, A);
  window.DURATION = 19800;
}

// ---- the spectrum --------------------------------------------------------------------
// 48 bars, bass on the left as Winamp drew mono (Service.qml's `bars` look), cava's
// smoothing, and the caps: up with the bar, a 0.4 s hang, then falling at
// 3 heights/s² (waveFalloff 1). Made up from a beat, worked out once per frame.
const BARS = 48;
let SPEC = null;
function buildSpectrum(duration) {
  const n = Math.ceil((duration / 1000) * FPS) + 2;
  const beat = 60 / 112;
  const levels = new Array(BARS).fill(0), peaks = new Array(BARS).fill(0), speed = new Array(BARS).fill(0), hold = new Array(BARS).fill(0);
  const out = [];
  for (let f = 0; f < n; f++) {
    const t = f / FPS, dt = 1 / FPS;
    const ph = (t % beat) / beat, bi = Math.floor(t / beat);
    const kick = Math.exp(-ph * 7);
    const snare = bi % 2 === 1 ? Math.exp(-ph * 8) : 0;
    const hp = (t % (beat / 2)) / (beat / 2), hat = Math.exp(-hp * 12);
    const lead = 0.5 + 0.5 * Math.sin(t * 2.3), c = 0.32 + 0.12 * Math.sin(t * 0.8);
    const frame = { l: [], p: [] };
    for (let i = 0; i < BARS; i++) {
      const x = i / (BARS - 1);
      let v = 0.2 + 0.3 * (1 - x)
        + kick * 0.6 * Math.exp(-x * 6)
        + snare * 0.45 * Math.exp(-((x - 0.5) ** 2) / 0.025)
        + hat * 0.25 * clamp((x - 0.6) / 0.3, 0, 1)
        + lead * 0.4 * Math.exp(-((x - c) ** 2) / 0.005)
        + 0.1 * Math.sin(t * 1.7 + i * 1.3) + 0.08 * Math.sin(t * 3.1 + i * 0.7)
        + (hash(i, f) - 0.5) * 0.34;
      if (hash(i + 99, f >> 2) > 0.97) v += 0.35;
      v = clamp(v * 0.9, 0, 1);
      levels[i] += (v - levels[i]) * 0.6;
      const lv = levels[i];
      if (lv >= peaks[i]) { peaks[i] = lv; speed[i] = 0; hold[i] = t + 0.4; }
      else if (t > hold[i]) { speed[i] += 3 * dt; peaks[i] = Math.max(lv, peaks[i] - speed[i] * dt); }
      frame.l.push(lv); frame.p.push(peaks[i]);
    }
    out.push(frame);
  }
  SPEC = out;
}

function drawWave(t) {
  const cv = els.wave, ctx = cv.getContext('2d');
  const k = cv.width / 380, w = 380, h = 50;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const fr = SPEC[clamp(Math.round((t / 1000) * FPS), 0, SPEC.length - 1)];
  const bw = 4, pitch = bw * 2, cap = Math.max(1, Math.round(bw * 0.4)), top = h - cap - 1;
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, RAMP[0]); grad.addColorStop(0.55, RAMP[1]); grad.addColorStop(1, RAMP[2]);
  ctx.fillStyle = grad;
  for (let i = 0; i < BARS; i++) {
    const bh = Math.round(fr.l[i] * top);
    if (bh > 0) ctx.fillRect(i * pitch, h - bh, bw, bh);
  }
  // Winamp's caps were a light grey over the coloured bars.
  ctx.fillStyle = `rgb(${FG})`;
  for (let i = 0; i < BARS; i++) {
    const ph = Math.round(fr.p[i] * top);
    if (ph > 0) ctx.fillRect(i * pitch, h - ph - cap - 1, bw, cap);
  }
}

// Service.qml's Segments: seven segments per digit, bit 0 the top, clockwise, bit 6 the middle.
const SEG = { 0: 0x3f, 1: 0x06, 2: 0x5b, 3: 0x4f, 4: 0x66, 5: 0x6d, 6: 0x7d, 7: 0x07, 8: 0x7f, 9: 0x6f, '-': 0x40 };
function segments(ctx, text, x0, size) {
  const t = Math.max(1, Math.round(size * 0.11)), g = Math.max(0.5, t * 0.25), sp = Math.round(size * 0.14);
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  let x = x0;
  for (const ch of text) {
    if (ch === ':') {
      for (const f of [0.3, 0.7]) rr(x, size * f - t / 2, t, t, t / 4);
      x += t + sp; continue;
    }
    const gw = Math.round(size * 0.52), p = SEG[ch] || 0, h = size;
    for (let i = 0; i < 7; i++) {
      if (!((p >> i) & 1)) continue;
      const across = i === 0 || i === 3 || i === 6;
      const sx = across ? t / 2 + g : i === 1 || i === 2 ? gw - t : 0;
      const sy = i === 0 ? 0 : i === 3 ? h - t : i === 6 ? (h - t) / 2 : i === 1 || i === 5 ? t / 2 + g : h / 2 + g;
      rr(x + sx, sy, across ? gw - t - 2 * g : t, across ? t : h / 2 - t / 2 - 2 * g, t / 3);
    }
    x += gw + sp;
  }
  return x - sp - x0;
}
const segWidth = (text, size) => {
  const t = Math.max(1, Math.round(size * 0.11)), sp = Math.round(size * 0.14);
  return [...text].reduce((w, ch) => w + (ch === ':' ? t : Math.round(size * 0.52)), 0) + sp * (text.length - 1);
};

let lastTime = '';
function drawTrackTime(pos) {
  const key = clockText(pos);
  if (key === lastTime) return;
  lastTime = key;
  const cv = els.ntime, ctx = cv.getContext('2d'), k = cv.width / 252;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, 252, 14);
  ctx.fillStyle = `rgb(${FG})`;
  const e = clockText(pos), tot = clockText(TRACK_LEN), size = 14, sp = 10;
  const ew = segments(ctx, e, 0, size);
  const tw = segWidth(tot, size);
  segments(ctx, tot, 252 - tw, size);
  const bx = ew + sp, bw = 252 - ew - tw - sp * 2;
  ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.roundRect(bx, 6, bw, 2, 1); ctx.fill();
  ctx.globalAlpha = 1; ctx.beginPath(); ctx.roundRect(bx, 6, bw * Math.min(1, pos / TRACK_LEN), 2, 1); ctx.fill();
}

// ---- the made-up cover ---------------------------------------------------------------
function drawArt(cv, w, h, scale, seed = 3) {
  cv.width = Math.round(w * scale); cv.height = Math.round(h * scale);
  const ctx = cv.getContext('2d');
  ctx.scale(scale, scale);
  const hz = h * 0.64, rnd = mulberry32(seed);
  const sky = ctx.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#1b0b3a'); sky.addColorStop(0.45, '#5a1f7a'); sky.addColorStop(0.8, '#c8467e'); sky.addColorStop(1, '#f59a6a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, hz);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255,255,255,${(0.2 + rnd() * 0.6).toFixed(2)})`;
    ctx.fillRect(rnd() * w, rnd() * hz * 0.55, 1, 1);
  }
  // The sun, striped across its lower half.
  const r = h * 0.24, sx = w / 2, sy = hz - h * 0.02;
  const sun = document.createElement('canvas'); sun.width = cv.width; sun.height = cv.height;
  const s = sun.getContext('2d'); s.scale(scale, scale);
  const sg = s.createLinearGradient(0, sy - r, 0, sy + r * 0.2);
  sg.addColorStop(0, '#ffe08a'); sg.addColorStop(1, '#ff4f8b');
  s.fillStyle = sg; s.beginPath(); s.arc(sx, sy, r, 0, Math.PI * 2); s.fill();
  s.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 6; k++) { const y = sy - r * 0.15 + k * r * 0.17; s.fillRect(sx - r, y, 2 * r, 1.2 + k * 0.9); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sun, 0, 0); ctx.restore();
  // Two ranges of mountains.
  const range = (base, amp, col, n) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, hz);
    for (let i = 0; i <= n; i++) ctx.lineTo((i / n) * w, base - rnd() * amp);
    ctx.lineTo(w, hz); ctx.closePath(); ctx.fill();
  };
  range(hz - h * 0.06, h * 0.14, '#4a1f6e', 9);
  range(hz - h * 0.01, h * 0.08, '#2a1048', 14);
  // The grid floor.
  ctx.fillStyle = '#12082a'; ctx.fillRect(0, hz, w, h - hz);
  ctx.strokeStyle = 'rgba(255, 79, 180, 0.65)'; ctx.lineWidth = 0.8;
  for (let i = -12; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(w / 2 + i * w * 0.02, hz); ctx.lineTo(w / 2 + i * w * 0.16, h); ctx.stroke(); }
  for (let k = 1; k < 9; k++) { const y = hz + (h - hz) * Math.pow(k / 8, 1.8); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
}

// ---- render -----------------------------------------------------------------------
const els = {};
let lastStack = '', lastKeys = '', lastRed = -1, lastAod = '', lastClock = '';

function render(t) {
  const on = t >= T.on && t < T.off;

  // Camera, clamped to the desktop.
  const sc = cam.s.at(t);
  const hw = W / 2 / sc, hh = H / 2 / sc;
  const ccx = clamp(cam.cx.at(t), hw, DW - hw), ccy = clamp(cam.cy.at(t), hh, DH - hh);
  els.cam.style.transform = `translate(${W / 2 - ccx * sc}px, ${H / 2 - ccy * sc}px) scale(${sc})`;

  // The minute tick, on the bar and on the clock.
  const late = t >= T.tick;
  const clk = late ? '22:00' : '21:59';
  if (clk !== lastClock) { lastClock = clk; els.barclock.textContent = `Sun 29 Nov  ${clk}`; els.clock.textContent = clk; }

  // The bar icon: the urgent colour while the monitor is out, 0.9 while pressed.
  const pressed = t >= T.on - 60 && t < T.on + 110;
  const ak = `${on}|${pressed}`;
  if (ak !== lastAod) {
    lastAod = ak;
    els.aodglyph.style.color = `rgb(${on ? URGENT : FG})`;
    els.aodglyph.style.transform = `scale(${pressed ? 0.9 : 1})`;
  }

  // The black layer: in over 180 ms, out over 120, both OutCubic.
  const vo = on ? E.outCubic(clamp((t - T.on) / 180, 0, 1)) : t >= T.off ? 1 - E.outCubic(clamp((t - T.off) / 120, 0, 1)) : 0;
  els.veil.style.opacity = vo.toFixed(3);
  els.veil.style.visibility = vo > 0 ? 'visible' : 'hidden';

  // Red: a 3 s InOutQuad from the minute tick, the wallpaper at half while red.
  const red = late ? E.inOutQuad(clamp((t - T.tick) / 3000, 0, 1)) : 0;
  if (red !== lastRed) {
    lastRed = red;
    const c = [1, 0x20 / 255, 0x15 / 255], k = 1.3, L = [0.299, 0.587, 0.114];
    const m = [];
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) m.push(((r === col ? 1 : 0) * (1 - red) + red * k * c[r] * L[col]).toFixed(4));
      m.push('0', '0');
    }
    m.push('0', '0', '0', '1', '0');
    els.redm.setAttribute('values', m.join(' '));
    els.face.style.filter = red > 0 ? 'url(#red)' : 'none';
    els.wp.style.opacity = (0.4 * (1 - 0.5 * red)).toFixed(3);
  }

  // Unread icons, newest first, under the date.
  const unread = pulses.filter((p) => p.t <= t).sort((a, b) => b.t - a.t).map((p) => p.app);
  const sk = unread.join(',');
  if (sk !== lastStack) {
    lastStack = sk;
    els.unread.style.display = unread.length ? 'flex' : 'none';
    els.unread.innerHTML = unread.map((a) => `<span class="ui" style="color:rgb(${APPS[a].color})">${APPS[a].glyph}</span>`).join('');
    // The column sits centred on the screen, so it moves up when it grows.
    const w = els.stack.offsetWidth, h = els.stack.offsetHeight;
    els.stack.style.left = `${Math.round(clamp(DW / 2 - w / 2, 0, DW - w))}px`;
    els.stack.style.top = `${Math.round(clamp(DH / 2 - h / 2, 0, DH - h))}px`;
  }

  // The glow: the app's colour, tweened over 200 ms from the last one.
  const g = glowAt(t);
  els.glow.style.opacity = g.o.toFixed(3);
  if (g.p) {
    const i = pulses.indexOf(g.p), prev = i > 0 ? APPS[pulses[i - 1].app].color : ACCENT;
    const tint = mix(prev, APPS[g.p.app].color, clamp((t - g.p.t) / 200, 0, 1));
    els.band.style.borderColor = `rgb(${tint})`;
    els.line.style.borderColor = `rgb(${lighter(tint, 1.3)})`;
  }

  // The song keeps playing: the video on the desktop and the line under the clock.
  const pos = TRACK_AT + t / 1000;
  els.vtime.textContent = `${clockText(pos)} / ${clockText(TRACK_LEN)}`;
  const frac = `${((pos / TRACK_LEN) * 100).toFixed(2)}%`;
  els.vfill.style.width = frac; els.vdot.style.left = frac;
  if (vo > 0) { drawTrackTime(pos); drawWave(t); }

  // Click rings.
  let r = null;
  for (const k of rings) if (k.t <= t && t < k.t + 420) r = k;
  if (r) {
    const v = (t - r.t) / 420, d = 10 + 34 * E.outCubic(v);
    Object.assign(els.ring.style, { opacity: String(1 - v), width: `${d}px`, height: `${d}px`, left: `${r.x - d / 2}px`, top: `${r.y - d / 2}px` });
  } else els.ring.style.opacity = '0';

  // The cursor: hidden over the black (the overlay's BlankCursor).
  const px = cx.at(t), py = cy.at(t);
  els.cursor.style.visibility = on && t > T.on + 110 ? 'hidden' : 'visible';
  els.cursor.style.transform = `translate(${px - HOT[0]}px, ${py - HOT[1]}px)`;

  // Keys: the latest, held 1.4 s, then a 300 ms fade.
  let k = null;
  for (const x of keys) if (x.t <= t) k = x;
  let ko = 0, html = '';
  if (k) {
    ko = 1 - clamp((t - k.t - 1400) / 300, 0, 1);
    const pop = clamp((t - k.t) / 90, 0, 1);
    const face = k.kind === 'mouse' ? `<span class="m">\u{f037d}</span>${esc(k.label)}` : esc(k.label);
    html = `<span class="k" style="opacity:${pop.toFixed(2)};transform:scale(${(0.85 + 0.15 * E.outCubic(pop)).toFixed(3)})">${face}</span>`;
  }
  if (html !== lastKeys) { lastKeys = html; els.keys.innerHTML = html; }
  els.keys.style.opacity = String(ko);
}
// Adwaita's hotspot at 96 px (/cursors/default.json), drawn at 32.
const HOT = [12 * 32 / 96, 4 * 32 / 96];

const TERM = [
  ['background', 'wallpaper'], ['nowPlaying', 'true'], ['soundWave', 'true'], ['notificationIcons', 'true'],
  ['edgeLighting', 'true'], ['nightMode', 'night'], ['textOpacity', '0.6'],
];

window.ready = (async () => {
  for (const n of ['cam', 'barclock', 'aodglyph', 'veil', 'face', 'wp', 'stack', 'clock', 'unread', 'cover', 'ntime', 'wave', 'glow',
    'redm', 'vtime', 'vfill', 'vdot', 'ring', 'cursor', 'keys']) els[n] = $(n);
  els.band = els.glow.querySelector('.band'); els.line = els.glow.querySelector('.line');

  // Stars, the same every time, drawn at 3x so the camera's zoom keeps them round,
  // and again on the always-on display's copy of the wallpaper.
  const rnd = mulberry32(7), stars = $('stars'), sx = stars.getContext('2d');
  stars.width = DW * 3; stars.height = DH * 3; sx.scale(3, 3);
  for (let i = 0; i < 110; i++) {
    const x = rnd() * DW, y = BAR + rnd() * (DH - BAR), r = rnd() < 0.15 ? 1.2 : 0.7, a = 0.2 + rnd() * 0.5;
    sx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
    sx.beginPath(); sx.arc(x, y, r, 0, Math.PI * 2); sx.fill();
  }
  const wps = $('wpstars'); wps.width = stars.width; wps.height = stars.height; wps.getContext('2d').drawImage(stars, 0, 0);

  // The terminal: the settings this take uses, as the CLI sets them.
  $('term').innerHTML = TERM.map(([k, v]) =>
    `<span class="p">~ ❯</span> <span class="c">omarchy-shell aod set ${k} ${v}</span>\n<span class="o">${k} = ${v}</span>`).join('\n') +
    '\n<span class="p">~ ❯</span> <span class="cur"></span>';

  // The made-up track: the video, its thumbnails, the cover under the clock.
  drawArt($('art'), 597, 336, 3);
  drawArt(els.cover, 60, 60, 3);
  drawArt($('fav'), 12, 12, 4);
  drawArt($('avatar'), 22, 22, 3, 11);
  const next = $('next');
  const hues = [['#3b1f6e', '#e0557a'], ['#0e3a5c', '#3fb6c7'], ['#4a2a12', '#e0a35c']];
  next.innerHTML = hues.map(([a, b], i) =>
    `<div class="it"><div class="th" style="background:linear-gradient(160deg, ${a}, ${b})"></div>` +
    `<div class="ln"><i style="width:${[220, 180, 240][i]}px"></i><i style="width:${[120, 150, 100][i]}px;opacity:.6"></i></div></div>`).join('');

  els.ntime.width = 252 * 3; els.ntime.height = 14 * 3;
  els.wave.width = 380 * 3; els.wave.height = 50 * 3;

  await Promise.all(['/cursors/default.png'].map((src) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); }));
  await document.fonts.load('300 144px "JetBrains Mono"');
  await document.fonts.load('25px "JetBrains Mono"');
  await document.fonts.ready;

  // Lay the column out with both icons, for the zoom that frames it.
  els.unread.style.display = 'flex';
  els.unread.innerHTML = '<span class="ui">x</span>';
  const stackH = els.stack.offsetHeight;
  els.unread.style.display = 'none'; els.unread.innerHTML = '';

  const icon = $('aod').getBoundingClientRect();
  build({ iconX: icon.left + icon.width / 2, iconY: BAR / 2, stackScale: Math.min(1.1, H / (stackH + 100)) });
  buildSpectrum(window.DURATION);
  lastStack = 'x'; lastKeys = lastAod = lastClock = lastTime = ''; lastRed = -1;
  render(0);
  return window.DURATION;
})();
window.render = render;

// Scrub in a browser: ?t=12.5 freezes there, ?play plays it in real time.
const qs = new URLSearchParams(location.search);
window.ready.then(() => {
  if (qs.has('t')) render(parseFloat(qs.get('t')) * 1000);
  if (qs.has('play')) {
    const t0 = performance.now();
    const tick = (now) => { render((now - t0) % window.DURATION); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
});
