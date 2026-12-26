// The Deckard showcase as a pure function of time: render(ms) puts the stage in
// the state it has at that moment, and scripts/showcase/render.mjs steps it
// frame by frame. The old man himself is oldman.js, ported from the app; this is
// the phone he lives on, the feed under him, what he says and who touches what.
//
// The app under him is made up. Of the three posts the first is machine-written,
// the last is the start of this site's Retrofit review (2019), and the one between
// is the start of the KMP clock post with a machine's takeaway under it, so every
// mark sits on a paragraph that really was written that way. The shares and the
// confidence in the bubbles are what Pangram says of texts like the first and of
// the whole review; the word counts are counted here.
//
// The loop's seam is the first post with its verdict on it, which is the poster.
// Everything is drawn on one canvas, in the phone's pixels (see oldman.js), and a
// camera frames it. The card crops the video to about 286 px in the middle when
// it is in the stack, so the phone stays within that when the camera is out.

const SW = 800, SH = 450, SCALE = 2;
window.VIEWPORT = { width: SW, height: SH, scale: SCALE };
// A phone full of text is a lot of edges: 3.4 MB at the usual 24, 2.5 MB here.
window.CRF = 27;
const stage = document.getElementById('stage').getContext('2d');
const PAGE = rect(0, 0, 411 * D, 891 * D);
const INK = '#1C2036', MUTED = '#5D6581', CHIP = '#E9ECF6';

