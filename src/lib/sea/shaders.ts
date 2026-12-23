// The sea, its sky and the duck. The surface is Tessendorf's: a spectrum of
// waves turned into heights, sideways shifts and slopes by an inverse FFT,
// three patches of it at three sizes so nothing repeats where you can see it.

// ---- waves ---------------------------------------------------------------------
const CX = `
vec2 mul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 im(vec2 a) { return vec2(-a.y, a.x); }`;

// Eight real fields in four complex numbers: a + ib with a and b both real after the FFT.
export const EVOLVE = `
uniform sampler2D h0; uniform float t, patchSize; uniform int n;
layout(location = 0) out vec4 A; layout(location = 1) out vec4 B;
${CX}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 k = vec2(c - ivec2(greaterThanEqual(c, ivec2(n / 2))) * n) * 6.2831853 / patchSize;
  float l = length(k);
  if (l < 1e-6) { A = B = vec4(0.0); return; }
  float w = sqrt(9.81 * l + 7.4e-5 * l * l * l); // capillaries at the small end
  vec2 e = vec2(cos(w * t), -sin(w * t));
  vec4 s = texelFetch(h0, c, 0);
  vec2 h = mul(s.xy, e) + mul(s.zw, vec2(e.x, -e.y));
  vec2 ih = im(h);
  vec2 dx = ih * k.x / l, dz = ih * k.y / l, sx = ih * k.x, sz = ih * k.y;
  vec2 xx = -h * k.x * k.x / l, zz = -h * k.y * k.y / l, xz = -h * k.x * k.y / l;
  A = vec4(h + im(dx), dz + im(sx));
  B = vec4(sz + im(xx), zz + im(xz));
}`;

// Stockham, one radix-2 pass; \`across\` says which way.
export const FFT = `
uniform sampler2D a, b; uniform int n, span; uniform bool across;
layout(location = 0) out vec4 A; layout(location = 1) out vec4 B;
${CX}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  int i = across ? c.x : c.y, half_ = span / 2;
  int even = (i / span) * half_ + i % half_;
  ivec2 p = across ? ivec2(even, c.y) : ivec2(c.x, even), q = p + (across ? ivec2(n / 2, 0) : ivec2(0, n / 2));
  float r = 6.2831853 * float(i % span) / float(span);
  vec2 w = vec2(cos(r), sin(r));
  vec4 a0 = texelFetch(a, p, 0), a1 = texelFetch(a, q, 0), b0 = texelFetch(b, p, 0), b1 = texelFetch(b, q, 0);
  A = a0 + vec4(mul(w, a1.xy), mul(w, a1.zw));
  B = b0 + vec4(mul(w, b1.xy), mul(w, b1.zw));
}`;

// Sorted for the surface: how far a point moves, and the slopes with the foam it has left.
// Foam is made where the surface folds over itself, and wears off.
export const SORT = `
uniform sampler2D a, b, last; uniform float choppy, dt, foamy;
layout(location = 0) out vec4 move; layout(location = 1) out vec4 slope;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 A = texelFetch(a, c, 0), B = texelFetch(b, c, 0);
  float xx = choppy * B.y, zz = choppy * B.z, xz = choppy * B.w;
  float fold = (1.0 + xx) * (1.0 + zz) - xz * xz;
  float was = texelFetch(last, c, 0).w;
  move = vec4(choppy * A.y, A.x, choppy * A.z, fold);
  slope = vec4(A.w, B.x, xx + zz, max(was * exp(-dt * 0.30), clamp((foamy - fold) * 3.5, 0.0, 1.0)));
}`;

const SEA = `
uniform sampler2D move0, move1, move2; uniform vec3 patches;
vec3 shift(vec2 p, vec3 lod) {
  return textureLod(move0, p / patches.x, lod.x).xyz + textureLod(move1, p / patches.y, lod.y).xyz + textureLod(move2, p / patches.z, lod.z).xyz;
}`;

// Where is the water over a given spot? The surface moves sideways too, so it takes a few guesses.
export const PROBE = `
uniform vec2 spots[4]; out vec4 o;
${SEA}
void main() {
  vec2 p = spots[int(gl_FragCoord.x)], q = p;
  for (int i = 0; i < 4; i++) q = p - shift(q, vec3(0.0)).xz;
  o = vec4(shift(q, vec3(0.0)), 1.0);
}`;

