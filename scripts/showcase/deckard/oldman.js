// The old man, his hat, his pencil and what he writes with it: a port of the
// app's own drawing code (mascot/ and pencil/ in CostaFot/deckard) from Compose
// to a canvas, with the same paths, colours, timings and seeds. Everything is in
// the phone's pixels, D of them to a dp, as it is there. Kotlin names are kept,
// so a change over there is easy to find here.

const D = 2.625; // 420 dpi
/** How many pixels of the canvas one of the phone's takes up, which the scene sets: a canvas filter does not follow the transform. */
const OUT = { k: 1 };
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, f) => a + (b - a) * f;
const pt = (x, y) => ({ x, y });
const mixPt = (a, b, f) => pt(mix(a.x, b.x, f), mix(a.y, b.y, f));
const add = (a, b) => pt(a.x + b.x, a.y + b.y);
const rect = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top, cx: (left + right) / 2, cy: (top + bottom) / 2 });

// ---- Motion.kt ------------------------------------------------------------------
function bezier(x1, y1, x2, y2) {
  const c = (t, a, b) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (c(m, x1, x2) < x) lo = m; else hi = m; }
    return c((lo + hi) / 2, y1, y2);
  };
}
const fastOutSlowIn = bezier(0.4, 0, 0.2, 1);
const ramp = (t, from, length) => fastOutSlowIn(clamp((t - from) / length, 0, 1));
function springy(t, from, stiffness = 15, damping = 9) {
  const s = (t - from) / 1000;
  if (s <= 0) return 0;
  return 1 - Math.exp(-damping * s) * (Math.cos(stiffness * s) + (damping / stiffness) * Math.sin(stiffness * s));
}
/** Compose's spring(dampingRatio, stiffness) from 0 to 1, t in ms. */
function spring(t, ratio, stiffness) {
  if (t <= 0) return 0;
  const s = t / 1000, w = Math.sqrt(stiffness), wd = w * Math.sqrt(1 - ratio * ratio);
  return 1 - Math.exp(-ratio * w * s) * (Math.cos(wd * s) + ((ratio * w) / wd) * Math.sin(wd * s));
}

// ---- Wizard.kt: the drawing. The point between his eyes is 0, 0 ----------------------
const P = (d) => new Path2D(d);
const W = {
  hat: P('M-42 -54 C-37 -91 -26 -125 2 -144 C18 -155 46 -154 62 -135 C50 -136 38 -131 31 -119 C36 -99 40 -77 42 -55 Z'),
  hatFold: P('M31 -119 C36 -99 40 -77 42 -55 L18 -53 C20 -81 16 -105 2 -125 C12 -119 22 -117 31 -119 Z'),
  hatCrease: P('M-9 -120 C-2 -115 8 -113 16 -115'),
  hatBand: P('M-41 -57 C-20 -51 20 -51 42 -58 L40.5 -71 C20 -64 -18 -64 -39.4 -70 Z'),
  brim: P('M-72 -41 C-64 -57 -34 -63 0 -63 C34 -63 64 -58 72 -44 C76 -35 58 -32 40 -30 C14 -26 -14 -26 -40 -29 C-58 -31 -76 -33 -72 -41 Z'),
  brimUnder: P('M-72 -41 C-60 -37 -34 -34 0 -34 C34 -34 60 -38 72 -44 C76 -35 58 -32 40 -30 C14 -26 -14 -26 -40 -29 C-58 -31 -76 -33 -72 -41 Z'),
  star: P('M0 -11.5 L3.3 -4.1 L11 -3.5 L5.3 2 L7 9.7 L0 5.6 L-7 9.7 L-5.3 2 L-11 -3.5 L-3.3 -4.1 Z'),
  head: P('M-43 -30 C-46 -6 -46 18 -40 34 C-30 52 30 52 40 34 C46 18 46 -6 43 -30 Z'),
  hairLeft: P('M-38 -28 C-52 -30 -60 -22 -55 -13 C-66 -10 -66 3 -57 6 C-66 12 -62 26 -51 26 C-52 34 -44 40 -36 34 Z'),
  hairRight: P('M38 -28 C52 -30 60 -22 55 -13 C66 -10 66 3 57 6 C66 12 62 26 51 26 C52 34 44 40 36 34 Z'),
  beard: P('M-46 14 C-60 38 -56 72 -44 92 C-46 100 -40 106 -33 104 C-30 116 -20 122 -13 117 C-8 130 6 134 12 122 C20 128 32 120 33 108 C42 110 48 102 45 93 C57 72 60 38 46 14 C40 34 22 40 0 40 C-22 40 -40 34 -46 14 Z'),
  beardLocks: ['M-28 66 C-30 80 -26 92 -18 104', 'M-4 72 C-6 88 -2 102 6 114', 'M24 66 C26 80 24 92 18 104'].map(P),
  moustache: P('M0 31 C-8 24 -26 25 -38 36 C-46 43 -56 42 -58 33 C-66 48 -52 63 -34 58 C-20 55 -8 50 0 42 C8 50 20 55 34 58 C52 63 66 48 58 33 C56 42 46 43 38 36 C26 25 8 24 0 31 Z'),
  nose: P('M-15 17 C-16 6 -8 0 0 0 C8 0 16 6 15 17 C15 27 8 32 0 32 C-8 32 -15 27 -15 17 Z'),
  brow: P('M20 3 C21 -4 13 -10 5 -9 C-3 -12 -14 -11 -22 -5 C-30 -6 -36 -1 -36 5 C-31 2 -29 4 -30 9 C-24 5 -19 5 -17 9 C-13 6 -7 6 -4 9 C1 7 6 6 10 8 C16 9 19 7 20 3 Z'),
  fingers: P('M-21 -6 C-21 -13 -12 -13 -12 -6 L-12 10 C-12 17 -21 17 -21 10 Z M-10.5 -8 C-10.5 -15 -1 -15 -1 -8 L-1 12 C-1 19 -10.5 19 -10.5 12 Z M0.5 -8 C0.5 -15 10 -15 10 -8 L10 11 C10 18 0.5 18 0.5 11 Z M11.5 -6 C11.5 -13 20 -13 20 -6 L20 8 C20 15 11.5 15 11.5 8 Z'),
  grin: P('M-19 44 C-15 66 15 66 19 44 Z'),
  tongue: P('M-11 57 C-6 65 6 65 11 57 C6 53 -6 53 -11 57 Z'),
};
const OUTLINE = [W.hat, W.brim, W.hairLeft, W.hairRight, W.head, W.beard, W.moustache];
const STAR_YELLOW = '#FFE08A';
const HAT_TOP = 155, HALF_WIDTH = 74, EYE = 21.5;