// ---- the feed ----------------------------------------------------------------------
const POSTS = [
  {
    who: 'Dana Whitfield', sub: 'Growth Strategist · 2 h', avatar: ['D', '#7C6BD6', '#fff'], label: 'AI', counts: ['1,204', '388', '96'],
    text: [
      ['AI', "I almost didn't share this. But leadership isn't about titles. It's about showing up."],
      ['AI', "Last week a junior developer asked me a simple question. I didn't answer. I listened. And that changed everything."],
      ['AI', "Here's what it taught me:\n→ Silence is a strategy.\n→ Growth starts where comfort ends.\n→ People don't quit jobs. They quit meetings."],
      ['AI', 'Agree? ♻️ Repost to help someone in your network.'],
    ],
  },
  {
    who: 'Someone you follow', sub: '5 h', avatar: ['S', '#2FA39A', '#fff'], label: 'ASSISTED', counts: ['212', '31', '4'],
    text: [
      ['HUMAN', 'Not sure when it happened, but at some point I contracted this strange illness that compels someone to tinker with their OS on their spare time. The latest symptom: a floating clock widget written in Powershell, that is visible at all times.'],
      ['AI', "The key takeaway? A clock isn't just a technical challenge. It's a cultural transformation that empowers teams to unlock their full potential."],
    ],
  },
  {
    who: 'Costa Fotiadis', sub: '18 Feb 2019', avatar: ['C', '#FF8000', '#1b1300'], label: 'HUMAN', counts: ['76', '3', '1'],
    text: [
      ['HUMAN', 'It seems like everyone and their mother is running an API on the internets. If you are not too sure what an API is, or how to consume (????) it no less, fear not. This tutorial will teach you how you too can copy-paste your way to a lead dev position in Silicon Valley.'],
      ['HUMAN', 'So, of course, we will concentrate on the most important aspect of all, cats (or dogs if you are into that sort of thing).'],
    ],
  },
];
const wordsIn = (post) => post.text.map(([, t]) => t).join(' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** [text] broken into lines no wider than [width] in the font [c] has. */
function wrap(c, text, width) {
  const out = [];
  for (const part of text.split('\n')) {
    let row = '';
    for (const word of part.split(' ')) {
      const longer = row ? `${row} ${word}` : word;
      if (row && c.measureText(longer).width > width) { out.push(row); row = word; } else row = longer;
    }
    out.push(row);
  }
  return out;
}
function type(c, weight, size, family, color, spacing = 0) {
  c.font = `${weight} ${size * D}px ${family}`; c.letterSpacing = `${spacing * D}px`; c.fillStyle = color; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
}
/** Rows of text, [leading] dp apart, the way Compose centres a line in its height. */
function rows(c, lines, x, top, size, leading) {
  lines.forEach((l, i) => c.fillText(l, x, top + (i * leading + leading / 2 + size * 0.36) * D));
}

const TEXT = 15, LEADING = 21, BETWEEN = 12, SIDE = 16, GAP = 8;
function layOut() {
  let y = 0;
  for (const p of POSTS) {
    type(stage, 400, TEXT, 'Feed', INK, -0.1);
    p.top = y;
    let at = 58;
    p.paragraphs = p.text.map(([by, t]) => {
      const lines = wrap(stage, t, (411 - 2 * SIDE) * D), top = at;
      at += lines.length * LEADING + BETWEEN;
      return { by, lines, top, bottom: at - BETWEEN };
    });
    p.textBottom = at - BETWEEN;
    p.height = p.textBottom + 46;
    y += p.height + GAP;
  }
  return y; // how long the feed is before it starts over
}
/** The post as the reader hands it over, with its top edge [at] dp down the screen. */
function onScreen(post, at) {
  const whole = rect(0, at * D, PAGE.right, (at + post.height) * D);
  const text = rect(SIDE * D, (at + 58) * D, PAGE.right - SIDE * D, (at + post.textBottom) * D);
  const parts = post.paragraphs.map((p) => ({ label: p.by, area: rect(text.left, (at + p.top) * D, text.right, (at + p.bottom) * D) }));
  return { post: { whole, text }, parts, label: post.label, page: PAGE };
}

const ICONS = [
  'M10 17 C4 12.5 2 9.8 2 7 C2 4.6 3.8 3 5.9 3 C7.6 3 9.1 3.9 10 5.4 C10.9 3.9 12.4 3 14.1 3 C16.2 3 18 4.6 18 7 C18 9.8 16 12.5 10 17 Z',
  'M3 4 H17 V14 H9 L5.5 17 V14 H3 Z',
  'M5 7 H15 L12.5 4.5 M15 13 H5 L7.5 15.5 M15 7 V9 M5 13 V11',
  'M4 10 L16.5 4 L13 16 L9.6 11.4 Z M9.6 11.4 L16.5 4',
].map((d) => new Path2D(d));
function drawPost(c, p, top) {
  const y = (v) => (top + v) * D;
  c.fillStyle = '#fff'; c.fillRect(0, y(0), PAGE.right, p.height * D);
  c.fillStyle = '#E9EBF1'; c.fillRect(0, y(p.height), PAGE.right, GAP * D);
  const [letter, ground, ink] = p.avatar;
  c.fillStyle = ground; c.beginPath(); c.arc(34 * D, y(28), 18 * D, 0, TAU); c.fill();
  type(c, 600, 16, 'Feed', ink); c.textAlign = 'center'; c.fillText(letter, 34 * D, y(33.8));
  type(c, 600, 15, 'Feed', INK, -0.1); c.fillText(p.who, 64 * D, y(25));
  type(c, 400, 12, 'Feed', MUTED); c.fillText(p.sub, 64 * D, y(42));
  type(c, 400, TEXT, 'Feed', '#1b1b1f', -0.1);
  for (const q of p.paragraphs) rows(c, q.lines, SIDE * D, y(q.top), TEXT, LEADING);
  ICONS.forEach((icon, i) => {
    const x = 16 + i * 96;
    within(c, () => { c.translate(x * D, y(p.textBottom + 14)); c.scale(D, D); line(c, icon, '#6b7080', 1.5, 'round', 'round'); });
    type(c, 500, 12, 'Feed', '#6b7080'); if (p.counts[i]) c.fillText(p.counts[i], (x + 25) * D, y(p.textBottom + 28.4));
  });
}
function drawFeed(c, scroll) {
  c.fillStyle = '#fff'; c.fillRect(0, 0, PAGE.right, PAGE.bottom);
  for (let round = -1; round <= 2; round++) for (const p of POSTS) {
    const top = round * PERIOD + p.top - scroll;
    if (top < 891 && top + p.height + GAP > 0) drawPost(c, p, top);
  }
  // the app's bar and the phone's own
  c.fillStyle = 'rgb(255 255 255 / 0.97)'; c.fillRect(0, 0, PAGE.right, 92 * D);
  c.fillStyle = '#E4E7EF'; c.fillRect(0, 92 * D, PAGE.right, D);
  type(c, 700, 20, 'Feed', INK, -0.3); c.fillText('Feed', 16 * D, 73 * D);
  type(c, 600, 13, 'Feed', INK); c.fillText('21:14', 24 * D, 29 * D);
  c.fillStyle = INK;
  c.beginPath(); c.moveTo(338 * D, 29 * D); c.lineTo(350 * D, 29 * D); c.lineTo(350 * D, 18 * D); c.closePath(); c.fill();
  c.beginPath(); c.roundRect(360 * D, 18 * D, 22 * D, 11 * D, 3.5 * D); c.fill();
  c.beginPath(); c.roundRect(383 * D, 21.5 * D, 2 * D, 4 * D, D); c.fill();
  c.fillStyle = '#0b0c14'; c.beginPath(); c.arc(PAGE.cx, 23 * D, 9 * D, 0, TAU); c.fill();
}

// ---- SpeechBubble.kt and WhatHeSays.kt ---------------------------------------------------
const SAYS = {
  AI: { line: 'Slop, my son.', human: 0, shares: [['AI', 1]], ink: '#fff' },
  HUMAN: { line: "A person wrote this. Don't see that often.", human: 100, shares: [['HUMAN', 1]], ink: '#fff' },
};
const hatOf = (label) => ({ AI: HATS.red, ASSISTED: HATS.amber, HUMAN: HATS.green })[label][0];
/** What he says about [post] out of [mouth], [f] of the way open. Returns where "Off you go" is, in dp from the mouth. */
function bubble(c, visit, post, f) {
  const says = SAYS[visit.label], B = 'Bricolage', widest = Math.min(246, (PAGE.right - visit.mouth.x) / D - 13 - 8), inner = widest - 28;
  type(c, 700, 18.5, B, INK); const title = wrap(c, says.line, inner * D);
  type(c, 420, 13.5, B, MUTED); const read = wrap(c, `Pangram 4.2 read ${wordsIn(post)} words. High confidence.`, inner * D);
  const height = 13 + title.length * 22.5 + 9 + 24 + 13 + 12 + 9 + read.length * 18 + 7 + 84 + 8;
  const left = visit.mouth.x + 13 * D, top = visit.footing.ledge - 14 * D - height * D, at = (y) => top + y * D, x = left + 16 * D;
  const foot = clamp((visit.mouth.y - top) / D, 26.2, height - 21.2);
  const button = { x: 0, y: 0 };
  within(c, () => {
    c.globalAlpha = clamp(f * 2.5 - 0.2, 0, 1);
    c.translate(visit.mouth.x, visit.mouth.y); c.scale(0.6 + 0.4 * f, 0.6 + 0.4 * f); c.translate(-visit.mouth.x, -visit.mouth.y);
    const whole = new Path2D();
    whole.roundRect(left, top, widest * D, height * D, 22 * D);
    const l = 13, m = visit.mouth.x, py = (v) => top + v * D, px = (v) => m + v * D;
    // the tail, turned the same way round as the box so that the two are one shape
    whole.addPath(new Path2D(`M${px(l + 6)} ${py(foot + 7)} Q${px(l * 0.6)} ${py(foot + 9)} ${px(0.8)} ${py(foot + 6)} Q${px(l - 2)} ${py(foot - 2)} ${px(l + 2)} ${py(foot - 13)} Z`));
    within(c, () => { c.filter = `blur(${(11 * D * 0.57735 + 0.5) * OUT.k}px)`; c.translate(0, 4 * D); fill(c, whole, 'rgb(0 0 0 / 0.275)'); c.filter = 'none'; });
    line(c, whole, '#fff', 5 * D, 'butt', 'round');
    fill(c, whole, '#fff');
    let y = 13;
    type(c, 700, 18.5, B, INK); rows(c, title, x, at(y), 18.5, 22.5);
    y += title.length * 22.5 + 9;
    type(c, 650, 14, B, says.ink); const chip = c.measureText(WORDS[visit.label]).width / D + 22;
    c.fillStyle = hatOf(visit.label); c.beginPath(); c.roundRect(x, at(y), chip * D, 24 * D, 12 * D); c.fill();
    type(c, 650, 14, B, says.ink); rows(c, [WORDS[visit.label]], x + 11 * D, at(y + 3), 14, 18);
    type(c, 500, 17, B, MUTED); rows(c, [`${says.human}% human`], x + (chip + 8) * D, at(y + 1), 17, 22);
    y += 24 + 13;
    c.fillStyle = hatOf(says.shares[0][0]); c.beginPath(); c.roundRect(x, at(y), inner * D, 12 * D, 6 * D); c.fill();
    y += 12 + 9;
    type(c, 420, 13.5, B, MUTED); rows(c, read, x, at(y), 13.5, 18);
    y += read.length * 18 + 7;
    let bx = 0, by = y;
    for (const label of ['Full analysis', 'Copy link', 'Off you go']) {
      type(c, 650, 14, B, INK); const w = c.measureText(label).width / D + 22;
      if (bx + w > inner) { bx = 0; by += 42; }
      c.fillStyle = CHIP; c.beginPath(); c.roundRect(x + bx * D, at(by + 4), w * D, 34 * D, 17 * D); c.fill();
      type(c, 650, 14, B, INK); rows(c, [label], x + (bx + 11) * D, at(by + 12), 14, 18);
      button.x = x + (bx + w / 2) * D; button.y = at(by + 21);
      bx += w + 6;
    }
  });
  return button;
}

// ---- time ------------------------------------------------------------------------------
/** Moves of a value one after another, from [t0] to [t1] to [v]. */
class Track {
  constructor(v0) { this.v0 = v0; this.segs = []; }
  get last() { return this.segs.length ? this.segs[this.segs.length - 1].to : this.v0; }
  to(t0, t1, v, ease = inOut) { this.segs.push({ t0, t1, from: this.last, to: v, ease }); return this; }
  at(t) {
    const s = this.segs.findLast((g) => g.t0 <= t);
    return s ? mix(s.from, s.to, s.ease(clamp((t - s.t0) / (s.t1 - s.t0), 0, 1))) : this.v0;
  }
}
const inOut = bezier(0.45, 0, 0.2, 1), fling = bezier(0.22, 0.35, 0.12, 1);

let PERIOD, DUR, visits, scroll, zoom, height, touches, captions, circle;
const TOPS = [286, 270, 452]; // where each post is on the screen while he is at it, dp
const HAT = pt(19, 445.5);

function build() {
  PERIOD = layOut();
  const settle = (i, round = 0) => round * PERIOD + POSTS[i].top - TOPS[i];
  const come = (i, reads) => new Visit({ ...onScreen(POSTS[i], TOPS[i]), reads });
  const [slop, mixed, human] = visits = [come(0, 1750), come(1, 2300), come(2, 1700)];
  scroll = new Track(settle(0)); zoom = new Track(0.68); height = new Track(400); touches = []; captions = [];
  const tap = (t, at) => touches.push({ from: t, until: t + 110, at: () => at });
  const say = (from, until, text, y) => captions.push({ from, until, text, y });
  // A finger goes up the page, the feed follows it and goes on for a bit. He notices that the page has moved.
  const swipe = (t, visit, to) => {
    const before = scroll.last, by = to - before;
    scroll.to(t, t + 950, to, fling);
    touches.push({ from: t - 90, until: t + 210, at: (now) => pt(300, 640 - Math.min(scroll.at(now) - before, by * 0.8)) });
    if (visit) Object.assign(visit, { leftAt: t + 40 - visit.startsAt, isInAHurry: true });
    return t + 950;
  };
  const calledAt = (t) => { tap(t, HAT); tap(t + 190, HAT); return t + 310; };

  // 1. The seam: the first post with its verdict on it. He is tapped, says it, and is sent away.
  const seam = slop.restsAt + 250;
  slop.startsAt = -seam;
  let t = 1000;
  say(500, 2500, ['Tap him and', 'he explains'], 268);
  tap(t, pt(slop.footing.x / D, TOPS[0] - 48));
  slop.opens = t + 90;
  zoom.to(t - 100, t + 900, 0.74); height.to(t - 100, t + 900, 322);
  t += 2650;
  slop.closes = t + 60; slop.leftAt = t + 60 - slop.startsAt;
  slop.offYouGo = t;
  zoom.to(t + 100, t + 1100, 0.68); height.to(t + 100, t + 1100, 405);

  // 2. On to the second one: a double tap on his hat.
  t = swipe(t + 760, null, settle(1));
  say(t - 150, t + 2000, ['Double tap', 'his hat'], HAT.y);
  t = calledAt(t + 450);
  mixed.startsAt = t;
  zoom.to(t + 700, t + 2100, 0.8); height.to(t + 700, t + 2100, 372);
  t += mixed.answeredAt;
  zoom.to(t + 200, t + 1500, 0.72); height.to(t + 200, t + 1500, 405);
  t = mixed.startsAt + mixed.restsAt + 550;

  // 3. The third is not in the middle of the screen, so the hat is held and the text circled.
  zoom.to(t, t + 1000, 0.68); height.to(t, t + 1000, 545);
  t = swipe(t, mixed, settle(2)) + 250;
  say(t - 100, t + 2300, ['Or hold it and', 'circle a text'], HAT.y);
  const target = human.post.text, drawn = [pt(HAT.x, HAT.y), pt(40, 505)];
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI * 1.08 + (i / 26) * TAU * 1.06, r = 1 + 0.02 * Math.sin(i * 1.7);
    drawn.push(pt(target.cx / D + Math.cos(a) * 176 * r, target.cy / D + Math.sin(a) * (target.height / D / 2 + 6) * r));
  }
  const m = measured(smooth(drawn.map((p) => pt(p.x * D, p.y * D))));
  circle = { held: t, dark: t + 400, begins: t + 620, ends: t + 1980, stroke: m };
  circle.points = Array.from({ length: 241 }, (_, i) => m.at((m.length * i) / 240));
  circle.tip = (now) => { const p = m.at(m.length * clamp(Writing.ease((now - circle.begins) / (circle.ends - circle.begins)), 0, 1)); return pt(p.x / D, p.y / D); };
  touches.push({ from: circle.held, until: circle.ends + 40, at: circle.tip });
  t = circle.ends + 100;
  human.startsAt = t;
  zoom.to(t + 700, t + 2100, 0.76); height.to(t + 700, t + 2100, 520);
  t += human.restsAt + 100;
  tap(t, pt(human.footing.x / D, TOPS[2] - 48));
  human.opens = t + 90;
  zoom.to(t, t + 900, 0.74); height.to(t, t + 900, 474);
  t += 2650;
  human.closes = t + 40;

  // 4. And round again to the first, where the loop began.
  zoom.to(t - 50, t + 1100, 0.68); height.to(t - 50, t + 1100, 400);
  t = swipe(t, human, settle(0, 1));
  t = calledAt(t + 250);
  DUR = Math.round((t + seam) / 100) * 100;
  slop.startsAt = DUR - seam;
  return DUR;
}

