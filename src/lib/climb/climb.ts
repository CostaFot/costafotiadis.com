// "Play this post": the run on screen. The page itself is the level; this
// scrolls it with the climber, cuts it off at the collector's line with a
// clip-path, and draws everything that moves on one canvas over the top.
// Nothing in the post is changed, and closing the game puts the page back.
import './climb.css';
import { readLevel, type Level, type Platform } from './level';
import { BODY, STEP, from, newRun, step, type Event, type Input, type Run } from './engine';
import { fx, isOn, toggle, wake } from './sound';

interface Letter { ch: string; x: number; y: number; vx: number; vy: number; r: number; vr: number; font: string; color: string; age: number }
interface Pop { text: string; x: number; y: number; age: number }
interface Glow { p: Platform; age: number; spring: boolean }

const KEYS: Record<string, keyof Input> = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up', ' ': 'up', ArrowDown: 'down', s: 'down',
};
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const BEST = `climb:${location.pathname}`;
const best = () => { try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; } };
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

let playing = false;

export function play(button: HTMLElement) {
  if (playing) return;
  playing = true;
  wake();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wrap = document.querySelector<HTMLElement>('.wrap')!;
  const root = getComputedStyle(document.documentElement);
  const color = (name: string) => root.getPropertyValue(name).trim();
  const accent = color('--accent'), bg = color('--bg'), fg = color('--fg'), mono = color('--mono');
  const home = scrollY;

  const canvas = document.createElement('canvas');
  canvas.className = 'climb-canvas';
  const ctx = canvas.getContext('2d')!;
  const hud = document.createElement('div');
  hud.className = 'climb-hud';
  hud.innerHTML = '<span class="t"></span><span class="b"></span><span class="h"></span><button type="button" class="m"></button><button type="button" class="q">quit</button>';
  const hint = document.createElement('p');
  hint.className = 'climb-hint';
  hint.innerHTML = matchMedia('(pointer: coarse)').matches
    ? 'Climb to the title, ▲ twice jumps twice. <b>Links are springs</b>, hold ▲ to climb pictures.'
    : '<kbd>←</kbd> <kbd>→</kbd> move, <kbd>space</kbd> jump, twice if you must. <b>Links are springs</b>, hold <kbd>space</kbd> to climb pictures.';
  const pad = document.createElement('div');
  pad.className = 'climb-pad';
  pad.innerHTML = '<span><button type="button" data-k="left" aria-label="Left">◀</button><button type="button" data-k="right" aria-label="Right">▶</button></span><button type="button" data-k="up" aria-label="Jump">▲</button>';
  document.body.append(canvas, hud, hint, pad);
  const q = (s: string) => hud.querySelector<HTMLElement>(s)!;
  const mute = q('.m');
  const showSound = () => { mute.textContent = isOn() ? 'sound on' : 'sound off'; };
  showSound();
  mute.onclick = () => { toggle(); showSound(); mute.blur(); };
  q('.q').onclick = () => close();

  let level: Level, run: Run, card: HTMLElement | undefined;
  let letters: Letter[] = [], pops: Pop[] = [], glows: Glow[] = [], puffs: { x: number; y: number; age: number }[] = [];
  let freed = 0, sweep = 0, squash = 0, stride = 0, deadFor = 0, idle = 0;
  const input: Input = { left: false, right: false, up: false, down: false };

  wrap.inert = true;
  document.documentElement.classList.add('climbing');

  function reset() {
    card?.remove();
    card = undefined;
    release();
    wrap.style.clipPath = '';
    level = readLevel(button);
    run = newRun(level);
    letters = []; pops = []; glows = []; puffs = [];
    freed = deadFor = idle = 0;
    sweep = level.platforms.length;
    hint.classList.remove('gone');
    if (local) Object.assign(window, { climb: { level, run, input, step, newRun } });
  }

  // ---- input ---------------------------------------------------------------
  const key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const down = e.type === 'keydown';
    if (down && e.key === 'Escape') { e.preventDefault(); close(); return; }
    // The end card is ordinary buttons, once it has the focus; nothing scrolls.
    if (card?.contains(document.activeElement) && !e.key.startsWith('Arrow')) return;
    if (down && !e.repeat && e.key.toLowerCase() === 'm') mute.click();
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (k) { input[k] = down; e.preventDefault(); }
    e.stopPropagation();
  };
  const still = (e: globalThis.Event) => e.preventDefault();
  const release = () => { input.left = input.right = input.up = input.down = false; };
  for (const b of pad.querySelectorAll<HTMLButtonElement>('button')) {
    const k = b.dataset.k as keyof Input;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); input[k] = true; b.setPointerCapture(e.pointerId); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { input[k] = false; });
    b.addEventListener('contextmenu', still);
  }
  addEventListener('keydown', key, true);
  addEventListener('keyup', key, true);
  addEventListener('wheel', still, { passive: false });
  addEventListener('touchmove', still, { passive: false });
  addEventListener('blur', release);

  // A picture that loads late, or a resize, moves the words: read them again
  // and move the climber by as much as the button moved.
  const watch = new ResizeObserver(() => {
    fit();
    if (!level) return;
    const was = level.start;
    const next = readLevel(button);
    if (next.start.y === was.y && next.right === level.right) return;
    level = next;
    run.y += next.start.y - was.y;
    run.gc += next.start.y - was.y;
    run.x = Math.min(run.x, next.right);
    run.on = undefined;
    sweep = from(level.platforms, run.gc);
    if (local) Object.assign(window, { climb: { level, run, input, step, newRun } });
  });
  watch.observe(document.querySelector('.prose')!);
  watch.observe(canvas);

  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  }

  // ---- what happens --------------------------------------------------------
  const emit = (e: Event) => {
    if (e.type === 'jump') { squash = 0.35; fx.jump(); }
    if (e.type === 'again') { squash = 0.45; puffs.push({ x: run.x, y: run.y, age: 0 }); fx.again(); }
    if (e.type === 'land') { squash = -0.3; if (e.on) glows.push({ p: e.on, age: 0, spring: false }); fx.land(); }
    if (e.type === 'spring') { squash = 0.6; if (e.on) glows.push({ p: e.on, age: 0, spring: true }); fx.spring(); }
    if (e.type === 'beer') { const b = level.beers[e.i]; pops.push({ text: '+1', x: b.x, y: b.y - 12, age: 0 }); fx.beer(); }
    if (e.type === 'win') { squash = 0.5; fx.win(); end(true); }
    if (e.type === 'collected') { fx.collected(); end(false); }
  };

  /** Words the line has reached come apart and fall into it. */
  function collect() {
    while (sweep > 0 && level.platforms[sweep - 1].top > run.gc) {
      const p = level.platforms[--sweep];
      if (p.kind === 'edge') continue;
      freed++;
      if (calm || !p.text || letters.length > 500 || p.top > scrollY + innerHeight) continue;
      ctx.font = p.font!;
      let x = p.x;
      for (const ch of p.text) {
        const w = ctx.measureText(ch).width;
        letters.push({ ch, x: x + w / 2, y: p.baseline!, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 130, r: 0, vr: (Math.random() - 0.5) * 9, font: p.font!, color: p.color!, age: 0 });
        x += w;
      }
    }
  }

  function end(won: boolean) {
    release();
    const old = best();
    const record = won && (!old || run.t < old);
    if (record) try { localStorage.setItem(BEST, String(run.t)); } catch { /* private window */ }
    hint.classList.add('gone');
    setTimeout(() => {
      if (!playing || !run.over) return;
      card = document.createElement('div');
      card.className = 'climb-card';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-label', won ? 'You made it' : 'Collected');
      const beers = level.beers.length ? `🍺 ${run.beers.size} of ${level.beers.length}` : '';
      const lines = won
        ? [`${clock(run.t)}${record ? (old ? ', a new best' : '') : `, best is ${clock(old)}`}`, beers]
        : [`${freed.toLocaleString('en-GB')} words freed, and you`, `${climbed()}% of the way up`];
      card.innerHTML = `<h2>${won ? 'Still referenced' : 'Garbage collected'}</h2>${lines.filter(Boolean).map((l) => `<p>${l}</p>`).join('')}<div><button type="button" class="pill again">${won ? 'Go again' : 'Try again'}</button><button type="button" class="pill leave">Back to the post</button></div>`;
      document.body.append(card);
      const again = card.querySelector<HTMLButtonElement>('.again')!;
      again.onclick = reset;
      card.querySelector<HTMLButtonElement>('.leave')!.onclick = () => close(won);
      // Not at once: whoever is still hammering space would restart unread.
      const mine = card;
      setTimeout(() => { if (card === mine) again.focus({ preventScroll: true }); }, 500);
    }, won ? 700 : 900);
  }
  const climbed = () => Math.max(0, Math.min(100, Math.round((100 * (level.start.y - run.y)) / (level.start.y - level.goal))));

  // ---- drawing -------------------------------------------------------------
  function draw(dt: number) {
    const k = canvas.width / canvas.clientWidth, W = canvas.clientWidth, H = canvas.clientHeight, top = scrollY, now = performance.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, -scrollX * k, -top * k);

    // the links, marked as springs
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = from(level.platforms, top - 20); i < level.platforms.length && level.platforms[i].top < Math.min(run.gc, top + H); i++) {
      const p = level.platforms[i];
      if (p.kind !== 'link' || p.w < 12) continue;
      const lift = calm ? 0 : 2 * Math.sin(now / 180 + p.x), x = p.x + p.w / 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, p.top - 4 - lift); ctx.lineTo(x, p.top - 8 - lift); ctx.lineTo(x + 4, p.top - 4 - lift);
      ctx.stroke();
    }

    // the word last stood on
    glows = glows.filter((g) => (g.age += dt) < 0.45);
    for (const { p, age, spring } of glows) {
      const f = 1 - age / 0.45, wide = Math.min(p.w, 320), x = p.kind === 'edge' ? run.x - wide / 2 : p.x;
      ctx.globalAlpha = f * (spring ? 0.55 : 0.28);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(x - 3, p.top - 3, wide + 6, (p.kind === 'edge' ? 4 : p.baseline! - p.top + 7), 4);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.font = '20px sans-serif';
    ctx.fillStyle = fg;
    level.beers.forEach((b, i) => {
      if (run.beers.has(i) || b.y > run.gc || b.y < top - 40 || b.y > top + H + 40) return;
      ctx.fillText('🍺', b.x, b.y + 7 + (calm ? 0 : 3 * Math.sin(now / 260 + i)));
    });

    letters = letters.filter((l) => (l.age += dt) < 1.1);
    for (const l of letters) {
      l.vy += 900 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.r += l.vr * dt;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.r);
      ctx.globalAlpha = Math.max(0, 1 - l.age / 1.1);
      ctx.font = l.font;
      ctx.fillStyle = l.color;
      ctx.fillText(l.ch, 0, 0);
      ctx.restore();
    }

    puffs = puffs.filter((p) => (p.age += dt) < 0.3);
    ctx.lineWidth = 2;
    for (const p of puffs) {
      ctx.globalAlpha = 1 - p.age / 0.3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 6 + p.age * 50, 2 + p.age * 12, 0, 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (run.started) line(W, now);
    if (run.over !== 'collected' || deadFor < 0.5) climber(dt);

    pops = pops.filter((p) => (p.age += dt) < 0.8);
    ctx.font = `700 14px ${mono}`;
    ctx.fillStyle = accent;
    for (const p of pops) { ctx.globalAlpha = 1 - p.age / 0.8; ctx.fillText(p.text, p.x, p.y - p.age * 40); }
    ctx.globalAlpha = 1;
  }

  function line(W: number, now: number) {
    const y = run.gc, heat = ctx.createLinearGradient(0, y - 90, 0, y);
    ctx.fillStyle = accent;
    const hex = String(ctx.fillStyle).slice(0, 7);
    heat.addColorStop(0, `${hex}00`);
    heat.addColorStop(1, `${hex}ff`);
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = heat;
    ctx.fillRect(0, y - 90, W, 90);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let x = 0; x <= W + 8; x += 8) {
      const j = calm ? 0 : Math.sin(x * 0.05 + now / 90) * 2.2 + Math.sin(x * 0.13 - now / 60) * 1.4;
      if (x) ctx.lineTo(x, y + j); else ctx.moveTo(x, y + j);
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = `500 11px ${mono}`;
    ctx.textAlign = 'left';
    const label = `gc: freed ${freed.toLocaleString('en-GB')} words`, x = Math.max(12, level.left);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(x, y + 6, ctx.measureText(label).width + 14, 19, 4);
    ctx.fill();
    // Black on orange, white on Windows 95's navy.
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    ctx.fillStyle = r * 0.3 + g * 0.59 + b * 0.11 > 90 ? '#111' : '#fff';
    ctx.fillText(label, x + 7, y + 19);
    ctx.textAlign = 'center';
  }

  // A text cursor that grew legs. Left alone it blinks, like any other.
  function climber(dt: number) {
    const speed = Math.abs(run.vx), moving = speed > 20;
    stride += (run.climbing ? Math.abs(run.vy) : speed) * dt * 0.075;
    squash += (0 - squash) * Math.min(1, dt * 12);
    idle = moving || !run.on || run.over ? 0 : idle + dt;
    const lit = calm || idle < 1.2 || Math.floor((idle - 1.2) / 0.53) % 2 === 1;
    const tall = 22 * (1 + squash * 0.5), wide = 11 * (1 - squash * 0.45), hop = run.on && moving ? Math.abs(Math.sin(stride)) * 2 : 0;
    const gone = run.over === 'collected' ? Math.max(0, 1 - deadFor / 0.5) : 1;

    ctx.save();
    ctx.globalAlpha = gone;
    ctx.translate(run.x, run.y);
    if (gone < 1) ctx.rotate(deadFor * 5);
    ctx.rotate((run.vx / 270) * (run.on ? 0.1 : 0.2));

    // legs
    const swing = run.climbing || moving ? Math.sin(stride) * 5 : 0, tuck = run.on || run.climbing ? 0 : 3;
    const legs = () => {
      ctx.beginPath();
      ctx.moveTo(-2, -8 - hop); ctx.lineTo(-3 + swing, -tuck - Math.max(0, swing) * 0.4);
      ctx.moveTo(2, -8 - hop); ctx.lineTo(3 - swing, -tuck - Math.max(0, -swing) * 0.4);
      ctx.stroke();
    };
    const body = (grow: number) => {
      ctx.beginPath();
      ctx.roundRect(-wide / 2 - grow, -7 - hop - tall - grow, wide + grow * 2, tall + grow * 2, 3 + grow);
      ctx.roundRect(-wide / 2 - 2.5 - grow, -7 - hop - tall - 1.5 - grow, wide + 5 + grow * 2, 3.5 + grow * 2, 1.75 + grow);
      ctx.fill();
    };
    // a rim of the page's colour keeps it readable on code and pictures
    ctx.strokeStyle = bg; ctx.lineWidth = 5; legs();
    ctx.fillStyle = bg; body(1.8);
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2; legs();
    ctx.fillStyle = accent;
    ctx.globalAlpha = gone * (lit ? 1 : 0.25);
    body(0);
    ctx.globalAlpha = gone;

    // eyes, looking where it is going
    const ey = -7 - hop - tall * 0.66, look = run.facing * 1.1, up = run.climbing || run.vy < -100 ? -0.9 : run.vy > 250 ? 0.9 : 0;
    for (const side of [-1, 1]) {
      const ex = side * 3.1 + run.facing * 1.3;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ex, ey, 3.1, 0, 7); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(ex + look, ey + up, 1.6, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // ---- the loop ------------------------------------------------------------
  let last = performance.now(), spare = 0, frame = 0;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (spare += dt; spare >= STEP; spare -= STEP) step(level, run, input, innerHeight, emit);
    if (run.over) deadFor += dt;
    // Caught: the line runs on up the page a little, then rests.
    if (run.over === 'collected' && deadFor < 0.9) run.gc -= 160 * dt;
    if (run.started) hint.classList.toggle('gone', run.t > 5 || !!run.over);

    const want = run.y - innerHeight * (run.over === 'win' ? 0.4 : 0.56);
    scrollTo({ top: scrollY + (want - scrollY) * (1 - Math.exp(-dt * 7)), left: scrollX, behavior: 'instant' });
    if (run.started) {
      collect();
      const b = wrap.getBoundingClientRect();
      wrap.style.clipPath = `inset(-200px -200px ${Math.max(0, b.bottom + scrollY - run.gc)}px -200px)`;
    }
    draw(dt);
    q('.t').textContent = clock(run.t);
    q('.b').textContent = level.beers.length ? `🍺 ${run.beers.size}/${level.beers.length}` : '';
    q('.h').textContent = `${climbed()}%`;
  }

  function close(stay = false) {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frame);
    watch.disconnect();
    removeEventListener('keydown', key, true);
    removeEventListener('keyup', key, true);
    removeEventListener('wheel', still);
    removeEventListener('touchmove', still);
    removeEventListener('blur', release);
    for (const el of [canvas, hud, hint, pad, card]) el?.remove();
    wrap.inert = false;
    wrap.style.clipPath = '';
    document.documentElement.classList.remove('climbing');
    // After a win the reader is at the title, a good place to start reading.
    if (!stay) { scrollTo({ top: home, behavior: 'instant' }); button.focus({ preventScroll: true }); }
  }

  fit();
  reset();
  frame = requestAnimationFrame((now) => { last = now; tick(now); });
}
