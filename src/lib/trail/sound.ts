// One square wave, like the speaker in the machine this comes from. Tunes are
// `note+octave:beats`; both are older than recorded sound: Oh! Susanna (1848)
// and Taps (1862).
let ctx: AudioContext | undefined;
let on = true;
let playing: OscillatorNode[] = [];

export const sound = {
  get on() { return on; },
  set on(v: boolean) { on = v; if (!v) hush(); },
};
const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = (n: string) => 440 * 2 ** ((SEMI[n[0]] + 12 * (Number(n[1]) + 1) - 69) / 12);

function beep(f: number, at: number, len: number, vol = 0.035, to?: number) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'square';
  o.frequency.setValueAtTime(f, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(vol, at);
  g.gain.setValueAtTime(vol, at + len * 0.85);
  g.gain.linearRampToValueAtTime(0, at + len);
  o.connect(g).connect(ctx.destination);
  o.start(at); o.stop(at + len);
  playing.push(o);
  o.onended = () => { playing = playing.filter((x) => x !== o); };
}
const ready = () => { if (!on) return 0; ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); return ctx.currentTime + 0.02; };
export function hush() { for (const o of playing) try { o.stop(); } catch { /* already over */ } playing = []; }

const run = (notes: [number, number, number, number?][]) => { const t = ready(); if (t) for (const [f, a, l, to] of notes) beep(f, t + a, l, undefined, to); };
export const fx = {
  key: () => run([[660, 0, 0.03]]),
  event: () => run([[330, 0, 0.07], [247, 0.08, 0.1]]),
  good: () => run([[523, 0, 0.06], [659, 0.07, 0.06], [784, 0.14, 0.1]]),
  bad: () => run([[220, 0, 0.1], [165, 0.11, 0.18]]),
  shot: () => run([[900, 0, 0.08, 90]]),
  hit: () => run([[180, 0, 0.05], [90, 0.05, 0.09]]),
  splash: () => run([[400, 0, 0.25, 60], [300, 0.2, 0.3, 50]]),
};
const TUNES = {
  susanna: [0.17, 'C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:1.5 D4:.5 E4:1 E4:1 D4:1 C4:1 D4:3 C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:1.5 D4:.5 E4:1 E4:1 D4:1 D4:1 C4:3'],
  phrase: [0.15, 'C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:2'],
  taps: [0.34, 'G3:.75 G3:.25 C4:3 G3:.75 C4:.25 E4:3 C4:.75 E4:.25 G4:2 E4:1 C4:1 G3:2 G3:.75 G3:.25 C4:4'],
} as const;
export function tune(name: keyof typeof TUNES) {
  hush();
  let t = ready();
  if (!t) return;
  const [beat, notes] = TUNES[name];
  for (const n of notes.split(' ')) { const [k, b] = n.split(':'); beep(hz(k), t, Number(b) * beat * 0.92, 0.028); t += Number(b) * beat; }
}