// ---- sky -------------------------------------------------------------------------
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }`;

export const LIGHT = `
uniform vec3 sun; uniform vec3 sunColour; uniform float storm, clock, flash, night;
vec3 air(vec3 d) {
  float y = max(d.y, 0.0), up = 1.0 - pow(1.0 - y, 5.0);
  float s = max(dot(d, sun), 0.0), around = 0.5 + 0.5 * dot(d, sun), low = 1.0 - smoothstep(0.08, 0.55, sun.y);
  vec3 top = mix(vec3(0.10, 0.26, 0.62), vec3(0.07, 0.10, 0.30), low);
  vec3 rim = mix(vec3(0.62, 0.76, 0.90), vec3(1.05, 0.40, 0.12), low * (0.30 + 0.70 * pow(around, 3.0)));
  rim = mix(rim, vec3(0.34, 0.25, 0.42), low * (1.0 - around * around) * 0.8);
  vec3 c = mix(rim, top, up);
  c += sunColour * (pow(s, 8.0) * 0.10 + pow(s, 90.0) * 0.30) * (1.0 - storm * 0.75);
  c = mix(c, vec3(0.012, 0.018, 0.040) + vec3(0.020, 0.028, 0.045) * (1.0 - up), night);
  c += night * vec3(0.35, 0.42, 0.55) * pow(s, 60.0) * 0.25;
  vec3 grey = mix(vec3(0.36, 0.40, 0.42), vec3(0.075, 0.095, 0.12), up) * mix(1.0, 0.62, low) * mix(1.0, 0.10, night);
  return mix(c, grey, storm * 0.92) + flash * vec3(0.55, 0.6, 0.8) * (0.4 + 0.6 * (1.0 - up));
}`;
export const SKY = `
in vec2 uv; uniform bool env; uniform mat3 look; uniform vec2 lens; out vec4 o;
${NOISE}
${LIGHT}
void main() {
  vec3 d;
  if (env) { float a = (uv.x - 0.5) * 6.2831853, y = uv.y * uv.y; d = vec3(cos(a) * sqrt(1.0 - y * y), y, sin(a) * sqrt(1.0 - y * y)); }
  else d = normalize(look * vec3((uv * 2.0 - 1.0) * lens, 1.0));
  vec3 c = air(d);
  float s = max(dot(d, sun), 0.0);
  if (d.y > 0.0) {
    if (!env && night > 0.0) {
      vec2 g = vec2(atan(d.z, d.x) * 90.0, d.y * 130.0), f = fract(g) - 0.5; float r = hash(floor(g));
      c += night * (1.0 - storm) * step(0.965, r) * smoothstep(0.16, 0.0, length(f)) * smoothstep(0.0, 0.25, d.y) * (0.4 + 0.6 * fract(r * 91.7));
    }
    vec2 p = d.xz / (d.y + 0.09);
    float cover = mix(0.56, 0.30, storm), wind = clock * (0.006 + 0.03 * storm);
    float w = fbm(p * 0.9 + vec2(wind, wind * 0.3)), thick = fbm(p * 0.9 + sun.xz * 0.16 + vec2(wind, wind * 0.3) );
    float k = smoothstep(cover, cover + 0.28, w) * smoothstep(0.0, 0.10, d.y);
    float lit = clamp(0.62 + (w - thick) * 2.6, 0.0, 1.3);
    vec3 cloud = mix(air(vec3(d.x, 0.02, d.z)) * 0.62, sunColour * mix(0.95, 0.45, storm) + 0.05, lit * mix(0.62, 0.10, storm));
    cloud = mix(cloud, vec3(0.03, 0.036, 0.05) + night * 0.05 * lit * sunColour, night) + flash * 0.7 * w;
    c = mix(c, cloud, k * 0.92);
    float disc = night > 0.5 ? smoothstep(0.99975, 0.99982, s) * 5.0 : smoothstep(0.99978, 0.99988, s) * 14.0;
    if (!env) c += sunColour * disc * (1.0 - k) * (1.0 - storm);
  }
  o = vec4(c, 1.0);
}`;

// ---- the duck, off the desk on /projects/, as a distance field ----------------------
// His space: y up, z where he is looking, one unit about a metre.
const DUCK = `
uniform vec3 duckAt; uniform mat3 duckTo; // world to duck
const float BIG = 1.55;
float ell(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / b; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
vec2 pick(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
vec2 duck(vec3 p) {
  p /= BIG;
  float ax = abs(p.x);
  // body, with the tail turned up
  float tail = max(0.0, -p.z - 0.30);
  vec3 q = vec3(p.x * (1.0 + tail * 0.75), p.y - tail * tail * 0.62, p.z);
  float d = ell(q, vec3(0.93, 0.74, 1.14)) * 0.82;
  d = max(d, -0.55 - p.y);
  d = smin(d, ell(vec3(ax - 0.82, p.y - 0.12, p.z + 0.2 + p.y * 0.2), vec3(0.17, 0.32, 0.58)), 0.10);
  vec3 h = p - vec3(0.0, 1.02, 0.46);
  d = smin(d, length(h) - 0.63, 0.22);
  vec2 r = vec2(d, 1.0);
  // the bill turns up at the tip
  vec3 b = h - vec3(0.0, -0.08, 0.60);
  float up = 0.30 * b.z * b.z * sign(b.z);
  float bill = min(ell(b - vec3(0.0, up, 0.0), vec3(0.31 + 0.05 * b.z, 0.10, 0.46)), ell(b + vec3(0.0, 0.10, 0.04), vec3(0.23, 0.08, 0.33)));
  r = pick(r, vec2(bill * 0.8, 2.0));
  r = pick(r, vec2(length(vec3(ax, h.yz) - vec3(0.31, 0.20, 0.49)) - 0.105, 3.0));
  // headphones
  vec3 c = vec3(ax - 0.68, h.y, h.z);
  float cup = length(vec2(max(length(c.yz) - 0.23, 0.0), max(abs(c.x) - 0.06, 0.0))) - 0.05;
  float band = length(vec2(length(h.xy) - 0.70, h.z)) - 0.062;
  r = pick(r, vec2(min(cup, max(band, -h.y)), 4.0));
  r = pick(r, vec2(length(vec2(length(c.yz) - 0.19, c.x - 0.115)) - 0.028, 5.0));
  return r * vec2(BIG, 1.0);
}
// distance along the ray and what it hit; x < 0 is a miss
vec2 trace(vec3 o, vec3 d, float far, int steps) {
  vec3 p = duckTo * (o - duckAt), v = duckTo * d, m = p - vec3(0.0, 0.75, 0.0);
  float b = dot(m, v), c = dot(m, m) - 6.2, k = b * b - c;
  if (k < 0.0) return vec2(-1.0);
  float t = max(-b - sqrt(k), 0.0), end = min(-b + sqrt(k), far);
  for (int i = 0; i < steps && t < end; i++) {
    vec2 r = duck(p + v * t);
    if (r.x < 0.0015 * (1.0 + t * 0.1)) return vec2(t, r.y);
    t += r.x * 0.9;
  }
  return vec2(-1.0);
}
vec3 paint(vec3 o, vec3 d, vec2 hit, sampler2D envMap) {
  vec3 p = duckTo * (o + d * hit.x - duckAt);
  vec2 e = vec2(0.004, -0.004);
  vec3 n = normalize(e.xyy * duck(p + e.xyy).x + e.yyx * duck(p + e.yyx).x + e.yxy * duck(p + e.yxy).x + e.xxx * duck(p + e.xxx).x);
  vec3 N = n * duckTo; // back to the world
  vec3 base = hit.y < 1.5 ? vec3(1.0, 0.50, 0.015) : hit.y < 2.5 ? vec3(1.0, 0.24, 0.01) : hit.y < 3.5 ? vec3(0.004) : hit.y < 4.5 ? vec3(0.012, 0.012, 0.016) : vec3(0.49, 0.32, 0.93);
  float sh = 1.0;
  { vec3 s = duckTo * sun, a = p + n * 0.03; float t = 0.04; for (int i = 0; i < 18; i++) { float r = duck(a + s * t).x; sh = min(sh, 9.0 * r / t); t += clamp(r, 0.05, 0.4); if (sh < 0.01 || t > 4.0) break; } sh = clamp(sh, 0.0, 1.0); }
  float ao = clamp(0.45 + duck(p + n * 0.35).x / 0.35 * 0.55, 0.0, 1.0) * smoothstep(-1.1, 0.7, p.y);
  float nl = max(dot(N, sun), 0.0), nv = max(dot(N, -d), 0.0);
  vec3 above = air(vec3(N.x, 0.35 + 0.65 * abs(N.y), N.z)), below = vec3(0.01, 0.05, 0.06) + air(vec3(d.x, 0.2, d.z)) * 0.10;
  vec3 amb = mix(below, above, smoothstep(-0.7, 0.7, N.y)) * (0.35 + 0.65 * ao);
  // rubber lets some light through
  float wrap = hit.y < 2.5 ? pow(max(dot(d, sun), 0.0), 2.0) * 0.30 * (1.0 - nv) : 0.0;
  vec3 c = base * (sunColour * (nl * sh * 1.05 + wrap) * (1.0 - storm * 0.8) + amb * 1.15);
  vec3 R = reflect(d, N), H = normalize(sun - d);
  float F = 0.045 + 0.955 * pow(1.0 - nv, 5.0);
  R.y = abs(R.y);
  c += textureLod(envMap, vec2(atan(R.z, R.x) / 6.2831853 + 0.5, sqrt(R.y)), hit.y > 2.5 && hit.y < 3.5 ? 0.0 : 2.5).rgb * F * (0.3 + 0.7 * ao);
  c += sunColour * pow(max(dot(N, H), 0.0), 220.0) * 3.0 * sh * (1.0 - storm);
  if (hit.y > 4.5) c += base * (0.25 + night * 0.5 + storm * 0.3);
  return c;
}`;

export const TONE = `
vec3 tone(vec3 c) { c *= 0.92; c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0); return pow(c, vec3(1.0 / 2.2)); }`;

export const DUCK_FS = `
in vec2 uv; uniform mat3 look; uniform vec2 lens; uniform vec3 eye; uniform vec2 nearFar; uniform sampler2D envMap; out vec4 o;
${LIGHT}
${DUCK}
${TONE}
void main() {
  vec3 v = vec3((uv * 2.0 - 1.0) * lens, 1.0), d = normalize(look * v);
  vec2 hit = trace(eye, d, 200.0, 90);
  if (hit.x < 0.0) discard;
  float z = hit.x / length(v);
  gl_FragDepth = (nearFar.y * (z - nearFar.x)) / (z * (nearFar.y - nearFar.x));
  o = vec4(tone(paint(eye, d, hit, envMap)), 1.0);
}`;

// ---- the surface ----------------------------------------------------------------------
// Rings round the camera, close together near it and far apart at the horizon.
export const SEA_VS = `
layout(location = 0) in vec2 at; // angle, ring (0 to 1)
uniform vec3 eye; uniform mat3 look; uniform vec2 lens, nearFar; uniform float texels, turn, wide;
out vec2 flat_; out vec3 world;
${SEA}
void main() {
  float r = at.y == 0.0 ? 0.0 : 0.25 * pow(20000.0, at.y);
  // all the way round close by, where a big wave can lean in from behind
  float a = turn + (at.x - 0.5) * mix(6.2831853, wide, smoothstep(12.0, 60.0, r));
  vec2 p = eye.xz + r * vec2(cos(a), sin(a));
  float gap = max(r * 0.012, r * wide / 380.0);
  vec3 lod = log2(max(vec3(gap) * texels / patches, 1.0));
  vec3 s = shift(p, lod) * smoothstep(4200.0, 900.0, r);
  flat_ = p; world = vec3(p.x, 0.0, p.y) + s;
  vec3 v = (world - eye) * look;
  float n = nearFar.x, f = nearFar.y;
  gl_Position = vec4(v.xy / lens, (f + n) / (f - n) * v.z - 2.0 * f * n / (f - n), v.z);
}`;
export const SEA_FS = `
in vec2 flat_; in vec3 world;
uniform vec3 eye, patches; uniform sampler2D slope0, slope1, slope2, envMap; uniform float height; out vec4 o;
${NOISE}
${LIGHT}
${DUCK}
${TONE}
vec3 sky(vec3 d, float lod) { return textureLod(envMap, vec2(atan(d.z, d.x) / 6.2831853 + 0.5, sqrt(max(d.y, 0.0))), lod).rgb; }
void main() {
  vec4 a = texture(slope0, flat_ / patches.x), b = texture(slope1, flat_ / patches.y), c = texture(slope2, flat_ / patches.z);
  vec3 to = eye - world; float far = length(to); vec3 V = to / far;
  float fine = exp(-far / 160.0);
  vec2 s = a.xy + b.xy + c.xy * fine;
  s /= max(1.0 + (a.z + b.z) * 0.5, 0.35);
  vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
  float nv = dot(N, V);
  if (nv < 0.02) { N = normalize(N + V * (0.03 - nv)); nv = max(dot(N, V), 0.02); }
  float rough = mix(0.05, 0.24, 1.0 - exp(-far / 260.0));
  float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0) / (1.0 + 9.0 * rough * rough * 4.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  float dim = 1.0 - storm * 0.8;

  vec3 mirror = sky(normalize(R + vec3(0.0, 0.02, 0.0)), 1.0 + rough * 14.0);
  float near = length(world.xz - duckAt.xz), shade = 1.0;
  if (near < 16.0) {
    vec2 hit = trace(world, normalize(R + vec3(0.0, 0.05, 0.0)), 30.0, 36);
    if (hit.x >= 0.0) mirror = paint(world, R, hit, envMap);
    if (sun.y > 0.0 && trace(world + N * 0.05, sun, 30.0, 26).x >= 0.0) shade = 0.6;
  }
  // light that went in and came out again: strongest through a crest with the sun behind it
  vec3 up = air(vec3(0.0, 1.0, 0.0)) + air(vec3(V.x, 0.25, V.z)) * 0.4;
  vec3 deep = vec3(0.004, 0.030, 0.046) * (0.25 + 1.5 * dot(up, vec3(0.33)));
  float crest = clamp(world.y / max(height, 0.4) + 0.35, 0.0, 1.6);
  float through = crest * pow(max(dot(V, -normalize(sun * vec3(1.0, 0.25, 1.0))), 0.0), 3.0) * pow(0.5 - 0.5 * dot(sun, N) + 0.25, 2.0);
  vec3 water = deep + vec3(0.02, 0.30, 0.26) * (sunColour * dim * shade * (through * mix(0.9, 1.7, storm) + 0.012 * crest) + up * 0.028 * crest * (0.4 + nv));

  // the sun in it
  vec3 H = normalize(sun + V); float nh = max(dot(N, H), 0.0), al = rough * rough + 0.0006;
  float gg = al / (3.14159 * pow(nh * nh * (al * al - 1.0) + 1.0, 2.0) + 1e-6) * al;
  vec3 glint = sunColour * min(gg, 60.0) * F * 0.22 * max(dot(N, sun), 0.0) * dim * shade * (night > 0.5 ? 1.0 : 2.0);

  // foam: fresh on the breaking crests, lacy where it is old
  float f = min(a.w + b.w * 0.6, 1.0);
  vec2 q = flat_;
  // drawn out along the wind the harder it blows
  vec2 w = vec2(dot(q, vec2(0.8525, 0.5227)) * mix(1.0, 0.35, storm), dot(q, vec2(-0.5227, 0.8525)));
  float lace = fbm(w * 1.1 + fbm(q * 0.5) * 1.5) * 0.6 + fbm(q * 4.1 + 9.0) * 0.4;
  float foam = smoothstep(lace * 0.95, lace * 0.95 + 0.34, f * 0.9) * mix(1.0, 0.75, 1.0 - fine);
  // and a little where the duck pushes the water about
  if (near < 5.0) {
    float hull = duck(duckTo * (world - duckAt)).x;
    foam = max(foam, smoothstep(0.32, 0.0, hull + lace * 0.42) * 0.75);
    water *= 0.45 + 0.55 * smoothstep(-0.05, 0.8, hull);
  }
  vec3 white = vec3(1.10, 1.16, 1.18) * (sunColour * max(dot(N, sun) * 0.6 + 0.2, 0.0) * dim * shade * 0.75 + up * 0.62);

  vec3 col = mix(water, mirror, F) + glint;
  col = mix(col, white, foam * 0.9);
  // haze, thicker the harder it blows
  vec3 out_ = -V; float haze = 1.0 - exp(-pow(far / mix(3200.0, 420.0, storm), 1.4));
  col = mix(col, sky(normalize(vec3(out_.x, 0.012, out_.z)), 2.0), haze);
  o = vec4(tone(col), 1.0);
}`;
export const SKY_TONED = SKY.replace('void main()', `${TONE}\nvoid main()`).replace('o = vec4(c, 1.0);', 'o = vec4(env ? c : tone(c), 1.0);');
