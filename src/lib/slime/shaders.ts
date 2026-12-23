// The slime: Jeff Jones's agent model of Physarum (2010), on the GPU. A
// particle is one pixel of an integer texture (x, y and heading as float bits,
// then its dice), so it works where float textures cannot be drawn into.

const NOISE = `
uint pcg(inout uint s) { s = s * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28) + 4u)) ^ s) * 277803737u; return (w >> 22) ^ w; }
float rnd(inout uint s) { return float(pcg(s) >> 8) / 16777216.0; }
`;

export const SPAWN = `
uniform vec2 size; uniform vec3 from; uniform uint seed; uniform sampler2D ground;
out uvec4 o;
${NOISE}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  uint s = uint(c.x) * 1973u + uint(c.y) * 9277u + seed * 26699u; pcg(s); pcg(s);
  vec2 p = size * 0.5;
  for (int i = 0; i < 24; i++) {
    p = from.z > 0.0 ? from.xy + from.z * sqrt(rnd(s)) * vec2(cos(6.28318 * rnd(s)), 0.0) : vec2(rnd(s), rnd(s)) * size;
    if (from.z > 0.0) { float a = 6.28318 * rnd(s), r = from.z * sqrt(rnd(s)); p = from.xy + r * vec2(cos(a), sin(a)); }
    if (texture(ground, p / size).r > 0.5) break;
  }
  o = uvec4(floatBitsToUint(p.x), floatBitsToUint(p.y), floatBitsToUint(6.28318 * rnd(s)), s);
}`;

export const MOVE = `
uniform usampler2D agents; uniform sampler2D trail; uniform sampler2D ground;
uniform vec2 size; uniform float sa, ra, so, ss, jitter, cap, scent, birth, eager; uniform vec4 finger;
uniform vec2 oats[48]; uniform int oatCount;
out uvec4 o;
${NOISE}
float sniff(vec2 p) {
  vec2 q = p / size;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return -1.0;
  vec3 g = texture(ground, q).rgb;
  // past the cap a trail is as good as any other, so a thick vein does not eat the thin ones
  return g.r < 0.5 ? -1.0 : min(texture(trail, q).r, cap) + g.b * scent;
}
void main() {
  uvec4 a = texelFetch(agents, ivec2(gl_FragCoord.xy), 0);
  vec2 p = uintBitsToFloat(a.xy); float h = uintBitsToFloat(a.z); uint s = a.w;
  float f = sniff(p + so * vec2(cos(h), sin(h)));
  float l = sniff(p + so * vec2(cos(h + sa), sin(h + sa)));
  float r = sniff(p + so * vec2(cos(h - sa), sin(h - sa)));
  // out exploring, it goes straight on whatever it smells
  if (rnd(s) < eager) h += (rnd(s) - 0.5) * 0.5;
  else if (f >= l && f >= r) h += 0.0;
  else if (f < l && f < r) h += rnd(s) < 0.5 ? ra : -ra;
  else h += l > r ? ra : -ra;
  h += (rnd(s) - 0.5) * jitter;
  // a stirring finger pushes whatever is under it along
  vec2 d = p - finger.xy; float near = exp(-dot(d, d) / 1800.0) * step(0.001, dot(finger.zw, finger.zw));
  vec2 v = ss * vec2(cos(h), sin(h)) + finger.zw * near;
  vec2 q = p + v;
  if (q.x < 1.0 || q.y < 1.0 || q.x > size.x - 1.0 || q.y > size.y - 1.0 || texture(ground, q / size).r < 0.5) h = 6.28318 * rnd(s);
  else p = q;
  // now and then one gives up and starts again from an oat the slime has reached
  if (oatCount > 0 && rnd(s) < birth) {
    vec2 at = oats[int(rnd(s) * float(oatCount))];
    if (texture(trail, at / size).b > 0.5) { p = at; h = 6.28318 * rnd(s); }
  }
  o = uvec4(floatBitsToUint(p), floatBitsToUint(mod(h, 6.28318)), s);
}`;

export const DROP_VS = `
uniform usampler2D agents; uniform vec2 size;
void main() {
  int w = textureSize(agents, 0).x;
  vec2 p = uintBitsToFloat(texelFetch(agents, ivec2(gl_VertexID % w, gl_VertexID / w), 0).xy);
  gl_Position = vec4(p / size * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = 1.0;
}`;
export const DROP_FS = `
uniform float drop; out vec4 o; void main() { o = vec4(drop, 0.0, 0.0, 1.0); }`;

// The trail spreads into its neighbours and fades. .g is the same trail with a
// longer memory: the veins that have carried traffic for a while. .b marks the
// oats some particle has set foot on.
export const FADE = `
uniform sampler2D trail, fresh, ground; uniform float keep, spread, feed; out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(trail, 0) - 1;
  float sum = 0.0;
  float found = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 n = texelFetch(trail, clamp(c + ivec2(x, y), ivec2(0), m), 0).rgb;
    sum += n.r; found = max(found, n.b);
  }
  vec3 was = texelFetch(trail, c, 0).rgb;
  float here = texelFetch(fresh, c, 0).r;
  vec2 g = texture(ground, (vec2(c) + 0.5) / vec2(m + 1)).rg;
  float t = mix(was.r, sum / 9.0, spread) * keep + min(here, 4.0) + g.g * feed;
  t *= step(0.5, g.r);
  if (here > 0.0) found = 1.0;
  o = vec4(min(t, 60.0), mix(was.g, t, 0.03), g.g > 0.5 ? found : 0.0, 1.0);
}`;

export const SHOW = `
in vec2 uv; uniform sampler2D trail, ground; uniform float gain, land; uniform vec2 size; out vec4 o;
void main() {
  vec2 q = vec2(uv.x, 1.0 - uv.y), e = 1.0 / size;
  vec2 t = texture(trail, q).rg;
  // lit from the top left as if the trail were as thick as it is strong
  float hx = texture(trail, q + vec2(e.x, 0.0)).g - texture(trail, q - vec2(e.x, 0.0)).g;
  float hy = texture(trail, q + vec2(0.0, e.y)).g - texture(trail, q - vec2(0.0, e.y)).g;
  vec3 n = normalize(vec3(-hx, -hy, 2.2 / gain));
  vec3 l = normalize(vec3(-0.5, -0.7, 0.75));
  float k = 1.0 - exp(-(t.r * 0.45 + t.g * 0.55) * gain);
  vec3 c = mix(vec3(0.030, 0.026, 0.022), vec3(0.34, 0.10, 0.01), smoothstep(0.0, 0.35, k));
  c = mix(c, vec3(1.0, 0.50, 0.02), smoothstep(0.25, 0.7, k));
  c = mix(c, vec3(1.0, 0.86, 0.30), smoothstep(0.65, 1.0, k));
  c *= 0.62 + 0.55 * max(dot(n, l), 0.0) + 0.0;
  c += vec3(1.0, 0.9, 0.7) * pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 60.0) * k * 0.35;
  vec2 g = texture(ground, q).rg;
  c = mix(c + land * vec3(0.030, 0.034, 0.030), vec3(0.008, 0.014, 0.024), 1.0 - smoothstep(0.35, 0.65, g.r));
  o = vec4(pow(c, vec3(1.0 / 1.35)), 1.0);
}`;