// ---- the stage ---------------------------------------------------------------------------
const backdrop = document.createElement('canvas');
function paintBackdrop() {
  backdrop.width = SW * SCALE; backdrop.height = SH * SCALE;
  const c = backdrop.getContext('2d');
  c.scale(SCALE, SCALE);
  // The app's own sky by night (SkyByNight in Color.kt), with a little of the desk's purple in it.
  let g = c.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, '#0D1124'); g.addColorStop(1, '#1D2450');
  c.fillStyle = g; c.fillRect(0, 0, SW, SH);
  for (const [x, y, r, color] of [[140, 430, 330, '122 92 220 / 0.30'], [690, 90, 300, '72 104 230 / 0.26'], [640, 470, 260, '216 64 47 / 0.12']]) {
    g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgb(${color})`); g.addColorStop(1, `rgb(${color.split('/')[0]}/ 0)`);
    c.fillStyle = g; c.fillRect(0, 0, SW, SH);
  }
  let a = 5; const random = () => { a = (a * 48271) % 2147483647; return a / 2147483647; };
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgb(231 236 251 / ${0.15 + random() * 0.55})`; c.beginPath(); c.arc(random() * SW, random() * SH, 0.4 + random() * 0.8, 0, TAU); c.fill(); }
  // The stars off his hat, and the moon.
  for (const [x, y, s, r] of [[70, 66, 0.62, -12], [188, 128, 0.34, 10], [98, 352, 0.4, 16], [726, 298, 0.5, -14], [622, 392, 0.34, 8], [612, 176, 0.3, -6]]) {
    within(c, () => { c.translate(x, y); c.rotate(deg(r)); c.scale(s, s); fill(c, W.star, STAR_YELLOW); line(c, W.star, STAR_YELLOW, 2.4, 'butt', 'round'); });
  }
  within(c, () => { c.translate(690, 92); c.rotate(deg(-24)); fill(c, new Path2D('M10 -32 A34 34 0 1 0 10 32 A34 34 0 0 1 10 -32 Z'), STAR_YELLOW); });
}

