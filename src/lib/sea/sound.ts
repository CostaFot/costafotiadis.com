// Wind, water and one quack, all made on the spot.
export function soundscape() {
  let ctx: AudioContext | null = null;
  let air: GainNode, wash: GainNode, howl: BiquadFilterNode, master: GainNode;
  let on = false;
  function wake() {
    if (!ctx) {
      ctx = new AudioContext();
      const len = ctx.sampleRate * 6, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let b = 0;
      for (let i = 0; i < len; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.12; d[i] = b; }
      const from = () => { const s = ctx!.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 5); return s; };
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      howl = ctx.createBiquadFilter(); howl.type = 'bandpass'; howl.Q.value = 2.2;
      air = ctx.createGain(); from().connect(howl).connect(air).connect(master);
      const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 520;
      wash = ctx.createGain(); from().connect(low).connect(wash).connect(master);
    }
    ctx.resume();
    return ctx;
  }
  return {
    get on() { return on; },
    toggle() { on = !on; const c = wake(); master.gain.setTargetAtTime(on ? 0.9 : 0, c.currentTime, 0.2); },
    /** Every so often, with the force and the time. */
    weather(f: number, t: number) {
      if (!ctx || !on) return;
      const gust = 0.6 + 0.4 * Math.sin(t * 0.7) * Math.sin(t * 0.31 + 1);
      howl.frequency.setTargetAtTime(260 + f * 55 * gust, ctx.currentTime, 0.3);
      air.gain.setTargetAtTime((f / 12) ** 1.6 * 1.6 * gust, ctx.currentTime, 0.3);
      wash.gain.setTargetAtTime(0.10 + 0.05 * f * (0.7 + 0.3 * Math.sin(t * 0.9)), ctx.currentTime, 0.3);
    },
    /** A squeaky toy: a buzz through two formants, pitched up and let go. */
    quack() {
      const c = wake(), t = c.currentTime + 0.01, pitch = 1 + (Math.random() - 0.5) * 0.16;
      const out = c.createGain(); out.connect(c.destination);
      out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.5, t + 0.015); out.gain.setValueAtTime(0.5, t + 0.11); out.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      const o = c.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(330 * pitch, t); o.frequency.linearRampToValueAtTime(440 * pitch, t + 0.05); o.frequency.exponentialRampToValueAtTime(230 * pitch, t + 0.25);
      for (const [f, q, g] of [[1150, 6, 1], [2500, 7, 0.55]] as const) {
        const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f * 0.72, t + 0.25);
        const k = c.createGain(); k.gain.value = g; o.connect(b).connect(k).connect(out);
      }
      o.start(t); o.stop(t + 0.3);
    },
  };
}