// ---- Mood.kt --------------------------------------------------------------------
const HATS = { blue: ['#3D4796', '#2C3474'], red: ['#D8402F', '#A92B1E'], amber: ['#E5A02B', '#B87914'], green: ['#1F8F63', '#136B48'] };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const css = (c) => (typeof c === 'string' ? c : `rgb(${c.map(Math.round).join(' ')})`);
const mood = (o) => ({ look: pt(0, 0), leftLid: 0.12, rightLid: 0.12, leftBrow: pt(-28, -2), rightBrow: pt(-28, 2), happy: 0, frown: 0, skew: 0, ...o, hat: (o.hat || HATS.blue).map(rgb) });
const MOODS = {
  looking: mood({ leftBrow: pt(-31, -4), rightBrow: pt(-31, 4), leftLid: 0.05, rightLid: 0.05 }),
  reading: mood({ look: pt(0, 0.75), leftLid: 0.33, rightLid: 0.33, leftBrow: pt(-24, 5), rightBrow: pt(-24, -5) }),
  AI: mood({ look: pt(0, 0.1), leftLid: 0.5, rightLid: 0.5, leftBrow: pt(-20, 12), rightBrow: pt(-20, -12), frown: 1, hat: HATS.red }),
  ASSISTED: mood({ look: pt(0.8, 0.1), leftLid: 0.46, rightLid: 0.04, leftBrow: pt(-20, 8), rightBrow: pt(-36, 9), skew: 1, hat: HATS.amber }),
  HUMAN: mood({ leftBrow: pt(-34, -8), rightBrow: pt(-34, 8), happy: 1, hat: HATS.green }),
};
function moodTowards(a, b, f) {
  const o = {};
  for (const k of ['leftLid', 'rightLid', 'happy', 'frown', 'skew']) o[k] = mix(a[k], b[k], f);
  for (const k of ['look', 'leftBrow', 'rightBrow']) o[k] = mixPt(a[k], b[k], f);
  o.hat = a.hat.map((c, i) => c.map((v, j) => mix(v, b.hat[i][j], f)));
  return o;
}
const blinking = (m, f) => ({ ...m, leftLid: mix(m.leftLid, 1, f), rightLid: mix(m.rightLid, 1, f) });

// ---- Wizard.kt: how it is put on the page ---------------------------------------------
const deg = (d) => (d * Math.PI) / 180;
function within(c, draw) { c.save(); draw(); c.restore(); }
function fill(c, path, color) { c.fillStyle = css(color); c.fill(path); }
function line(c, path, color, width, cap = 'butt', join = 'miter') { c.strokeStyle = css(color); c.lineWidth = width; c.lineCap = cap; c.lineJoin = join; c.stroke(path); }

/** A layer as big as the canvas [c] draws on, with the same transform, to be put back with [alpha]. */
const layers = {};
function layered(c, name, alpha, draw) {
  const l = (layers[name] ||= document.createElement('canvas').getContext('2d'));
  if (l.canvas.width !== c.canvas.width) { l.canvas.width = c.canvas.width; l.canvas.height = c.canvas.height; }
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.globalCompositeOperation = 'source-over';
  l.clearRect(0, 0, l.canvas.width, l.canvas.height);
  l.setTransform(c.getTransform());
  draw(l);
  within(c, () => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= alpha; c.drawImage(l.canvas, 0, 0); });
}

