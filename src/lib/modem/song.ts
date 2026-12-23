// The noise a modem made while it connected, put together the way V.8 and V.34
// say, a bit shorter. Each part comes with the time it starts and what it was for.
export type Part = { at: number; name: string; why: string };
const TAU = 2 * Math.PI;

export function song(rate: number) {
  const parts: Part[] = [];
  const chunks: { at: number; data: Float32Array }[] = [];
  let t = 0.15;
  let seed = 1962;
  const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const lay = (at: number, secs: number, f: (t: number, i: number) => number, soft = 0.004) => {
    const data = new Float32Array(Math.round(secs * rate));
    for (let i = 0; i < data.length; i++) { const s = i / rate; data[i] = f(s, i) * Math.min(1, s / soft, (secs - s) / soft); }
    chunks.push({ at, data });
  };
  const part = (name: string, why: string) => parts.push({ at: t, name, why });
  const sin = (f: number, s: number, p = 0) => Math.sin(TAU * f * s + p);
  // two tones, one for each bit, 300 bits a second
  const fsk = (one: number, zero: number) => { let p = 0, bit = 1, last = -1; return (s: number) => { const n = Math.floor(s * 300); if (n !== last) { last = n; bit = rnd() < 0.5 ? 1 : 0; } p += (TAU * (bit ? one : zero)) / rate; return Math.sin(p); }; };
  // one tone, its phase turned over by the bits
  const psk = (f: number, baud: number, turns: number) => { let last = -1, p = 0; return (s: number) => { const n = Math.floor(s * baud); if (n !== last) { last = n; p += (TAU / turns) * Math.floor(rnd() * turns); } return Math.sin(TAU * f * s + p); }; };

  part('dial tone', 'The exchange says go on then.');
  lay(t, 0.8, (s) => 0.2 * (sin(350, s) + sin(440, s)));
  t += 0.95;

  part('dialling', '555-0162. Two tones a digit, one for the row and one for the column.');
  const KEYS: Record<string, [number, number]> = { 5: [770, 1336], 0: [941, 1336], 1: [697, 1209], 6: [770, 1477], 2: [697, 1336] };
  for (const k of '5550162') { const [a, b] = KEYS[k]; lay(t, 0.09, (s) => 0.25 * (sin(a, s) + sin(b, s))); t += 0.16; }
  t += 0.35;

  part('ringing', 'Somebody\'s mum hopes it\'s for her.');
  lay(t, 1.3, (s) => 0.16 * (sin(440, s) + sin(480, s)));
  t += 1.75;

  part('answer', '2100 Hz, flipped over every 450 ms: that switches off the echo cancellers on the line.');
  lay(t, 2.1, (s) => 0.34 * (1 + 0.2 * sin(15, s)) * sin(2100, s, Math.floor(s / 0.45) * Math.PI));
  t += 2.2;

  part('what can you do?', 'Both list the speeds they know, at 300 baud, one low and one high.');
  { const lo = fsk(980, 1180), hi = fsk(1650, 1850); lay(t, 1.25, (s) => 0.26 * lo(s)); lay(t + 0.45, 0.8, (s) => 0.26 * hi(s)); }
  t += 1.35;

  part('how far away are you?', 'Two tones, and how long they take to come back flipped.');
  { const a = psk(1200, 600, 2), b = psk(2400, 600, 2); lay(t, 0.12, (s) => 0.24 * a(s)); lay(t, 0.12, (s) => 0.24 * b(s)); }
  lay(t + 0.12, 0.55, (s) => 0.24 * sin(2400, s, s > 0.3 ? Math.PI : 0));
  lay(t + 0.2, 0.55, (s) => 0.24 * sin(1200, s, s > 0.34 ? Math.PI : 0));
  t += 0.85;

  part('how bad is this line?', '21 tones at once, to hear what the copper does to each of them.');
  for (const loud of [1, 0.5]) {
    lay(t, loud === 1 ? 0.2 : 0.5, (s) => { let v = 0; for (let k = 1; k <= 25; k++) { const f = k * 150; if (![900, 1200, 1800, 2400].includes(f)) v += Math.sin(TAU * f * s + k * k * 0.9); } return v * 0.085 * loud; });
    t += loud === 1 ? 0.2 : 0.55;
  }

  part('training', 'Scrambled noise both ends know by heart, so each can learn to undo the line. The bit everybody can hum.');
  for (const [secs, f, baud, turns, g] of [[0.12, 1800, 3000, 2, 0.3], [0.9, 1829, 3200, 4, 0.33], [0.12, 1800, 3000, 2, 0.3], [1.1, 1829, 3200, 8, 0.36]] as const) {
    const q = psk(f, baud, turns); lay(t, secs, (s) => g * q(s)); t += secs + 0.03;
  }
  t += 0.25;

  const out = new Float32Array(Math.ceil((t + 0.05) * rate));
  for (const { at, data } of chunks) { const o = Math.round(at * rate); for (let i = 0; i < data.length && o + i < out.length; i++) out[o + i] += data[i]; }
  // a telephone line has nothing much over 3.4 kHz
  const a = 1 - Math.exp((-TAU * 3900) / rate);
  for (let pass = 0; pass < 2; pass++) { let y = 0; for (let i = 0; i < out.length; i++) { y += a * (out[i] - y); out[i] = y; } }
  return { data: out, parts, end: t };
}

/** A sound whose picture is a picture: a tone for every row, as loud as the row is bright. */
export function draw(px: ImageData, secs: number, rate: number, low = 350, high = 3650) {
  const { width: w, height: h, data } = px;
  const out = new Float32Array(Math.round(secs * rate));
  for (let y = 0; y < h; y++) {
    const row = new Float32Array(w);
    let any = false;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      row[x] = ((data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255) ** 1.35 * (data[i + 3] / 255);
      any ||= row[x] > 0.02;
    }
    if (!any) continue;
    const step = (TAU * (high - (y / (h - 1)) * (high - low))) / rate;
    // a rotating pair of numbers instead of six million sines
    const c = Math.cos(step), s = Math.sin(step);
    const p = (y * 2.399963) % TAU;
    let re = Math.cos(p), im = Math.sin(p);
    for (let i = 0; i < out.length; i++) {
      const at = (i / out.length) * (w - 1), k = at | 0, f = at - k;
      out[i] += im * (row[k] * (1 - f) + (row[k + 1] ?? 0) * f);
      const r = re * c - im * s; im = re * s + im * c; re = r;
    }
  }
  let top = 0;
  for (const v of out) top = Math.max(top, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] *= 0.6 / (top || 1);
  return out;
}
