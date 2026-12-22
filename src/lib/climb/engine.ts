// The rules, with no DOM in them: one fixed step at a time, so a run plays the
// same at any frame rate and scripts/climb-check.mjs can play one without
// drawing it.
import type { Level, Platform } from './level';

export const STEP = 1 / 120;
export const BODY = { half: 5, tall: 26 };
const G = 2100, RUN = 270, ACCEL = 2600, JUMP = 680, AGAIN = 560, SPRING = 1010, CLIMB = 250, FALL = 900;
/** A lone brace is 8 px wide; feet get at least this much to land on. */
const FOOTHOLD = 26;
const COYOTE = 0.09, BUFFER = 0.12, STAIR = 11;

export interface Input { left: boolean; right: boolean; up: boolean; down: boolean }
export type Event =
  | { type: 'jump' | 'again' | 'spring' | 'land'; on?: Platform }
  | { type: 'beer'; i: number }
  | { type: 'win' | 'collected' };

export interface Run {
  x: number; y: number; vx: number; vy: number; facing: 1 | -1;
  on?: Platform; climbing: boolean;
  /** Seconds since the first key; the clock and the collector wait for it. */
  t: number; started: boolean;
  /** The collector's line: everything below it is gone. */
  gc: number;
  beers: Set<number>; over?: 'win' | 'collected';
  coyote: number; buffer: number; held: boolean;
  /** One more jump in the air, back after every landing. */
  spare: boolean; skip?: Platform;
}

export function newRun(level: Level): Run {
  return {
    x: level.start.x, y: level.start.y, vx: 0, vy: -420, facing: 1, climbing: false,
    t: 0, started: false, gc: level.start.y + 300, beers: new Set(), coyote: 0, buffer: 0, held: false, spare: true,
  };
}

/** Index of the first platform at or below `y` in the sorted list. */
export function from(ps: Platform[], y: number) {
  let lo = 0, hi = ps.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (ps[mid].top < y) lo = mid + 1; else hi = mid; }
  return lo;
}

export function step(level: Level, s: Run, input: Input, view: number, emit: (e: Event) => void) {
  if (s.over) return;
  const ps = level.platforms, dt = STEP;
  const pressed = input.up && !s.held;
  s.held = input.up;
  if (!s.started && (input.left || input.right || pressed)) s.started = true;
  if (s.started) {
    s.t += dt;
    // It speeds up for a minute, and never falls more than a screen behind.
    s.gc -= (50 + 48 * Math.min(1, s.t / 70)) * dt;
    s.gc = Math.min(s.gc, Math.max(s.y + view * 0.8, s.gc - 1200 * dt));
  }

  // sideways
  const want = (Number(input.right) - Number(input.left)) * RUN;
  if (want) s.facing = want > 0 ? 1 : -1;
  const dv = ACCEL * (s.on || s.climbing ? 1 : 0.75) * dt;
  s.vx += Math.max(-dv, Math.min(dv, want - s.vx));
  s.x = Math.max(level.left + BODY.half, Math.min(level.right - BODY.half, s.x + s.vx * dt));

  s.buffer = pressed ? BUFFER : Math.max(0, s.buffer - dt);
  s.coyote = s.on ? COYOTE : Math.max(0, s.coyote - dt);
  const under = (p: Platform) => p.top < s.gc && Math.abs(p.x + p.w / 2 - s.x) < Math.max(p.w, FOOTHOLD) / 2 + BODY.half;

  // A picture is a wall: hold jump to go up it, let go to hang on.
  const wall = level.walls.find((w) => s.x > w.x && s.x < w.x + w.w && s.y > w.y + 2 && s.y - BODY.tall / 2 < w.y + w.h);
  if (wall && !s.on && (input.up || s.climbing) && s.vy > -CLIMB * 1.6) {
    s.climbing = s.spare = true;
    s.vy = input.up ? -CLIMB : input.down ? CLIMB : 0;
    s.y += s.vy * dt;
    if (s.y <= wall.y + 2) { s.y = wall.y - 1; s.vy = -120; s.climbing = false; }
  } else {
    s.climbing = false;
    if (s.buffer && s.coyote) {
      s.vy = -JUMP; s.on = undefined; s.buffer = s.coyote = 0;
      emit({ type: 'jump' });
    } else if (pressed && s.spare && !s.on && s.started && s.vy > -JUMP * 0.75) {
      s.vy = -AGAIN; s.buffer = 0; s.spare = false;
      emit({ type: 'again' });
    }
    if (s.on && input.down && s.y < level.start.y - 1) { s.skip = s.on; s.on = undefined; s.coyote = 0; }

    if (s.on) {
      // Words on a line are not one height: walk over them like stairs.
      let best: Platform | undefined;
      for (let i = from(ps, s.y - STAIR); i < ps.length && ps[i].top <= s.y + STAIR; i++) {
        const p = ps[i];
        if (under(p) && (!best || Math.abs(p.top - s.y) < Math.abs(best.top - s.y))) best = p;
      }
      const floor = s.y >= level.start.y - 1;
      if (best) {
        if (best !== s.on) land(best);
        else s.y = best.top;
      } else if (!floor) s.on = undefined;
    } else {
      // Letting go of the key early makes a shorter hop.
      const g = s.vy < 0 && s.vy > -JUMP && !input.up ? G * 1.9 : G;
      s.vy = Math.min(FALL, s.vy + g * dt);
      const y = s.y + s.vy * dt;
      if (s.vy >= 0) {
        for (let i = from(ps, s.y - 0.01); i < ps.length && ps[i].top <= y; i++) {
          if (ps[i] !== s.skip && under(ps[i])) { land(ps[i]); break; }
        }
        // Nothing holds the button up, so the start has a floor of its own.
        if (!s.on && s.vy >= 0 && s.y <= level.start.y && y >= level.start.y && level.start.y < s.gc) {
          land({ x: level.left, w: level.right - level.left, top: level.start.y, kind: 'edge' });
        }
      }
      if (!s.on) s.y = s.y + s.vy * dt;
      if (s.skip && s.y > s.skip.top + 4) s.skip = undefined;
    }
  }

  level.beers.forEach((b, i) => {
    if (!s.beers.has(i) && Math.abs(b.x - s.x) < 20 && Math.abs(b.y - (s.y - BODY.tall / 2)) < 26) {
      s.beers.add(i);
      emit({ type: 'beer', i });
    }
  });

  if (s.on?.kind === 'title') { s.over = 'win'; emit({ type: 'win' }); }
  else if (s.y - 6 > s.gc) { s.over = 'collected'; emit({ type: 'collected' }); }

  function land(p: Platform) {
    const fell = !s.on;
    s.y = p.top;
    s.spare = true;
    if (p.kind === 'link' && fell) {
      s.vy = -SPRING; s.on = undefined; s.coyote = 0;
      emit({ type: 'spring', on: p });
      return;
    }
    s.on = p;
    s.vy = 0;
    if (fell) emit({ type: 'land', on: p });
  }
}
