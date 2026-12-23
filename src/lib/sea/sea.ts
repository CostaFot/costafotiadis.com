// Runs the sea: the wind, the waves it raises, the duck riding them and the
// camera going round him. The words are in the page, the physics in shaders.ts.
import { FULL, bind, loop, program, target, type Program, type Target } from '../labkit/gl';
import { DUCK_FS, EVOLVE, FFT, PROBE, SEA_FS, SEA_VS, SKY_TONED, SORT } from './shaders';
import { FORCES, dice, spectrum } from './spectrum';

type V3 = [number, number, number];
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const PATCHES: V3 = [500, 73, 11];
const WIND = 0.55; // radians, where it blows
const DRIFT: V3 = [Math.cos(WIND), 0, Math.sin(WIND)];

export type Told = { force: number; name: string; wind: number; waves: number; size: string; fps: number };

export function sea(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, tell: (t: Told) => void) {
  const full = !!gl.getExtension('EXT_color_buffer_float');
  if (!full && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets');
  const small = Math.min(screen.width, screen.height) < 700;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = small ? 128 : 256;
  const F32: [number, number, number] = full ? [gl.RGBA32F, gl.RGBA, gl.FLOAT] : [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT];
  const F16: [number, number, number] = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT];

  const pEvolve = program(gl, FULL, EVOLVE), pFft = program(gl, FULL, FFT), pSort = program(gl, FULL, SORT), pProbe = program(gl, FULL, PROBE);
  const pSky = program(gl, FULL, SKY_TONED), pDuck = program(gl, FULL, DUCK_FS), pSea = program(gl, SEA_VS, SEA_FS);

  // ---- textures ----------------------------------------------------------------------
  type Pair = { a: Target; b: Target; fbo: WebGLFramebuffer };
  const pair = (fmt: typeof F32, filter: number): Pair => {
    const a = target(gl, N, N, fmt, filter, gl.REPEAT), b = target(gl, N, N, fmt, filter, gl.REPEAT);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.tex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b.tex, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    return { a, b, fbo };
  };
  const work = [pair(F32, gl.NEAREST), pair(F32, gl.NEAREST)];
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const smooth = (t: Target) => {
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  const seas = PATCHES.map((size, i) => {
    const out = [pair(F16, gl.LINEAR), pair(F16, gl.LINEAR)];
    for (const p of out) { smooth(p.a); smooth(p.b); }
    return { size, bell: dice(N, 11 + i * 97), h0: target(gl, N, N, [gl.RGBA32F, gl.RGBA, gl.FLOAT], gl.NEAREST, gl.REPEAT), out, now: 0 };
  });
  const env = target(gl, 512, 256, F16, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, env.tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);

  // ---- the surface's mesh ---------------------------------------------------------------
  const [across, rings] = small ? [200, 170] : [384, 300];
  const plain = gl.createVertexArray();
  const net = gl.createVertexArray();
  gl.bindVertexArray(net);
  {
    const v = new Float32Array((across + 1) * (rings + 1) * 2), ix = new Uint32Array(across * rings * 6);
    let i = 0, j = 0;
    for (let y = 0; y <= rings; y++) for (let x = 0; x <= across; x++) { v[i++] = x / across; v[i++] = y / rings; }
    for (let y = 0; y < rings; y++) for (let x = 0; x < across; x++) { const a = y * (across + 1) + x, b = a + across + 1; ix.set([a, b, a + 1, a + 1, b, b + 1], j); j += 6; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(plain);

  // ---- weather --------------------------------------------------------------------------
  let force = 4, blowing = -1, waves = 0; // what is asked for, and what the sea has got to
  let clock = 40;
  let hour = 0.3; // 0 is midday, 1 the middle of the night
  let day = hour;
  let flash = 0;
  const wind = (f: number) => { const i = Math.min(11, Math.floor(f)); return mix(FORCES[i][0], FORCES[i + 1][0], f - i); };
  function raise(f: number) {
    blowing = f;
    let sum = 0;
    const edges = [0, 0.42, 3, 1e9];
    seas.forEach((s, i) => {
      const { data, variance } = spectrum(N, s.size, edges[i], edges[i + 1], wind(f), WIND, s.bell);
      sum += variance;
      gl.bindTexture(gl.TEXTURE_2D, s.h0.tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.FLOAT, data);
    });
    waves = 4 * Math.sqrt(sum);
  }

  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const on = (p: Program, fbo: WebGLFramebuffer | null, w: number, h: number) => { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); };
  const choppy = () => 1.05 + 0.45 * step(4, 9, blowing);

  function roll(dt: number) {
    for (const s of seas) {
      on(pEvolve, work[0].fbo, N, N);
      bind(gl, 0, s.h0.tex, pEvolve.u.h0);
      gl.uniform1f(pEvolve.u.t, clock); gl.uniform1f(pEvolve.u.patchSize, s.size); gl.uniform1i(pEvolve.u.n, N);
      tri();
      let k = 0;
      gl.useProgram(pFft.p);
      gl.uniform1i(pFft.u.n, N);
      for (const dir of [1, 0]) {
        gl.uniform1i(pFft.u.across, dir);
        for (let span = 2; span <= N; span *= 2) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, work[1 - k].fbo);
          bind(gl, 0, work[k].a.tex, pFft.u.a); bind(gl, 1, work[k].b.tex, pFft.u.b);
          gl.uniform1i(pFft.u.span, span);
          tri();
          k = 1 - k;
        }
      }
      const was = s.out[s.now], next = s.out[1 - s.now];
      on(pSort, next.fbo, N, N);
      bind(gl, 0, work[k].a.tex, pSort.u.a); bind(gl, 1, work[k].b.tex, pSort.u.b); bind(gl, 2, was.b.tex, pSort.u.last);
      gl.uniform1f(pSort.u.choppy, choppy()); gl.uniform1f(pSort.u.dt, dt);
      gl.uniform1f(pSort.u.foamy, mix(0.45, 0.90, step(2.5, 10, blowing)));
      tri();
      s.now = 1 - s.now;
      for (const t of [next.a, next.b]) { gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D); }
    }
  }
  const surface = (p: Program, first: number) => {
    seas.forEach((s, i) => bind(gl, first + i, s.out[s.now].a.tex, p.u[`move${i}`]));
    gl.uniform3f(p.u.patches, ...PATCHES);
  };

  // ---- the duck ----------------------------------------------------------------------------
  const duck = { at: [0, 0.2, 0] as V3, v: 0, up: [0, 1, 0] as V3, heading: 2.6, spin: 0 };
  // Heights come back from the GPU a frame or two late, so nothing ever waits for them.
  const probe = target(gl, 4, 1, F32, gl.NEAREST, gl.CLAMP_TO_EDGE);
  const kind = full ? gl.FLOAT : gl.HALF_FLOAT;
  const mail = Array.from({ length: 3 }, () => { const b = gl.createBuffer()!; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, 64, gl.STREAM_READ); return { b, sync: null as WebGLSync | null }; });
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  let heights = [0, 0, 0, 0];
  const REACH = 1.7;
  const half = (h: number) => { const e = (h >> 10) & 31, f = h & 1023; return (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : f * 2 ** -24); };
  function feel() {
    for (const m of mail) {
      if (!m.sync || gl.clientWaitSync(m.sync, 0, 0) === gl.TIMEOUT_EXPIRED) continue;
      gl.deleteSync(m.sync); m.sync = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, m.b);
      if (full) { const d = new Float32Array(16); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); heights = [d[1], d[5], d[9], d[13]]; }
      else { const d = new Uint16Array(16); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); heights = [half(d[1]), half(d[5]), half(d[9]), half(d[13])]; }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    }
    const free = mail.find((m) => !m.sync);
    if (!free) return;
    on(pProbe, probe.fbo, 4, 1);
    surface(pProbe, 0);
    const [x, , z] = duck.at;
    gl.uniform2fv(pProbe.u.spots, [x, z + REACH, x - REACH * 0.87, z - REACH / 2, x + REACH * 0.87, z - REACH / 2, eye[0], eye[2]]);
    tri();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, free.b);
    gl.readPixels(0, 0, 4, 1, gl.RGBA, kind, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    free.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
  function ride(dt: number) {
    const [a, b, c] = heights, level = (a + b + c) / 3 + 0.12;
    const pa: V3 = [0, a, REACH], pb: V3 = [-REACH * 0.87, b, -REACH / 2], pc: V3 = [REACH * 0.87, c, -REACH / 2];
    let n = unit(cross(add(pa, pb, -1), add(pc, pb, -1)));
    if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
    for (let left = dt; left > 1e-4; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), deep = level - duck.at[1];
      const wet = Math.min(1, Math.max(0, deep / 0.9 + 0.5));
      duck.v += (-9.81 + wet * 2 * 9.81 - wet * 5.5 * duck.v) * h;
      duck.at[1] += duck.v * h;
      if (deep > 0.9) duck.at[1] = level - 0.9; // he does not go under
      const g = 1 - Math.exp(-h * (deep > -0.2 ? 5 : 0.4));
      duck.up = unit(add(duck.up, add(n, duck.up, -1), g));
      duck.heading += duck.spin * h;
      duck.spin += ((Math.sin(clock * 0.21) * 0.12 + (n[0] - n[2]) * 0.5) - duck.spin * 0.8) * h;
    }
    const push = 0.05 * wind(blowing) * dt;
    duck.at = add(duck.at, DRIFT, push);
    eye = add(eye, DRIFT, push);
  }

  // ---- the camera -----------------------------------------------------------------------------
  const HOME = { az: 2.2, el: 0.16, r: 9.5 };
  let { az, el, r } = HOME, want = r;
  let eye: V3 = [6, 2.5, 6];
  let calm = 0.4; // the height he is watched at: his own, with the bumps out
  let touched = -1e9;
  let quake = 0;
  const lens = [1, 1];
  let look: number[] = [];

  // ---- light -------------------------------------------------------------------------------------
  let sun: V3 = [0, 1, 0], colour: V3 = [1, 1, 1], night = 0;
  function light() {
    night = step(0.80, 0.90, day);
    // the sun sets behind him as he is first seen; the moon comes up a little to the side
    const down = day / 0.84, high = night > 0.5 ? 0.22 + (day - 0.85) * 2 : mix(0.92, 0.012, Math.pow(Math.min(1, down), 0.62));
    const a = night > 0.5 ? HOME.az + Math.PI + 0.35 : HOME.az + Math.PI - 0.32;
    sun = unit([Math.cos(a) * Math.sqrt(1 - high * high), high, Math.sin(a) * Math.sqrt(1 - high * high)]);
    const warm = step(0.45, 0.02, high), edge = 1 - step(0.74, 0.82, day) * (1 - step(0.86, 0.94, day));
    colour = night > 0.5 ? [0.20 * edge, 0.25 * edge, 0.36 * edge] : [mix(2.6, 2.5, warm) * edge, mix(2.45, 1.05, warm) * edge, mix(2.2, 0.32, warm) * edge];
  }
  const storm = () => step(6.2, 10.5, blowing);
  function lit(p: Program) {
    gl.uniform3f(p.u.sun, ...sun); gl.uniform3f(p.u.sunColour, ...colour);
    gl.uniform1f(p.u.storm, storm()); gl.uniform1f(p.u.clock, clock); gl.uniform1f(p.u.flash, flash); gl.uniform1f(p.u.night, night);
  }
  function framed(p: Program) {
    gl.uniform3f(p.u.eye, ...eye); gl.uniformMatrix3fv(p.u.look, false, look);
    gl.uniform2f(p.u.lens, lens[0], lens[1]); gl.uniform2f(p.u.nearFar, 0.15, 9000);
  }
  function duckly(p: Program) {
    const up = duck.up, f0: V3 = [Math.cos(duck.heading), 0, Math.sin(duck.heading)];
    const side = unit(cross(up, f0)), f = cross(side, up);
    gl.uniform3f(p.u.duckAt, ...duck.at);
    // rows are his axes, so columns are the world's in his
    gl.uniformMatrix3fv(p.u.duckTo, false, [side[0], up[0], f[0], side[1], up[1], f[1], side[2], up[2], f[2]]);
  }

  // ---- a frame ----------------------------------------------------------------------------------------
  let scale = 1, cssW = 0, cssH = 0, ema = 16, frames = 0;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  function resize() {
    const w = Math.max(1, Math.round(cssW * dpr * scale)), h = Math.max(1, Math.round(cssH * dpr * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  new ResizeObserver(() => { cssW = canvas.clientWidth; cssH = canvas.clientHeight; resize(); if (still) draw(); }).observe(canvas);

  function draw() {
    const [w, h] = [canvas.width, canvas.height];
    const tall = 0.42 * Math.max(1, Math.min(1.7, 1.15 / (w / h)));
    lens[0] = (tall * w) / h; lens[1] = tall;
    const aim: V3 = [duck.at[0], calm + 0.75, duck.at[2]];
    eye = add(aim, [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], r * (1 + 0.7 * storm()));
    eye[1] = Math.max(eye[1], heights[3] + 0.7);
    const fwd = unit(add(aim, eye, -1)), right = unit(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
    look = [...right, ...up, ...fwd];

    gl.bindVertexArray(plain);
    gl.disable(gl.DEPTH_TEST);
    on(pSky, env.fbo, env.w, env.h);
    lit(pSky); gl.uniform1i(pSky.u.env, 1);
    tri();
    gl.bindTexture(gl.TEXTURE_2D, env.tex); gl.generateMipmap(gl.TEXTURE_2D);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(pSky.u.env, 0); gl.uniformMatrix3fv(pSky.u.look, false, look); gl.uniform2f(pSky.u.lens, lens[0], lens[1]);
    tri();

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(pDuck.p);
    framed(pDuck); lit(pDuck); duckly(pDuck);
    bind(gl, 0, env.tex, pDuck.u.envMap);
    tri();

    gl.useProgram(pSea.p);
    gl.bindVertexArray(net);
    framed(pSea); lit(pSea); duckly(pSea); surface(pSea, 0);
    seas.forEach((s, i) => bind(gl, 3 + i, s.out[s.now].b.tex, pSea.u[`slope${i}`]));
    bind(gl, 6, env.tex, pSea.u.envMap);
    // only the slice in view, a little wider for the waves that lean into it; all of it when looking down
    const half_ = Math.atan(lens[0]) + 0.25 + Math.abs(el);
    gl.uniform1f(pSea.u.turn, Math.atan2(fwd[2], fwd[0])); gl.uniform1f(pSea.u.wide, el > 0.7 ? Math.PI * 2 : half_ * 2);
    gl.uniform1f(pSea.u.texels, N); gl.uniform1f(pSea.u.height, waves / 2);
    gl.drawElements(gl.TRIANGLES, across * rings * 6, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(plain);
  }

  function advance(dt: number) {
    if (Math.abs(force - blowing) > 0.02) { if (frames % 3 === 0 || blowing < 0) raise(blowing < 0 ? force : blowing + (force - blowing) * Math.min(1, dt * 4)); } else if (blowing !== force) raise(force);
    day += (hour - day) * Math.min(1, dt * 3);
    clock += dt;
    light();
    if (blowing > 9.5 && Math.random() < dt * 0.09) { quake = 1; }
    if (quake > 0) { flash = quake > 0.8 || (quake < 0.62 && quake > 0.5) ? 1 : flash * 0.86; quake -= dt * 1.6; } else flash *= 0.86;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.bindVertexArray(plain);
    roll(dt); feel(); ride(dt);
    calm += (duck.at[1] - 0.3 - calm) * Math.min(1, dt * mix(1.2, 6, step(4, 9, blowing)));
    r += (want - r) * Math.min(1, dt * 6);
  }

  loop(canvas, (now, dt) => {
    if (!cssW) return;
    if (still && frames > 90 && Math.abs(force - blowing) < 0.02 && Math.abs(hour - day) < 0.004 && now - touched > 400) return;
    if (!still && now - touched > 3000) az += dt * 0.035;
    advance(still ? (frames < 60 || Math.abs(force - blowing) >= 0.02 ? 1 / 60 : 0) : dt);
    draw();
    ema += (dt * 1000 - ema) * 0.08;
    if (++frames % 50 === 0) {
      if (ema > 27 && scale > 0.35) scale = Math.max(0.35, scale * 0.82); else if (ema < 14 && scale < 1) scale = Math.min(1, scale * 1.15);
      resize();
    }
    if (frames % 15 === 0) { const f = Math.round(force); tell({ force: f, name: FORCES[f][1], wind: wind(blowing), waves, size: `${canvas.width}×${canvas.height}`, fps: Math.round(1000 / ema) }); }
  });

  // is the pointer on him? A ball round him is near enough.
  const over = (x: number, y: number) => {
    if (!look.length) return false;
    const a = (x * 2 - 1) * lens[0], b = (1 - y * 2) * lens[1];
    const d = unit([look[0] * a + look[3] * b + look[6], look[1] * a + look[4] * b + look[7], look[2] * a + look[5] * b + look[8]]);
    const m = add(add(duck.at, duck.up, 1.1), eye, -1), t = dot(m, d);
    return t > 0 && dot(m, m) - t * t < 3.2;
  };
  return {
    over,
    orbit(dx: number, dy: number) { az -= dx; el = Math.min(1.35, Math.max(-0.06, el + dy)); touched = performance.now(); },
    zoom(f: number) { want = Math.min(60, Math.max(5, want * f)); touched = performance.now(); },
    home() { ({ az, el } = HOME); want = HOME.r; touched = performance.now(); },
    blow(f: number) { force = f; },
    time(h: number) { hour = h; },
    poke() { if (still) return; duck.v = Math.max(duck.v, 0) + 6.2; duck.spin += (Math.random() < 0.5 ? -1 : 1) * 5; },
    get loud() { return blowing; },
    // for looking at it on localhost: jump to a sea, let it run, draw once
    async set(f: number, h: number, seconds = 3) { force = f; hour = day = h; raise(f); for (let i = 0; i < seconds * 60; i++) { advance(1 / 60); if (i % 2) await new Promise((r) => setTimeout(r)); } draw(); gl.finish(); },
  };
}