function wizard(c, at, unit, m, { turn = 0, ledge = null, grip = 1 } = {}) {
  const FAR = 100000;
  const placed = (top, bottom, draw) => within(c, () => {
    if (top != null || bottom != null) { c.beginPath(); c.rect(-FAR, top ?? -FAR, 2 * FAR, (bottom ?? FAR) - (top ?? -FAR)); c.clip(); }
    c.translate(at.x, at.y); c.rotate(deg(turn)); c.scale(unit, unit);
    draw();
  });
  placed(null, ledge, () => { cutOut(c, m); face(c, m); hatOn(c, m); });
  if (ledge == null) return;
  const over = (ledge - at.y) / unit;
  if (over >= 4 && over <= 31) {
    placed(ledge, null, () => line(c, W.nose, '#fff', 9, 'butt', 'round'));
    placed(null, null, () => noseOn(c));
  }
  if (grip > 0.05) for (const side of [-1, 1]) hand(c, pt(at.x + side * 64 * unit, ledge), unit, side * 4, grip);
}
function hand(c, at, unit, turn, grip) {
  within(c, () => {
    c.translate(at.x, at.y + (1 - grip) * 26 * unit); c.rotate(deg(turn)); c.scale(unit, unit * (0.3 + 0.7 * grip));
    line(c, W.fingers, 'rgb(0 0 0 / 0.2)', 13, 'butt', 'round');
    line(c, W.fingers, '#fff', 9.5, 'butt', 'round');
    fill(c, W.fingers, '#F2C29B');
    line(c, W.fingers, '#D99B72', 1.4);
  });
}
function hatAlone(c, at, unit, turn) {
  within(c, () => {
    c.translate(at.x, at.y); c.rotate(deg(turn)); c.scale(unit, unit);
    for (const p of [W.hat, W.brim]) line(c, p, 'rgb(0 0 0 / 0.22)', 16, 'butt', 'round');
    for (const p of [W.hat, W.brim]) line(c, p, '#fff', 11, 'butt', 'round');
    hatOn(c, MOODS.looking);
  });
}
function cutOut(c, m) {
  const edge = (l, color, width) => {
    for (const p of OUTLINE) { fill(l, p, color); line(l, p, color, width, 'butt', 'round'); }
    brows(l, m, () => line(l, W.brow, color, width, 'butt', 'round'));
  };
  layered(c, 'edge', 0.2, (l) => edge(l, '#000', 15));
  edge(c, '#fff', 10.5);
}
function brows(c, m, draw) {
  within(c, () => { c.translate(-23, m.leftBrow.x); c.rotate(deg(m.leftBrow.y)); draw(); });
  within(c, () => { c.translate(23, m.rightBrow.x); c.rotate(deg(m.rightBrow.y)); c.scale(-1, 1); draw(); });
}
function face(c, m) {
  fill(c, W.beard, '#EFECE3');
  for (const p of W.beardLocks) line(c, p, '#D3CEBF', 3, 'round');
  fill(c, W.hairLeft, '#E4E0D4');
  fill(c, W.hairRight, '#E4E0D4');
  fill(c, W.head, '#F2C29B');
  for (const x of [-31, 31]) { c.fillStyle = 'rgb(233 143 115 / 0.5)'; c.beginPath(); c.ellipse(x, 22, 11, 8, 0, 0, TAU); c.fill(); }
  eye(c, -EYE, m, m.leftLid);
  eye(c, EYE, m, m.rightLid);
  mouth(c, m);
  glass(c, -EYE);
  glass(c, EYE);
  fill(c, W.moustache, '#fff');
  line(c, W.moustache, '#D3CEBF', 1.6);
  noseOn(c);
}
function glass(c, x) {
  const ring = new Path2D(); ring.arc(x, 0, 18.6, 0, TAU);
  line(c, ring, '#B98427', 4);
  line(c, ring, '#F0C766', 1.6);
  line(c, P(`M${x - 11} -8 Q${x - 8} -13 ${x - 2} -14`), 'rgb(255 255 255 / 0.85)', 3, 'round');
}
function noseOn(c) {
  fill(c, W.nose, '#E99C78');
  c.fillStyle = 'rgb(255 255 255 / 0.55)'; c.beginPath(); c.ellipse(-4.5, 9, 4.4, 3.2, 0, 0, TAU); c.fill();
}
function eye(c, x, m, lid) {
  const lidEdge = -18 + 36 * mix(lid, 1.1, Math.min(m.happy * 2, 1));
  const lidDownTo = (y) => P(`M${x - 22} -24 L${x + 22} -24 L${x + 22} ${y - 3} Q${x} ${y + 3} ${x - 22} ${y - 3} Z`);
  within(c, () => {
    c.beginPath(); c.arc(x, 0, 18, 0, TAU); c.clip();
    c.fillStyle = '#fff'; c.fillRect(x - 20, -20, 40, 40);
    const p = pt(x + m.look.x * 8.5, m.look.y * 7.5);
    c.fillStyle = '#2B2733'; c.beginPath(); c.arc(p.x, p.y, 7.6, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x + 2.4, p.y - 2.6, 2.4, 0, TAU); c.fill();
    fill(c, lidDownTo(lidEdge), '#E0A67D');
    fill(c, lidDownTo(lidEdge - 2.4), '#F2C29B');
  });
  if (m.happy > 0.5) line(c, P(`M${x - 10} 4 C${x - 7} -8 ${x + 7} -8 ${x + 10} 4`), `rgb(43 39 51 / ${clamp(m.happy * 2 - 1, 0, 1)})`, 4.4, 'round');
}
function mouth(c, m) {
  if (m.happy > 0.02) within(c, () => {
    c.translate(0, 44); c.scale(1, m.happy); c.translate(0, -44);
    fill(c, W.grin, '#7A2A2A');
    fill(c, W.tongue, '#E9756B');
  });
  const shown = Math.max(m.frown, m.skew);
  if (shown > 0.02) line(c, P(`M-12 57 Q0 ${57 - 7 * m.frown - 5 * m.skew} ${12 + m.skew} ${57 - 8 * m.skew}`), `rgb(122 42 42 / ${clamp(shown, 0, 1)})`, 4, 'round');
}
function hatOn(c, m) {
  const [cloth, shade] = m.hat;
  fill(c, W.hat, cloth);
  fill(c, W.hatFold, shade);
  fill(c, W.hatBand, shade);
  line(c, W.hatCrease, shade, 3.4, 'round');
  within(c, () => { c.translate(-10, -89); c.rotate(deg(-14)); fill(c, W.star, STAR_YELLOW); line(c, W.star, STAR_YELLOW, 2.4, 'butt', 'round'); });
  fill(c, W.brim, cloth);
  fill(c, W.brimUnder, shade);
  brows(c, m, () => { fill(c, W.brow, '#fff'); line(c, W.brow, '#CFCABB', 1.6); });
}

