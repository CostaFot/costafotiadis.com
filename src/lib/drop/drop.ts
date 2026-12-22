// The game on every post, on screen. The page itself is the level: this
// scrolls it with him, cuts it off at the collector's line with a clip-path,
// hides the words he has smashed with a CSS highlight, and draws everything
// that moves on one canvas over the top. Nothing in the post is changed, and
// closing the game puts the page back.
import './drop.css';
import { readLevel, type Level, type Word } from './level';
import { BODY, BUZZ, STEP, from, newRun, step, type Event, type Input, type Run } from './engine';
import { fx, isOn, toggle, wake } from './sound';

interface Letter { ch: string; x: number; y: number; vx: number; vy: number; g: number; r: number; vr: number; font: string; color: string; age: number }

const KEYS: Record<string, keyof Input> = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };
const BEST = `drop:${location.pathname}`;
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

let playing = false;

export function play(button: HTMLElement) {
  if (playing) return;
  playing = true;
  wake();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const wrap = document.querySelector<HTMLElement>('.wrap')!;
  const root = getComputedStyle(document.documentElement);
  const color = (name: string) => root.getPropertyValue(name).trim();
  const accent = color('--accent'), bg = color('--bg'), fg = color('--fg'), mono = color('--mono');
  const home = scrollY;

  const add = (tag: string, className: string) => {
    const el = document.createElement(tag);
    el.className = className;
    document.body.append(el);
    return el;
  };
  const canvas = add('canvas', 'drop-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = accent;
  const hex = String(ctx.fillStyle).slice(0, 7);
  // Black on orange, white on Windows 95's navy.
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const onAccent = r * 0.3 + g * 0.59 + b * 0.11 > 90 ? '#111' : '#fff';

  const hud = add('div', 'drop-hud');
  hud.innerHTML = '<span class="t"></span><span class="b"></span><button type="button" class="m"></button><button type="button" class="q">quit</button>';
  const say = add('p', 'drop-say');
  const q = (s: string) => hud.querySelector<HTMLElement>(s)!;
  const mute = q('.m');
  const showSound = () => { mute.textContent = isOn() ? 'sound on' : 'sound off'; };
  showSound();
  mute.onclick = () => { toggle(); showSound(); mute.blur(); };
  q('.q').onclick = () => close();

  let level: Level, run: Run, card: HTMLElement | undefined;
  let letters: Letter[] = [], pops: { x: number; y: number; age: number }[] = [];
  let sweep = 0, squash = 0, stride = 0, overFor = 0, sayFor = 0;
  const input: Input = { left: false, right: false };

  // The words he went through, invisible without touching the page.
  const smashed = 'highlights' in CSS ? new Highlight() : undefined;
  if (smashed) CSS.highlights.set('smashed', smashed);

  wrap.inert = true;
  document.documentElement.classList.add('dropping');

  const release = () => { input.left = input.right = false; };
  const expose = () => { if (local) Object.assign(window, { drop: { level, run, input, step, newRun } }); };
  function reset() {
    card?.remove();
    card = undefined;
    release();
    wrap.style.clipPath = '';
    smashed?.clear();
    level = readLevel(button);
    run = newRun(level);
    letters = []; pops = [];
    sweep = overFor = 0;
    tell(touch ? '<b>Hold a side of the screen</b> to steer.<br>Reach the end before the page is deleted.' : '<b><kbd>←</kbd> <kbd>→</kbd></b> to steer.<br>Reach the end before the page is deleted.', Infinity);
    expose();
  }

  /** One short line beside him, for a while. */
  function tell(html: string, seconds: number) {
    say.innerHTML = html;
    sayFor = seconds;
  }
  /** The first time only, ever: what a link and a block of code do to him. */
  function once(what: string, html: string) {
    if (read(`drop:knows-${what}`)) return;
    save(`drop:knows-${what}`, '1');
    tell(html, 2.6);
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
    if (k) input[k] = down;
    if (k || /^(Arrow|Page|Home|End| )/.test(e.key)) e.preventDefault();
    e.stopPropagation();
  };
  const still = (e: globalThis.Event) => e.preventDefault();
  const hold = (e: PointerEvent) => {
    if ((e.target as Element).closest?.('.drop-hud, .drop-card')) return;
    release();
    if (e.type === 'pointerdown' || (e.type === 'pointermove' && e.buttons)) input[e.clientX < innerWidth / 2 ? 'left' : 'right'] = true;
  };
  const POINTER = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
  addEventListener('keydown', key, true);
  addEventListener('keyup', key, true);
  for (const t of POINTER) addEventListener(t, hold);
  addEventListener('wheel', still, { passive: false });
  addEventListener('touchmove', still, { passive: false });
  addEventListener('contextmenu', still);
  addEventListener('blur', release);

  // A picture that loads late, or a resize, moves the words below it: read
  // them again. What is already smashed stays smashed.
  const watch = new ResizeObserver(() => {
    fit();
    if (!level) return;
    const next = readLevel(button);
    if (next.goal === level.goal && next.right === level.right) return;
    const gone = new Set([...run.broken].map((w) => `${w.from}:${w.node.textContent}`));
    level = next;
    run.broken = new Set(level.words.filter((w) => gone.has(`${w.from}:${w.node.textContent}`)));
    run.on = undefined;
    run.x = Math.max(level.left, Math.min(level.right, run.x));
    sweep = from(level.words, run.gc);
    expose();
  });
  watch.observe(document.querySelector('.prose')!);
  watch.observe(canvas);

  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  }

  // ---- what happens --------------------------------------------------------
  /** A word in letters: thrown about by him, or drawn up into the line. */
  function shatter(w: Word, up: boolean) {
    if (calm || !w.text || letters.length > 450) return;
    ctx.font = w.font;
    let x = w.x;
    for (const ch of w.text) {
      const wide = ctx.measureText(ch).width, cx = x + wide / 2;
      letters.push({
        ch, x: cx, y: w.baseline, r: 0, vr: (Math.random() - 0.5) * 12, font: w.font, color: w.color, age: 0,
        vx: up ? (Math.random() - 0.5) * 60 : (cx - run.x) * 5 + (Math.random() - 0.5) * 120,
        vy: up ? -30 - Math.random() * 60 : -60 - Math.random() * 190, g: up ? -500 : 1000,
      });
      x += wide;
    }
  }
  function hide(w: Word) {
    if (!smashed) return;
    const range = document.createRange();
    range.setStart(w.node, w.from);
    range.setEnd(w.node, w.to);
    smashed.add(range);
  }

  const emit = (e: Event) => {
    if (e.type === 'smash') { squash = -0.25; shatter(e.word, false); hide(e.word); fx.smash(); }
    if (e.type === 'land') { squash = -0.4; fx.land(); once('code', 'Code is tough. Go round it.'); }
    if (e.type === 'bounce') { squash = 0.5; shatter(e.word, false); hide(e.word); fx.bounce(); once('link', 'Links bounce you back up.'); }
    if (e.type === 'beer') { pops.push({ ...level.beers[e.i], age: 0 }); fx.beer(); once('beer', 'Beer! Nothing slows you down.'); }
    if (e.type === 'win') { squash = -0.5; fx.win(); end(true); }
    if (e.type === 'collected') { fx.collected(); end(false); }
  };

  function end(won: boolean) {
    release();
    sayFor = 0;
    const old = Number(read(BEST)) || 0, record = won && (!old || run.t < old);
    if (record) save(BEST, String(run.t));
    setTimeout(() => {
      if (!playing || !run.over) return;
      card = add('div', 'drop-card');
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-label', won ? 'You made it' : 'Garbage collected');
      const lines = won
        ? [`${clock(run.t)}${!old ? '' : record ? ', a new best' : `, best is ${clock(old)}`}`, `🍺 ${run.beers.size} of ${level.beers.length}`]
        : [`${Math.round((100 * (run.y - level.start.y)) / (level.goal - level.start.y))}% of the way down.`, 'Stay below the line, it deletes everything.'];
      card.innerHTML = `<h2>${won ? 'You made it' : 'Garbage collected'}</h2>${lines.map((l) => `<p>${l}</p>`).join('')}<div><button type="button" class="pill again">Go again</button><button type="button" class="pill leave">Read the post</button></div>`;
      const again = card.querySelector<HTMLButtonElement>('.again')!, mine = card;
      again.onclick = reset;
      card.querySelector<HTMLButtonElement>('.leave')!.onclick = () => close();
      // Not at once: whoever is still leaning on a key would miss it.
      setTimeout(() => { if (card === mine) again.focus({ preventScroll: true }); }, 400);
    }, won ? 600 : 800);
  }

  // ---- drawing -------------------------------------------------------------
  function draw(dt: number) {
    const k = canvas.width / canvas.clientWidth, W = canvas.clientWidth, H = canvas.clientHeight, top = scrollY, now = performance.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, -scrollX * k, -top * k);
    ctx.textAlign = 'center';

    // Links wear a little arrow: they send him back up.
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = from(level.words, Math.max(run.gc, top - 20)); i < level.words.length && level.words[i].top < top + H; i++) {
      const w = level.words[i];
      if (w.kind !== 'link' || w.w < 12 || run.broken.has(w)) continue;
      const lift = calm ? 0 : 2 * Math.sin(now / 180 + w.x), x = w.x + w.w / 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, w.top - 4 - lift); ctx.lineTo(x, w.top - 8 - lift); ctx.lineTo(x + 4, w.top - 4 - lift);
      ctx.stroke();
    }

    // The code under him gives way.
    if (run.on) {
      ctx.globalAlpha = Math.min(0.6, run.stood * 1.5);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(run.on.x - 3, run.on.top - 3, run.on.w + 6, run.on.baseline - run.on.top + 7, 4);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.font = '24px sans-serif';
    ctx.fillStyle = fg;
    level.beers.forEach((b, i) => {
      if (run.beers.has(i) || b.y < run.gc || b.y < top - 40 || b.y > top + H + 40) return;
      ctx.fillText('🍺', b.x, b.y + 9 + (calm ? 0 : 3 * Math.sin(now / 260 + i)));
    });

    letters = letters.filter((l) => (l.age += dt) < 0.9);
    for (const l of letters) {
      l.vy += l.g * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.r += l.vr * dt;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.r);
      ctx.globalAlpha = Math.max(0, 1 - l.age / 0.9);
      ctx.font = l.font;
      ctx.fillStyle = l.color;
      ctx.fillText(l.ch, 0, 0);
      ctx.restore();
    }

    if (run.started) line(W, now);
    if (run.over !== 'collected' || overFor < 0.5) him(dt);

    pops = pops.filter((p) => (p.age += dt) < 0.8);
    ctx.font = `700 15px ${mono}`;
    ctx.fillStyle = accent;
    for (const p of pops) { ctx.globalAlpha = 1 - p.age / 0.8; ctx.fillText('+1', p.x, p.y - p.age * 40); }
    ctx.globalAlpha = 1;
  }

  function line(W: number, now: number) {
    const y = run.gc, heat = ctx.createLinearGradient(0, y, 0, y + 90);
    heat.addColorStop(0, `${hex}ff`);
    heat.addColorStop(1, `${hex}00`);
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = heat;
    ctx.fillRect(0, y, W, 90);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let x = 0; x <= W + 8; x += 8) {
      const j = calm ? 0 : Math.sin(x * 0.05 + now / 90) * 2.2 + Math.sin(x * 0.13 - now / 60) * 1.4;
      if (x) ctx.lineTo(x, y + j); else ctx.moveTo(x, y + j);
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = `500 11px ${mono}`;
    ctx.textAlign = 'left';
    const label = 'garbage collector', x = Math.max(12, level.left);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(x, y - 25, ctx.measureText(label).width + 14, 19, 4);
    ctx.fill();
    ctx.fillStyle = onAccent;
    ctx.fillText(label, x + 7, y - 12);
    ctx.textAlign = 'center';
  }

  // A text cursor that grew legs.
  function him(dt: number) {
    const standing = !!run.on || !run.started || run.over === 'win', moving = Math.abs(run.vx) > 20;
    stride += (standing ? Math.abs(run.vx) * 0.075 : 14) * dt;
    squash -= squash * Math.min(1, dt * 12);
    const tall = 23 * (1 + squash * 0.5), wide = 12 * (1 - squash * 0.45), gone = run.over === 'collected' ? Math.max(0, 1 - overFor / 0.5) : 1;

    ctx.save();
    ctx.globalAlpha = gone;
    ctx.translate(run.x, run.y);
    if (gone < 1) ctx.rotate(overFor * 5);
    ctx.rotate((run.vx / 320) * (standing ? 0.1 : 0.28));

    // the beer: a fizzing glow while nothing can slow him
    if (run.buzz) {
      ctx.globalAlpha = gone * 0.45 * (run.buzz / BUZZ);
      ctx.fillStyle = accent;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.roundRect(-wide / 2, -7 - tall - i * 13, wide, tall, 4); ctx.fill(); }
      ctx.globalAlpha = gone;
    }

    const swing = standing ? (moving ? Math.sin(stride) * 5 : 0) : Math.sin(stride) * 3, tuck = standing ? 0 : 2;
    const legs = () => {
      ctx.beginPath();
      ctx.moveTo(-2.5, -8); ctx.lineTo(-3.5 + swing, -tuck - Math.max(0, swing) * 0.4);
      ctx.moveTo(2.5, -8); ctx.lineTo(3.5 - swing, -tuck - Math.max(0, -swing) * 0.4);
      ctx.stroke();
    };
    const body = (grow: number) => {
      ctx.beginPath();
      ctx.roundRect(-wide / 2 - grow, -7 - tall - grow, wide + grow * 2, tall + grow * 2, 3 + grow);
      ctx.roundRect(-wide / 2 - 2.5 - grow, -8.5 - tall - grow, wide + 5 + grow * 2, 3.5 + grow * 2, 1.75 + grow);
      ctx.fill();
    };
    // a rim of the page's colour keeps him readable on code and pictures
    ctx.strokeStyle = bg; ctx.lineWidth = 5; legs();
    ctx.fillStyle = bg; body(1.8);
    ctx.strokeStyle = accent; ctx.lineWidth = 2.4; legs();
    ctx.fillStyle = accent; body(0);

    // eyes: down where he is falling, up when a link throws him
    const ey = -7 - tall * 0.66, down = standing ? 0 : run.vy < 0 ? -1.2 : 1.2;
    for (const side of [-1, 1]) {
      const ex = side * 3.3 + run.facing;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ex, ey, 3.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(ex + run.facing * 0.9, ey + down, 1.7, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  /** Keeps what he is told beside him and on the screen. */
  function place(dt: number) {
    if (sayFor === Infinity && run.started) sayFor = 1.2;
    sayFor -= dt;
    say.classList.toggle('gone', sayFor <= 0);
    if (sayFor <= 0) return;
    const w = say.offsetWidth, x = run.x - scrollX, right = x + 24 + w < innerWidth - 8;
    // Beside him if there is room, under him if not.
    const beside = right || x - 24 - w > 8;
    say.style.left = `${beside ? (right ? x + 24 : x - 24 - w) : Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px`;
    say.style.top = `${run.y - scrollY + (beside ? -BODY.tall / 2 - say.offsetHeight / 2 : 14)}px`;
  }

  // ---- the loop ------------------------------------------------------------
  let last = performance.now(), spare = 0, frame = 0;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (spare += dt; spare >= STEP; spare -= STEP) step(level, run, input, innerHeight, emit);
    if (run.over) overFor += dt;
    // Caught: the line runs on down the page a little, then rests.
    if (run.over === 'collected' && overFor < 0.8) run.gc += 160 * dt;

    // He falls in the upper part of the screen, so what is coming shows.
    const want = run.y - innerHeight * (run.started ? 0.36 : 0.5);
    scrollTo({ top: scrollY + (want - scrollY) * (1 - Math.exp(-dt * 7)), left: scrollX, behavior: 'instant' });
    if (run.started) {
      for (; sweep < level.words.length && level.words[sweep].top < run.gc; sweep++) {
        const w = level.words[sweep];
        if (!run.broken.has(w) && w.top > scrollY - 60) shatter(w, true);
      }
      wrap.style.clipPath = `inset(${Math.max(0, run.gc - (wrap.getBoundingClientRect().top + scrollY))}px -200px -200px -200px)`;
    }
    draw(dt);
    place(dt);
    q('.t').textContent = clock(run.t);
    q('.b').textContent = `🍺 ${run.beers.size}/${level.beers.length}`;
  }

  function close() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frame);
    watch.disconnect();
    removeEventListener('keydown', key, true);
    removeEventListener('keyup', key, true);
    for (const t of POINTER) removeEventListener(t, hold);
    removeEventListener('wheel', still);
    removeEventListener('touchmove', still);
    removeEventListener('contextmenu', still);
    removeEventListener('blur', release);
    for (const el of [canvas, hud, say, card]) el?.remove();
    if (smashed) CSS.highlights.delete('smashed');
    wrap.inert = false;
    wrap.style.clipPath = '';
    document.documentElement.classList.remove('dropping');
    scrollTo({ top: home, behavior: 'instant' });
    button.focus({ preventScroll: true });
  }

  fit();
  reset();
  frame = requestAnimationFrame((now) => { last = now; tick(now); });
}
