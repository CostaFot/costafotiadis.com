// The waves a wind raises, as numbers for the FFT to start from.

/** Beaufort, by the book: metres a second in the middle of each force, and its name. */
export const FORCES: [number, string][] = [
  [0.1, 'calm'], [0.9, 'light air'], [2.5, 'light breeze'], [4.4, 'gentle breeze'], [6.7, 'moderate breeze'], [9.4, 'fresh breeze'],
  [12.3, 'strong breeze'], [15.5, 'near gale'], [19, 'gale'], [22.6, 'strong gale'], [26.5, 'storm'], [30.6, 'violent storm'], [34.5, 'hurricane force'],
];
const G = 9.81;

/** A bell curve pair per wave, the same ones every time, so a rising wind grows the sea it already has. */
export function dice(n: number, seed: number) {
  const out = new Float32Array(n * n * 2);
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < out.length; i += 2) {
    const r = Math.sqrt(-2 * Math.log(1 - rnd())), a = 2 * Math.PI * rnd();
    out[i] = r * Math.cos(a); out[i + 1] = r * Math.sin(a);
  }
  return out;
}

/**
 * JONSWAP over 300 km of open water (less in a light wind, which stops raising waves sooner), spread round the wind's direction. Only the waves between
 * `from` and `to` (radians a metre) belong to this patch. Returns h0(k) and conj h0(-k) per wave
 * and the variance, which adds up to the significant wave height: four times its root.
 */
export function spectrum(n: number, size: number, from: number, to: number, wind: number, dir: number, bell: Float32Array) {
  const u = Math.max(0.6, wind), fetch = Math.min(300e3, (1.2e4 * u * u) / G);
  const peak = 22 * Math.cbrt((G * G) / (u * fetch));
  const alpha = 0.076 * Math.pow((u * u) / (fetch * G), 0.22);
  const dk = (2 * Math.PI) / size;
  const h = new Float32Array(n * n * 2);
  let sum = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const kx = (x < n / 2 ? x : x - n) * dk, ky = (y < n / 2 ? y : y - n) * dk;
    const k = Math.hypot(kx, ky);
    if (k < 1e-6 || k < from || k >= to) continue;
    const w = Math.sqrt(G * k);
    const sigma = w <= peak ? 0.07 : 0.09;
    const s = ((alpha * G * G) / w ** 5) * Math.exp(-1.25 * (peak / w) ** 4) * 3.3 ** Math.exp(-((w - peak) ** 2) / (2 * sigma * sigma * peak * peak));
    // long waves run with the wind, short ones every way
    const c = Math.cos((Math.atan2(ky, kx) - dir) / 2), p = Math.max(1, 10 * Math.min(1, peak / w) ** 1.4);
    const spread = (Math.abs(c) ** (2 * p)) * norm(p);
    const e = s * (G / (2 * w)) / k * spread * dk * dk * Math.exp(-((k * 0.004) ** 2));
    sum += e;
    const a = Math.sqrt(e / 4), i = (y * n + x) * 2;
    h[i] = bell[i] * a; h[i + 1] = bell[i + 1] * a;
  }
  const out = new Float32Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x), j = ((n - y) % n) * n + ((n - x) % n);
    out[i * 4] = h[i * 2]; out[i * 4 + 1] = h[i * 2 + 1];
    out[i * 4 + 2] = h[j * 2]; out[i * 4 + 3] = -h[j * 2 + 1];
  }
  return { data: out, variance: sum };
}
// 1 / the integral of cos^2p(θ/2) round the circle
const norm = (p: number) => Math.sqrt(p + 0.3) / (2 * Math.sqrt(Math.PI)) * (1 + 0.02 / p);
