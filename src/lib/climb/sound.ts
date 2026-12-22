// The game's noises, made on the spot out of single oscillators, so there is
// nothing to download. The context is made inside the click that starts a run.
let ctx: AudioContext | undefined;
let on = (() => { try { return localStorage.getItem('climb:sound') !== 'off'; } catch { return true; } })();

export const toggle = () => {
  on = !on;
  try { localStorage.setItem('climb:sound', on ? 'on' : 'off'); } catch { /* private window */ }
  return on;
};
export const isOn = () => on;
export const wake = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); };

function blip(f: number, to: number, at: number, len: number, vol: number, type: OscillatorType = 'triangle') {
  if (!ctx || !on) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + len);
}

export const fx = {
  jump: () => blip(260, 520, 0, 0.11, 0.07),
  again: () => blip(380, 760, 0, 0.12, 0.06),
  land: () => blip(150, 90, 0, 0.05, 0.06),
  spring: () => { blip(220, 1100, 0, 0.26, 0.1); blip(330, 1650, 0.03, 0.22, 0.04, 'sine'); },
  beer: () => { blip(1250, 1250, 0, 0.07, 0.06, 'sine'); blip(1870, 1870, 0.06, 0.2, 0.06, 'sine'); },
  win: () => [392, 494, 587, 784].forEach((f, i) => blip(f, f, i * 0.09, i === 3 ? 0.5 : 0.14, 0.09)),
  collected: () => { blip(420, 60, 0, 0.55, 0.1); blip(210, 38, 0.05, 0.6, 0.06, 'sawtooth'); },
};