// ---- HandStroke.kt ----------------------------------------------------------------
const PENCIL_RED = '#E23B2C';
const svgPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
/** The points of path data [d], about [step] apart, with how far along each is. */
function measured(d) {
  svgPath.setAttribute('d', d);
  const length = svgPath.getTotalLength();
  const at = (s) => { const p = svgPath.getPointAtLength(clamp(s, 0, length)); return pt(p.x, p.y); };
  const tangent = (s) => {
    const a = at(s - 0.5), b = at(s + 0.5), l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return pt((b.x - a.x) / l, (b.y - a.y) / l);
  };
  return { length, at, tangent };
}
function wobble(at, seed) {
  const corner = (i) => {
    let h = (Math.imul(i, 374761393) + Math.imul(seed, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((h ^ (h >>> 16)) & 0xffff) / 65535) * 2 - 1;
  };
  const cell = Math.floor(at), f = at - cell, s = f * f * (3 - 2 * f);
  return corner(cell) * (1 - s) + corner(cell + 1) * s;
}
class HandStroke {
  constructor(d, width, seed, shake = 0.12) {
    const m = measured(d);
    this.width = width;
    this.length = Math.max(m.length, 1);
    const count = Math.max(1, Math.floor(this.length / clamp(width * 0.4, 2, 8)));
    this.step = this.length / count;
    this.points = Array.from({ length: count + 1 }, (_, i) => {
      const s = this.step * i, on = m.at(s), along = m.tangent(s);
      const off = wobble(s / (width * 9), seed) * width * shake * 4;
      return pt(on.x - along.y * off, on.y + along.x * off);
    });
  }
  tip(progress) {
    const last = this.points.length - 1, at = clamp(progress, 0, 1) * last, i = Math.min(Math.floor(at), last);
    return mixPt(this.points[i], this.points[Math.min(i + 1, last)], at - i);
  }
  draw(c, progress) {
    if (progress <= 0) return;
    const last = Math.floor((this.points.length - 1) * Math.min(progress, 1));
    c.strokeStyle = c.fillStyle = PENCIL_RED; c.lineCap = 'round';
    if (last === 0) { c.beginPath(); c.arc(this.points[0].x, this.points[0].y, this.width / 2, 0, TAU); c.fill(); }
    for (let i = 0; i < last; i++) {
      c.lineWidth = this.width * this.pressure(this.step * i);
      c.beginPath(); c.moveTo(this.points[i].x, this.points[i].y); c.lineTo(this.points[i + 1].x, this.points[i + 1].y); c.stroke();
    }
  }
  pressure(at) {
    const landing = clamp(at / (this.width * 2.2), 0, 1), lifting = clamp((this.length - at) / (this.width * 3.5), 0, 1);
    return (0.62 + 0.38 * landing) * (0.45 + 0.55 * lifting) * (1 + 0.1 * wobble(at / (this.width * 5), 7));
  }
}
function smooth(points) {
  let d = `M${points[0].x} ${points[0].y}`;
  const last = points.length - 1;
  for (let i = 1; i <= last; i++) {
    const from = points[i - 1], to = points[i], before = points[Math.max(i - 2, 0)], after = points[Math.min(i + 1, last)];
    d += ` C${from.x + (to.x - before.x) / 6} ${from.y + (to.y - before.y) / 6} ${to.x - (after.x - from.x) / 6} ${to.y - (after.y - from.y) / 6} ${to.x} ${to.y}`;
  }
  return d;
}
const polyline = (points) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
function ring(area) {
  return polyline(Array.from({ length: 73 }, (_, i) => {
    const f = i / 72, angle = -2.2 + f * 1.16 * TAU, grow = 1 + 0.07 * f + 0.03 * Math.sin(angle * 2 + 9);
    return pt(area.cx + (Math.cos(angle) * area.width) / 2 * grow, area.cy + (Math.sin(angle) * area.height) / 2 * grow);
  }));
}

// ---- Lettering.kt: the letters of Slop, Mixed and Human ---------------------------------
const ALPHABET = {
  H: [70, 'M10 7 C9 38 9 70 8 100', 'M57 5 C56 38 57 70 59 101', 'M9 55 C25 51 42 50 57 51'],
  M: [84, 'M7 100 C9 68 11 38 14 8 C20 33 28 54 38 74 C47 54 56 31 65 7 C67 39 70 70 74 101'],
  S: [56, 'M47 20 C42 8 27 4 17 10 C4 18 7 36 21 43 C34 50 49 55 49 75 C49 93 32 102 18 98 C10 95 5 90 3 83'],
  a: [56, 'M40 62 C32 48 13 50 7 67 C1 86 11 102 24 98 C35 94 39 79 41 55 C39 74 40 88 44 95 C47 100 52 99 56 93'],
  d: [56, 'M40 62 C31 48 12 50 7 68 C2 88 12 102 25 98 C35 94 40 78 42 3 C40 40 40 74 43 93 C46 101 52 99 56 94'],
  e: [46, 'M7 76 C20 78 38 74 38 63 C37 50 20 48 11 59 C1 72 4 93 18 99 C28 102 38 96 43 87'],
  i: [24, 'M9 53 C7 70 7 84 10 94 C12 100 17 100 22 95', 'M11 33 L12 35'],
  l: [24, 'M10 3 C9 32 7 62 9 86 C10 97 15 101 22 96'],
  m: [76, 'M6 54 C8 70 8 84 8 100 C8 82 13 60 23 54 C33 49 36 62 36 76 L35 99 C35 82 41 60 51 54 C62 49 66 62 65 78 C65 89 67 96 72 100'],
  n: [52, 'M7 54 C9 70 9 84 8 100 C8 82 13 60 25 53 C37 48 41 62 41 76 C41 88 42 96 48 99'],
  o: [48, 'M33 55 C24 47 10 52 6 67 C2 85 12 102 26 99 C41 96 47 78 40 64 C37 57 30 53 22 54'],
  p: [52, 'M8 54 C10 80 10 112 9 139', 'M10 66 C17 49 38 46 43 63 C48 82 36 101 22 99 C16 98 12 94 10 89'],
  u: [56, 'M7 54 C4 72 4 89 13 96 C24 104 37 90 41 54 C39 72 39 87 43 95 C46 100 52 99 56 93'],
  x: [46, 'M5 53 C15 67 27 85 38 100', 'M39 52 C28 68 15 85 4 100'],
};
const widthOf = (word, tall) => ([...word].reduce((w, ch) => w + ALPHABET[ch][0], 0) * tall) / 100;
function lettering(word, origin, tall, weight, tilt) {
  const scale = tall / 100, across = Math.cos(deg(tilt)), up = Math.sin(deg(tilt)), lines = [];
  let x = 0;
  [...word].forEach((ch, index) => {
    const [advance, ...strokes] = ALPHABET[ch];
    for (const data of strokes) {
      const m = measured(data), count = Math.max(2, Math.floor(m.length / 3));
      const placed = Array.from({ length: count + 1 }, (_, i) => {
        const on = m.at((m.length * i) / count);
        const px = (on.x + x + (on.y - 100) * -0.1) * scale, py = (on.y - 100) * scale;
        return pt(origin.x + px * across - py * up, origin.y + px * up + py * across);
      });
      lines.push(new HandStroke(polyline(placed), weight, 93 + index * 7 + lines.length));
    }
    x += advance;
  });
  return lines;
}

// ---- Writing.kt ------------------------------------------------------------------
class Writing {
  constructor(pace, lift) { this.pace = pace; this.lift = lift; this.moves = []; this.end = 0; }
  add(strokes, speed = 1) {
    for (const stroke of strokes) {
      const from = this.moves.length ? this.end + this.lift : 0, length = Math.max(stroke.length / (this.pace * speed), 60);
      this.moves.push({ stroke, from, length });
      this.end = from + length;
    }
  }
  static ease(f) { const x = clamp(f, 0, 1); return x * x * (3 - 2 * x) * 0.6 + x * 0.4; }
  draw(c, t) { for (const m of this.moves) m.stroke.draw(c, Writing.ease((t - m.from) / m.length)); }
  tip(t) {
    const i = this.moves.findLastIndex((m) => m.from <= t), m = this.moves[i];
    if (!m) return null;
    const f = (t - m.from) / m.length, next = this.moves[i + 1];
    if (f <= 1 || !next) return { at: m.stroke.tip(Writing.ease(f)), lift: 0 };
    const across = clamp((t - m.from - m.length) / this.lift, 0, 1);
    return { at: mixPt(m.stroke.tip(1), next.stroke.tip(0), across), lift: Math.sin(across * Math.PI) };
  }
}

// ---- Marks.kt --------------------------------------------------------------------
const WRITING_DEGREES = 40, CAPITALS = 58, WORD_HEIGHT = 90, WORD_MARGIN = 24;
class ReadingMarks {
  constructor(post) {
    this.post = post;
    this.writing = new Writing(2 * D, 0);
    const t = post.text, margin = Math.max(t.left - 7 * D, 4 * D), top = t.top - 2 * D, bottom = t.bottom + 2 * D;
    this.writing.add([new HandStroke(smooth([
      pt(margin + 11 * D, top), pt(margin + 1.5 * D, top + 5 * D), pt(margin, top + 26 * D),
      pt(margin + 1.2 * D, (top + bottom) / 2),
      pt(margin - 0.6 * D, bottom - 26 * D), pt(margin + 2 * D, bottom - 5 * D), pt(margin + 12 * D, bottom),
    ]), 3.6 * D, 5, 0.05)]);
  }
  held(t) {
    const w = this.writing, tip = w.tip(t);
    if (tip && t < w.end) return { tip: tip.at, degrees: WRITING_DEGREES, lift: tip.lift, size: 1 };
    const since = t - w.end, text = this.post.text, rows = clamp(Math.floor(text.height / (46 * D)), 2, 9);
    const row = Math.floor(since / 380), f = since / 380 - row, y = (of) => text.top + (((of % rows) + 0.75) * text.height) / rows;
    const across = ramp(f, 0, 0.8), back = ramp(f, 0.8, 0.2), from = text.left + 6 * D, to = Math.max(text.right - 40 * D, from);
    const on = pt(mix(mix(from, to, across), from, back), mix(y(row), y(row + 1), back));
    return { tip: mixPt(w.tip(w.end)?.at ?? on, on, ramp(since, 0, 160)), degrees: WRITING_DEGREES, lift: 0.28 + 0.3 * Math.sin(back * Math.PI), size: 1 };
  }
}
function wordArea(word, post, page) {
  const written = widthOf(word, CAPITALS) + 2 * WORD_MARGIN;
  const s = D * Math.min((page.width * 0.62) / D / written, 1), width = written * s, height = WORD_HEIGHT * s;
  const right = Math.max(Math.min(post.text.right + 8 * D, page.right - 8 * D), page.left + 8 * D + width);
  const below = post.text.height < 60 * D ? height - 6 * D : 14 * D + height * 0.49;
  const bottom = Math.max(Math.min(post.text.bottom + below, page.bottom - 10 * D), page.top + 8 * D + height);
  return rect(right - width, bottom - height, right, bottom);
}
class VerdictMarks {
  constructor(post, page, label, parts, word) {
    this.writing = new Writing(0.95 * D, 42);
    this.word = wordArea(word, post, page);
    const t = post.text;
    if (label === 'AI') this.writing.add([this.strike(t)], 3.4);
    else if (label === 'HUMAN') {
      const tall = Math.min(124 * D, t.height);
      this.writing.add([this.tick(pt(t.right - tall * 0.84, t.bottom - tall * 0.37), tall)], 2.2);
    } else for (const p of parts) {
      if (p.label === 'AI') this.writing.add([this.strike(p.area)], 3.4);
      else { const a = this.clearOfTheWord(p.area); this.writing.add([this.tick(pt(a.right - 30 * D, a.bottom - 8 * D), 30 * D)], 1.4); }
    }
    this.write(word, label);
  }
  clearOfTheWord(a) {
    const w = this.word, overlaps = a.left < w.right && w.left < a.right && a.top < w.bottom && w.top < a.bottom;
    if (!overlaps) return a;
    if (w.top - a.top >= 22 * D) return rect(a.left, a.top, a.right, w.top);
    return rect(a.left, a.top, Math.max(w.left - 4 * D, a.left + 40 * D), a.bottom);
  }
  strike(a) {
    return new HandStroke(smooth([
      pt(a.left + 12 * D, a.top + 7 * D), pt(a.left + a.width * 0.42, a.top + a.height * 0.38),
      pt(a.left + a.width * 0.8, a.bottom - Math.min(a.height * 0.2, 58 * D)),
    ]), 4.8 * D, 2, 0.05);
  }
  tick(foot, tall) {
    const at = (x, y) => pt(foot.x + x * tall, foot.y + y * tall);
    return new HandStroke(smooth([at(-0.34, -0.4), at(-0.12, -0.12), foot, at(0.2, -0.48), at(0.62, -1.02)]), 5.4 * D, 4, 0.04);
  }
  write(what, label) {
    const w = this.word, s = w.height / WORD_HEIGHT, tall = CAPITALS * s;
    this.writing.add(lettering(what, pt(w.left + WORD_MARGIN * s, w.cy + s + tall * 0.36), tall, 5.6 * s, label === 'AI' ? -7 : -5));
    if (label === 'HUMAN') this.writing.add([new HandStroke(smooth([pt(w.left + 14 * s, w.cy + 35 * s), pt(w.cx, w.cy + 28 * s), pt(w.right - 10 * s, w.cy + 25 * s)]), 4.4 * s, 6, 0.05)], 1.6);
    else this.writing.add([new HandStroke(ring(w), 4.2 * s, 9)], 2.6);
  }
}
const RUBBING_LASTS = 420;
class Rubbing {
  constructor(area) {
    this.rows = clamp(Math.floor(area.height / (26 * D)), 2, 11);
    this.width = (area.height / this.rows) * 2.4;
    this.corners = Array.from({ length: this.rows + 1 }, (_, row) => pt(row % 2 ? area.right : area.left, mix(area.top, area.bottom, row / this.rows)));
  }
  progress(t) { return clamp(t / RUBBING_LASTS, 0, 1) * (this.corners.length - 1); }
  draw(c, t) {
    const done = this.progress(t);
    within(c, () => {
      c.globalCompositeOperation = 'destination-out'; c.strokeStyle = '#000'; c.lineWidth = this.width; c.lineCap = 'round';
      for (let i = 0; i < this.corners.length - 1; i++) {
        const to = Math.min(done - i, 1);
        if (to <= 0) return;
        const b = mixPt(this.corners[i], this.corners[i + 1], to);
        c.beginPath(); c.moveTo(this.corners[i].x, this.corners[i].y); c.lineTo(b.x, b.y); c.stroke();
      }
    });
  }
  held(t) {
    const done = this.progress(t), i = Math.min(Math.floor(done), this.corners.length - 2), rubber = mixPt(this.corners[i], this.corners[i + 1], done - i);
    return { tip: pt(rubber.x + 0.62 * PENCIL_LENGTH, rubber.y - 0.78 * PENCIL_LENGTH), degrees: 128, lift: 0.2, size: 1 };
  }
}

// ---- Grain.kt: the tooth of the paper, taken out of whatever is on the layer --------------
const grainTile = (() => {
  let a = 11;
  const random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const side = 192, cells = side / 2, coarse = Array.from({ length: cells * cells }, random);
  const at = (x, y) => coarse[((y + cells) % cells) * cells + ((x + cells) % cells)];
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = side;
  const c = canvas.getContext('2d'), image = c.createImageData(side, side);
  for (let i = 0; i < side * side; i++) {
    const x = Math.floor((i % side) / 2), y = Math.floor(i / side / 2);
    const near = (at(x, y) * 2 + at(x + 1, y) + at(x, y + 1)) / 4, fine = random() * 0.25;
    image.data[i * 4 + 3] = Math.floor((1 - clamp((0.36 - near + fine) * 2.4, 0, 0.82)) * 255);
  }
  c.putImageData(image, 0, 0);
  return canvas;
})();
function bite(c, page) {
  within(c, () => { c.globalCompositeOperation = 'destination-in'; c.fillStyle = c.createPattern(grainTile, 'repeat'); c.fillRect(page.left - 400, page.top - 400, page.width + 800, page.height + 800); });
}

// ---- PencilDrawing.kt ---------------------------------------------------------------
const PENCIL_LENGTH = 168 * D, HALF = 6.6;
function pencil(c, held) {
  const raised = pt(held.tip.x + held.lift * 5 * D, held.tip.y - held.lift * 9 * D);
  const put = (dx, dy, draw) => within(c, () => { c.translate(raised.x + dx, raised.y + dy); c.rotate(deg(held.degrees)); c.scale(held.size, held.size); draw(); });
  put((3 + held.lift * 8) * D, (5 + held.lift * 14) * D, () => {
    const u = D, sigma = (3 + held.lift * 5) * u * 0.57735 + 0.5;
    c.filter = `blur(${sigma * OUT.k}px)`;
    c.fillStyle = `rgb(0 0 0 / ${(70 - held.lift * 25) / 255})`;
    c.fill(P(`M${4 * u} 0 L${26 * u} ${-HALF * u} L${PENCIL_LENGTH} ${-HALF * u} L${PENCIL_LENGTH} ${HALF * u} L${26 * u} ${HALF * u} Z`));
    c.filter = 'none';
  });
  put(0, 0, () => pencilBody(c));
}
function pencilBody(c) {
  const u = D, half = HALF * u, cone = 27 * u, end = PENCIL_LENGTH - 21 * u;
  const down = (stops, h) => { const g = c.createLinearGradient(0, -h, 0, h); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  c.fillStyle = down(['#EBCB9E', '#EBCB9E', '#CFA673'], half);
  c.fill(P(`M0 0 L${cone} ${-half} L${cone + 5 * u} ${-half} L${cone + 5 * u} ${half} L${cone} ${half} Z`));
  const sharp = 8.5 * u, thick = (half * sharp) / cone;
  fill(c, P(`M${0.4 * u} ${-0.5 * u} L${sharp} ${-thick} Q${sharp + 1.6 * u} 0 ${sharp} ${thick} L${0.4 * u} ${0.5 * u} Z`), '#C22B1E');
  for (const [top, bottom, color] of [[-half, -half * 0.42, '#F26B58'], [-half * 0.42, half * 0.48, '#D63A2C'], [half * 0.48, half, '#A5241A']]) {
    fill(c, P(`M${end} ${top} L${cone + 2.5 * u} ${top} Q${cone - 3.4 * u} ${(top + bottom) / 2} ${cone + 2.5 * u} ${bottom} L${end} ${bottom} Z`), color);
  }
  line(c, P(`M${cone + 6 * u} ${-half * 0.72} L${end} ${-half * 0.72}`), 'rgb(255 255 255 / 0.35)', u);
  within(c, () => {
    c.font = `600 ${6.6 * u}px Feed`; c.letterSpacing = `${1.2 * u}px`; c.fillStyle = '#F7DDA6'; c.textAlign = 'right'; c.textBaseline = 'middle';
    c.fillText('DECKARD  2B', end - 8 * u, 0.6 * u);
  });
  c.fillStyle = down(['#8D939B', '#F2F4F6', '#B4BAC1', '#6E747C'], half * 1.04);
  c.fillRect(end, -half * 1.04, 12 * u, half * 2.08);
  for (const x of [2.6, 5.2, 9.2]) line(c, P(`M${end + x * u} ${-half} L${end + x * u} ${half}`), 'rgb(0 0 0 / 0.28)', 0.9 * u);
  c.fillStyle = down(['#EFA7A0', '#EFA7A0', '#D5837B'], half);
  c.beginPath(); c.roundRect(end + 11.5 * u, -half * 0.94, 9.5 * u, half * 1.88, 3.4 * u); c.fill();
}

// ---- Footing.kt, OldMan.kt, MarkedPage.kt ----------------------------------------------
const UNIT = 0.68, READING = 21, STANDING = 66, NEVER = 1e9;
const WORDS = { AI: 'Slop', ASSISTED: 'Mixed', HUMAN: 'Human' };
function footing(post, page) {
  const full = UNIT * D, x = Math.max(post.whole.left + 54 * D, page.left + 78 * D), room = post.whole.top - page.top;
  const unit = Math.min(room / (HAT_TOP + READING), full);
  return { x, ledge: post.whole.top, unit, standing: clamp(room / unit - HAT_TOP, READING, STANDING) };
}
const BLINKS = [1900, 2870, 5300];
const blink = (t) => clamp(Math.max(...BLINKS.map((b) => 1 - Math.abs((t % 6100) - b) / 85)), 0, 1);
const sway = (t, rests) => Math.sin(t / 900) * (1 - ramp(t, rests - 700, 700));
function searching(t) {
  const stops = [pt(0.9, -0.7), pt(0.6, 0.9), pt(1, 0), pt(0.8, -0.9), pt(0.9, 0.5)], at = Math.max((t - 120) / 260, 0), i = Math.floor(at);
  return mixPt(stops[i % 5], stops[(i + 1) % 5], ramp(at - i, 0.55, 0.4));
}
const towards = (target, eyes, far) => pt(clamp((target.x - eyes.x) / far, -1, 1), clamp((target.y - eyes.y) / far, -1, 1));

/**
 * One visit: he leans in at 0, is at the [post] from foundAt, has his answer at answeredAt, and leaves at leftAt,
 * rubbing out what he wrote unless he is isInAHurry (the page moved). Times are ms since he came, as in Visit.kt.
 */
class Visit {
  constructor({ post, page, label, parts = [], foundAt = 760, reads = 1700 }) {
    Object.assign(this, { post, page, label, foundAt, answeredAt: foundAt + reads, leftAt: NEVER, isInAHurry: false });
    this.footing = footing(post, page);
    this.reading = new ReadingMarks(post);
    this.verdict = new VerdictMarks(post, page, label, parts, WORDS[label]);
    const w = this.verdict.word, t = post.text, g = 20 * D;
    this.rubbing = new Rubbing(rect(Math.min(w.left, t.left) - g, Math.min(w.top, t.top) - g, Math.max(w.right, t.right) + g, Math.max(w.bottom, t.bottom) + g));
    /** When the pencil is put away again and he does not move any more. */
    this.restsAt = this.answeredAt + this.verdict.writing.end + 220 + 380;
    this.mouth = pt(this.footing.x + (HALF_WIDTH + 14) * this.footing.unit, this.footing.ledge - 32 * this.footing.unit);
  }
  get goneAt() { return this.leftAt + (this.isInAHurry ? 240 : RUBBING_LASTS + 180); }
  get stopsAt() { return this.isInAHurry ? this.leftAt : NEVER; }
  held(now) {
    if (now >= this.stopsAt + 140) return null;
    const t = Math.min(now, this.stopsAt), left = 1 - ramp(now, this.stopsAt, 140);
    const held = t >= this.leftAt && !this.isInAHurry ? this.rubbingOut(t - this.leftAt) : this.writes(t);
    return held && { ...held, size: held.size * left };
  }
  rubbingOut(t) { return { ...this.rubbing.held(t), size: ramp(t, 0, 90) * (1 - ramp(t, RUBBING_LASTS - 60, 160)) }; }
  writes(now) {
    const t = now - this.foundAt - 520, since = now - this.answeredAt, f = this.footing;
    const out = ramp(t, -260, 260) * (1 - ramp(since, this.verdict.writing.end + 220, 380));
    if (out <= 0) return null;
    const tip = since >= 0 ? this.verdict.writing.tip(since) : null;
    const on = tip ? { tip: tip.at, degrees: WRITING_DEGREES, lift: tip.lift } : this.reading.held(Math.max(t, 0));
    return { tip: mixPt(pt(f.x + 35 * f.unit, f.ledge), on.tip, out), degrees: on.degrees, lift: mix(1, on.lift, out), size: out };
  }
  draw(c, now) {
    if (now < 0 || now > this.goneAt + 200) return;
    const held = this.held(now);
    this.behindThePost(c, now, held);
    this.atTheEdge(c, now);
    const shown = 1 - ramp(now, this.stopsAt, 140);
    if (shown > 0) layered(c, 'marks', shown, (l) => {
      const t = Math.min(now, this.stopsAt);
      this.reading.writing.draw(l, t - this.foundAt - 520);
      this.verdict.writing.draw(l, t - this.answeredAt);
      this.rubbing.draw(l, t - this.leftAt);
      bite(l, this.page);
    });
    if (held && held.size > 0) pencil(c, held);
  }
  behindThePost(c, now, held) {
    const sinceFound = now - this.foundAt, sinceAnswer = now - this.answeredAt, f = this.footing;
    if (sinceFound < 210) return;
    const up = springy(sinceFound, 210), duck = Math.sin(ramp(sinceAnswer, -20, 200) * Math.PI) * 12, stand = springy(sinceAnswer, 110, 15, 8);
    const down = this.isInAHurry ? ramp(now, this.leftAt, 200) : ramp(now, this.leftAt + 80, 260);
    let m = moodTowards(MOODS.reading, MOODS[this.label], ramp(sinceAnswer, 90, 200));
    if (held) m = { ...m, look: mixPt(m.look, towards(held.tip, pt(f.x, f.ledge - 30 * D), 170 * D), held.size) };
    const shown = mix(mix(-170, READING, up), f.standing, stand) - duck - down * 260;
    wizard(c, pt(f.x, f.ledge - shown * f.unit), f.unit, blinking(m, blink(now)), {
      turn: sway(now, this.restsAt) * 1.4 - stand * 2, ledge: f.ledge, grip: ramp(sinceFound, 330, 160) * (1 - ramp(down, 0, 0.6)),
    });
  }
  atTheEdge(c, now) {
    if (now > this.foundAt + 170) return;
    const inwards = springy(now, 20, 12), out = ramp(now, this.foundAt, 170), middle = this.page.cy;
    wizard(c, pt(mix(-120, 38, inwards - out) * D, middle + sway(now, this.restsAt) * 2 * D), UNIT * 1.12 * D,
      blinking({ ...MOODS.looking, look: searching(now) }, blink(now)), { turn: mix(-20, 14, inwards) });
  }
}
/** His hat at the left edge, [away] of the way out of sight (HatTab.kt). */
function hatTab(c, page, away) {
  if (away >= 1) return;
  within(c, () => { c.beginPath(); c.rect(page.left, page.cy - 74 * D, 40 * D, 148 * D); c.clip(); hatAlone(c, pt((-108 - away * 60) * 0.62 * D, page.cy), 0.62 * D, 90); });
}
