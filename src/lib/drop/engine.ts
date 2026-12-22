// The rules, with no DOM in them: one fixed step at a time, so a run plays the
// same at any frame rate and scripts/drop-check.mjs can play one without
// drawing it. Two keys, left and right; gravity does the rest.
import type { Level, Word } from './level';

export const STEP = 1 / 120;
export const BODY = { half: 6, tall: 30 };
const G = 1700, FALL = 440, RUN = 320, ACCEL = 3200;
/** How long a word holds him, longer if he just hangs there; how long code
    does; and a link's kick up. */
const HOLD = 0.06, HANG = 0.17, TOUGH = 0.26, BOUNCE = 520;
/** Seconds a beer lasts: until then words do not slow him down. */
export const BUZZ = 0.9;
const STAIR = 9;

export interface Input { left: boolean; right: boolean }
export type Event =
  | { type: 'smash' | 'land' | 'bounce'; word: Word }
  | { type: 'beer'; i: number }
  | { type: 'win' | 'collected' };

export interface Run {
  x: number; y: number; vx: number; vy: number; facing: 1 | -1;
  /** The bit of code he is standing on, and for how long. */
  on?: Word; stood: number;
  /** Seconds left hanging in the word he just went into. */
  held: number;
  /** Nothing moves until the first key. */
  started: boolean; t: number;
  /** The collector's line: everything above it is gone. */
  gc: number;
  buzz: number; beers: Set<number>; broken: Set<Word>;
  over?: 'win' | 'collected';
}

export function newRun(level: Level): Run {
  return {
    x: level.start.x, y: level.start.y, vx: 0, vy: -330, facing: 1, stood: 0, held: 0, started: false, t: 0,
    gc: level.start.y - 330, buzz: 0, beers: new Set(), broken: new Set(),
  };
}

/** Index of the first word at or below `y` in the sorted list. */
export function from(words: Word[], y: number) {
  let lo = 0, hi = words.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (words[mid].top < y) lo = mid + 1; else hi = mid; }
  return lo;
}

export function step(level: Level, s: Run, input: Input, view: number, emit: (e: Event) => void) {
  if (s.over) return;
  const { words } = level, dt = STEP;

  if (!s.started) {
    // He hops out of the button and waits on it.
    s.vy += G * dt;
    s.y = Math.min(level.start.y, s.y + s.vy * dt);
    if (s.y === level.start.y && s.vy > 0) { s.vy = 0; s.started = input.left || input.right; }
    return;
  }

  s.t += dt;
  s.buzz = Math.max(0, s.buzz - dt);
  // It speeds up for half a minute, eases off a little when it is right behind
  // him, and is never much more than a screen away.
  const chase = (115 + 75 * Math.min(1, s.t / 25)) * (s.y - s.gc < 130 ? 0.9 : 1);
  s.gc = Math.max(s.gc + chase * dt, s.y - view * 0.7);

  const want = (Number(input.right) - Number(input.left)) * RUN;
  if (want) s.facing = want > 0 ? 1 : -1;
  s.vx += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, want - s.vx));
  s.x = Math.max(level.left + BODY.half, Math.min(level.right - BODY.half, s.x + s.vx * dt));

  const under = (w: Word) => w.kind !== 'air' && !s.broken.has(w) && w.x - BODY.half < s.x && w.x + w.w + BODY.half > s.x;
  const smash = (w: Word) => { s.broken.add(w); emit({ type: 'smash', word: w }); };

  if (s.on) {
    // Walking along a line of code, whose words are not all one height.
    let best: Word | undefined;
    for (let i = from(words, s.y - STAIR); i < words.length && words[i].top <= s.y + STAIR; i++) {
      const w = words[i];
      if (w.kind === 'code' && under(w) && (!best || Math.abs(w.top - s.y) < Math.abs(best.top - s.y))) best = w;
    }
    s.stood = best === s.on ? s.stood + dt : 0;
    s.on = best;
    if (best) {
      s.y = best.top;
      if (s.stood > TOUGH || s.buzz) { smash(best); s.on = undefined; }
    }
  } else if (s.held > 0) {
    s.held -= dt;
  } else {
    s.vy = Math.min(FALL, s.vy + G * dt);
    const y = s.y + s.vy * dt;
    let slowed = false;
    if (s.vy > 0) {
      for (let i = from(words, s.y - 0.01); i < words.length && words[i].top <= y; i++) {
        const w = words[i];
        if (!under(w)) continue;
        if (s.buzz || w.kind === 'word') { smash(w); slowed ||= !s.buzz; continue; }
        s.y = w.top;
        if (w.kind === 'link') { s.broken.add(w); s.vy = -BOUNCE; emit({ type: 'bounce', word: w }); }
        else { s.on = w; s.stood = s.vy = 0; emit({ type: 'land', word: w }); }
        break;
      }
    }
    if (!s.on) s.y += s.vy * dt;
    if (slowed) { s.vy = 0; s.held = Math.abs(s.vx) > 80 ? HOLD : HANG; }
  }

  level.beers.forEach((b, i) => {
    if (!s.beers.has(i) && Math.abs(b.x - s.x) < 24 && Math.abs(b.y - (s.y - BODY.tall / 2)) < 28) {
      s.beers.add(i);
      s.buzz = BUZZ;
      emit({ type: 'beer', i });
    }
  });

  if (s.y >= level.goal) { s.y = level.goal; s.vy = 0; s.over = 'win'; emit({ type: 'win' }); }
  else if (s.gc > s.y - BODY.tall / 2) { s.over = 'collected'; emit({ type: 'collected' }); }
}
