// Puts the lab's modem (src/lib/modem/fsk.ts) through what a room does to it:
// noise, echoes, a cheap clock, a quiet microphone. Run after touching it:
//   node scripts/modem/check.ts
import { Demodulator, modulate, type Heard } from '../../src/lib/modem/fsk.ts';

const TEXT = 'hello from the other tab. 0123456789 ~ γειά 🦆';
let seed = 7;
const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const bell = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

type Room = { rate?: number; snr?: number; level?: number; echoes?: [number, number][]; skew?: number };
function run({ rate = 48000, snr = 99, level = 0.5, echoes = [], skew = 1 }: Room) {
  const clean = modulate(TEXT, rate * skew, level), pad = Math.round(rate * 0.4);
  const x = new Float32Array(clean.length + pad * 2);
  x.set(clean, pad);
  for (const [ms, gain] of echoes) { const d = Math.round((rate * ms) / 1000); for (let i = 0; i < clean.length && pad + i + d < x.length; i++) x[pad + i + d] += clean[i] * gain; }
  // the noise is spread over the whole band, as a white hiss is
  const hiss = (level / Math.SQRT2) * 10 ** (-snr / 20);
  for (let i = 0; i < x.length; i++) x[i] += bell() * hiss;
  let end: Extract<Heard, { kind: 'end' }> | undefined;
  const d = new Demodulator(rate, (h) => { if (h.kind === 'end') end ??= h; });
  for (let i = 0; i < x.length; i += 128) d.push(x.subarray(i, i + 128));
  return end;
}

const ROOMS: [string, Room, boolean][] = [
  ['a wire', {}, true],
  ['44.1 kHz', { rate: 44100 }, true],
  ['a quiet microphone', { level: 0.004, snr: 20 }, true],
  ['as much hiss as signal', { snr: 0 }, true],
  ['3 dB more hiss than signal', { snr: -3 }, true],
  ['a clock 0.5 % out', { skew: 1.005 }, true],
  ['a small room', { snr: 15, echoes: [[4, 0.35], [9, 0.25], [17, 0.15]] }, true],
  ['nothing but hiss over it', { snr: -18 }, false],
];
let bad = 0;
for (const [name, room, want] of ROOMS) {
  let good = 0;
  for (let i = 0; i < 20; i++) { const r = run(room); if (r?.ok && r.text === TEXT) good++; }
  const ok = want ? good >= 19 : good === 0;
  if (!ok) bad++;
  console.log(`${ok ? 'ok ' : 'BAD'} ${name}: ${good} of 20 got through`);
}
process.exit(bad ? 1 : 0);