function phoneBody(c) {
  const e = 11 * D, r = 44 * D;
  within(c, () => { c.shadowColor = 'rgb(3 5 18 / 0.65)'; c.shadowBlur = 60; c.shadowOffsetY = 18; c.fillStyle = '#0b0c14'; c.beginPath(); c.roundRect(-e, -e, PAGE.right + 2 * e, PAGE.bottom + 2 * e, r + e); c.fill(); });
  c.strokeStyle = '#4b5377'; c.lineWidth = 2 * D; c.beginPath(); c.roundRect(-e, -e, PAGE.right + 2 * e, PAGE.bottom + 2 * e, r + e); c.stroke();
}

/** The page that lies over the app while the hat is held (CirclePage.kt). */
function circlePage(c, now) {
  const shown = ramp(now, circle.dark, 140) * (1 - ramp(now, circle.ends, 420));
  if (shown <= 0) return;
  within(c, () => {
    c.globalAlpha = shown;
    c.fillStyle = 'rgb(0 0 0 / 0.32)'; c.fillRect(0, 0, PAGE.right, PAGE.bottom);
    const f = clamp(Writing.ease((now - circle.begins) / (circle.ends - circle.begins)), 0, 1), n = Math.floor(f * 240);
    if (n > 0) layered(c, 'line', 1, (l) => { line(l, P(polyline(circle.points.slice(0, n + 1))), PENCIL_RED, 4.8 * D, 'round', 'round'); bite(l, PAGE); });
    if (now < circle.ends) { const at = circle.tip(now); pencil(c, { tip: pt(at.x * D, at.y * D), degrees: WRITING_DEGREES, lift: 0, size: ramp(now, circle.dark, 140) }); }
  });
}

