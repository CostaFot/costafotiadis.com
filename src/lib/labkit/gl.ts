// What the WebGL2 experiments share: a program that names its line when it
// does not compile, textures to draw into, and a loop that stops off screen.

export type Uniforms = Record<string, WebGLUniformLocation | null>;
export type Program = { p: WebGLProgram; u: Uniforms };

const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp usampler2D;\n';

export const FULL = `
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 uv;
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); uv = P[gl_VertexID] * 0.5 + 0.5; }`;

export function program(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
  const p = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([type, src]) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, HEAD + src);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error([gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join('\n'));
  }
  shaders.forEach((s) => gl.deleteShader(s));
  const u: Uniforms = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i)!.name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

export type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };

/** A texture with a framebuffer on it. `fmt` is [internal, format, type]. */
export function target(gl: WebGL2RenderingContext, w: number, h: number, fmt: [number, number, number], filter: number, wrap: number, data: ArrayBufferView | null = null): Target {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, fmt[0], w, h, 0, fmt[1], fmt[2], data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fbo, w, h };
}

export const free = (gl: WebGL2RenderingContext, ...ts: (Target | undefined)[]) => ts.forEach((t) => {
  if (!t) return;
  gl.deleteTexture(t.tex);
  gl.deleteFramebuffer(t.fbo);
});

export function bind(gl: WebGL2RenderingContext, unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(loc, unit);
}

/** Calls `frame(now, dt)` while `el` is on screen; dt in seconds, never over 0.1. */
export function loop(el: Element, frame: (now: number, dt: number) => void) {
  let seen = true;
  let last = performance.now();
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; }).observe(el);
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (seen) frame(now, dt);
  };
  requestAnimationFrame(tick);
}

/** The fullscreen button; it goes away where the browser cannot (an iPhone). */
export function fullscreen(button: HTMLButtonElement, stage: HTMLElement) {
  if (!document.fullscreenEnabled || !stage.requestFullscreen) { button.hidden = true; return; }
  button.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen()));
  document.addEventListener('fullscreenchange', () => { button.textContent = document.fullscreenElement ? 'exit full screen' : 'full screen'; });
}

export const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