function render(ms) {
  const t = ((ms % DUR) + DUR) % DUR, c = stage;
  // Where in his visit he is: a visit that began before the seam is still going on after it.
  const nowOf = (v) => (t >= v.startsAt ? t - v.startsAt : t - v.startsAt + DUR);
  const u = zoom.at(t), y = height.at(t), k = (u * SCALE) / D;
  OUT.k = k;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.filter = 'none';
  c.drawImage(backdrop, 0, 0);
  c.setTransform(k, 0, 0, k, (SW * SCALE) / 2 - k * PAGE.cx, (SH * SCALE) / 2 - k * y * D);
  phoneBody(c);
  within(c, () => {
    c.beginPath(); c.roundRect(0, 0, PAGE.right, PAGE.bottom, 44 * D); c.clip();
    drawFeed(c, scroll.at(t));
    // His hat goes when he comes and is back when he has gone.
    let away = 0;
    for (const v of visits) {
      const now = nowOf(v);
      if (now < v.goneAt) away = Math.max(away, ramp(now, 0, 150));
      else if (now < v.goneAt + 900) away = 1 - spring(now - v.goneAt, 0.6, 260);
    }
    hatTab(c, PAGE, away);
    circlePage(c, t);
    for (const v of visits) v.draw(c, nowOf(v));
    visits.forEach((v, i) => {
      if (!v.opens || t < v.opens || t > v.closes + 110) return;
      const open = t < v.closes ? 1 - 0.6 * (1 - spring(t - v.opens, 0.68, 420)) : 1 - ramp(t, v.closes, 110);
      const button = bubble(c, v, POSTS[i], open);
      if (v.offYouGo && !v.sent) { v.sent = true; touches.push({ from: v.offYouGo, until: v.offYouGo + 110, at: () => pt(button.x / D, button.y / D) }); }
    });
    c.fillStyle = 'rgb(20 22 34 / 0.75)'; c.beginPath(); c.roundRect(PAGE.cx - 60 * D, 877 * D, 120 * D, 4 * D, 2 * D); c.fill();
    for (const f of touches) {
      const on = clamp((t - f.from) / 70, 0, 1) * (1 - clamp((t - f.until) / 260, 0, 1));
      if (on <= 0 || t < f.from) continue;
      const at = f.at(Math.min(t, f.until)), r = (17 + 9 * clamp((t - f.until) / 260, 0, 1)) * D;
      c.fillStyle = `rgb(38 48 110 / ${0.24 * on})`; c.strokeStyle = `rgb(255 255 255 / ${0.95 * on})`; c.lineWidth = 2.5 * D;
      within(c, () => { c.shadowColor = `rgb(0 0 0 / ${0.4 * on})`; c.shadowBlur = 8; c.beginPath(); c.arc(at.x * D, at.y * D, r, 0, TAU); c.stroke(); });
      c.beginPath(); c.arc(at.x * D, at.y * D, r, 0, TAU); c.fill();
    }
  });
  // What the finger is doing, in the margin beside where it does it.
  c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  for (const s of captions) {
    const on = ramp(t, s.from, 240) * (1 - ramp(t, s.until, 200));
    if (on <= 0) continue;
    c.globalAlpha = on; c.font = "700 21px 'Bricolage'"; c.letterSpacing = '-0.2px'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#F1F2F8';
    const x = SW / 2 - PAGE.cx / D * u - 30 - (1 - on) * 8, mid = SH / 2 + (s.y - y) * u;
    s.text.forEach((l, i) => c.fillText(l, x, mid + (i - (s.text.length - 1) / 2) * 25));
    c.globalAlpha = 1;
  }
}
window.render = render;

window.ready = Promise.all(['700 20px Bricolage', '420 20px Bricolage', '400 20px Feed', '600 20px Feed'].map((f) => document.fonts.load(f))).then(() => {
  paintBackdrop();
  build();
  render(slopOpen()); // once with the first bubble up, so that the tap on its button is known
  const q = new URLSearchParams(location.search);
  if (q.has('play')) { const t0 = performance.now(); (function loop() { render(performance.now() - t0); requestAnimationFrame(loop); })(); } else render(parseFloat(q.get('t') || 0) * 1000);
  return DUR;
});
const slopOpen = () => visits[0].opens + 900;
