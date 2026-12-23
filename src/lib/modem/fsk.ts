// Bell 103, the 300 baud modem of 1962, both ends of it: text to sound and
// sound to text. A one is 2225 Hz, a zero 2025 (the answering side's pair),
// every byte goes out as a start bit, eight bits and a stop bit, and the
// message is framed with its length and a checksum so the far end can tell
// a good one from a bad one. No DOM and no audio in here: scripts/modem/check.ts
// puts it through noise and echoes.
export const ONE = 2225, ZERO = 2025, BAUD = 300;
export const MAX_BYTES = 200;
const SYN = 0x16, SOH = 0x01;

export function crc16(bytes: ArrayLike<number>) {
  let c = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i] << 8;
    for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c;
}

/** UTF-8, cut at a whole character. */
export function bytesOf(text: string) {
  let t = text;
  let b = new TextEncoder().encode(t);
  while (b.length > MAX_BYTES) { t = [...t].slice(0, -1).join(''); b = new TextEncoder().encode(t); }
  return b;
}

export function modulate(text: string, rate: number, level = 0.5) {
  const body = bytesOf(text), crc = crc16(body);
  const frame = [SYN, SYN, SYN, SOH, body.length, ...body, crc >> 8, crc & 255];
  const bits: number[] = Array(90).fill(1); // carrier first, so the far end can find it
  for (const b of frame) { bits.push(0); for (let i = 0; i < 8; i++) bits.push((b >> i) & 1); bits.push(1); }
  for (let i = 0; i < 24; i++) bits.push(1);
  const out = new Float32Array(Math.ceil((bits.length * rate) / BAUD));
  let phase = 0;
  const edge = rate * 0.01;
  for (let i = 0; i < out.length; i++) {
    phase += (2 * Math.PI * (bits[Math.min(bits.length - 1, Math.floor((i * BAUD) / rate))] ? ONE : ZERO)) / rate;
    out[i] = Math.sin(phase) * level * Math.min(1, i / edge, (out.length - i) / edge);
  }
  return out;
}

export type Heard =
  | { kind: 'carrier'; on: boolean }
  | { kind: 'start'; bytes: number }
  | { kind: 'byte'; value: number; at: number }
  | { kind: 'end'; ok: boolean; text: string; lost: boolean };

/** Feed it samples as they come; it calls back with what it makes of them. */
export class Demodulator {
  private n: number; // samples in a bit
  private ring: Float32Array;
  private osc: Float32Array[]; // the ring's products with both tones, sin and cos
  private sum = [0, 0, 0, 0];
  private power = 0;
  private i = 0;
  private turn = [0, 0];
  private was = 1;
  private next = -1; // samples to the middle of the next bit, or -1 while waiting for a start bit
  private bit = 0;
  private value = 0;
  private quiet = 0;
  private loud = 0;
  carrier = false;
  private state: 'hunt' | 'length' | 'body' | 'crc' = 'hunt';
  private syns = 0;
  private want = 0;
  private body: number[] = [];
  private crc: number[] = [];
  /** how sure it is of the last bit, -1 to 1 */
  lean = 0;

  private rate: number;
  private hear: (h: Heard) => void;

  constructor(rate: number, hear: (h: Heard) => void) {
    this.rate = rate;
    this.hear = hear;
    this.n = Math.round(rate / BAUD);
    this.ring = new Float32Array(this.n);
    this.osc = Array.from({ length: 4 }, () => new Float32Array(this.n));
  }

  push(samples: Float32Array) {
    const { n, ring, osc, sum, rate } = this;
    const step = [(2 * Math.PI * ONE) / rate, (2 * Math.PI * ZERO) / rate];
    for (let s = 0; s < samples.length; s++) {
      const x = samples[s], i = this.i;
      this.power += x * x - ring[i] * ring[i];
      ring[i] = x;
      for (let k = 0; k < 2; k++) {
        const a = (this.turn[k] = (this.turn[k] + step[k]) % (2 * Math.PI));
        const c = x * Math.cos(a), q = x * Math.sin(a);
        sum[k * 2] += c - osc[k * 2][i]; osc[k * 2][i] = c;
        sum[k * 2 + 1] += q - osc[k * 2 + 1][i]; osc[k * 2 + 1][i] = q;
      }
      this.i = (i + 1) % n;
      // running sums drift; start them over once a lap
      if (this.i === 0) {
        this.power = 0;
        for (let j = 0; j < n; j++) this.power += ring[j] * ring[j];
        for (let k = 0; k < 4; k++) { let t = 0; for (let j = 0; j < n; j++) t += osc[k][j]; sum[k] = t; }
      }
      const one = Math.hypot(sum[0], sum[1]), zero = Math.hypot(sum[2], sum[3]);
      const d = (one - zero) / (one + zero + 1e-9);
      this.lean = d;
      // the share of all the sound that is one of the two tones
      const share = (2 * Math.max(one, zero) ** 2) / (n * this.power + 1e-9);
      const here = share > 0.16 && this.power > n * 1e-7;
      this.loud = here ? Math.min(this.loud + 1, 12 * n) : Math.max(0, this.loud - 1.5);
      if (!this.carrier && this.loud > 10 * n) { this.carrier = true; this.reset(); this.hear({ kind: 'carrier', on: true }); }
      if (this.carrier) {
        this.quiet = here ? 0 : this.quiet + 1;
        if (this.quiet > 9 * n || this.loud === 0) this.drop();
        else this.clock(d);
      }
      this.was = d;
    }
  }

  private reset() { this.next = -1; this.state = 'hunt'; this.syns = 0; this.body = []; this.crc = []; this.quiet = 0; }
  private drop() {
    this.carrier = false; this.loud = 0;
    if (this.state !== 'hunt') this.finish(true);
    this.reset();
    this.hear({ kind: 'carrier', on: false });
  }

  // The window is one bit long, so the reading swings through zero half a bit after the bit began
  // and is surest half a bit after that.
  private clock(d: number) {
    if (this.next < 0) {
      if (this.was > 0 && d <= 0) { this.next = this.rate / BAUD / 2; this.bit = -1; this.value = 0; }
      return;
    }
    if (--this.next > 0) return;
    if (this.bit === -1) {
      if (d > 0) { this.next = -1; return; } // a click, not a start bit
    } else if (this.bit < 8) {
      if (d > 0) this.value |= 1 << this.bit;
    } else {
      this.next = -1;
      this.byte(this.value);
      return;
    }
    this.bit++;
    this.next += this.rate / BAUD;
  }

  private byte(b: number) {
    if (this.state === 'hunt') {
      if (b === SYN) this.syns++;
      else if (b === SOH && this.syns > 0) this.state = 'length';
      else this.syns = 0;
    } else if (this.state === 'length') {
      this.want = Math.min(b, MAX_BYTES);
      this.body = []; this.crc = [];
      this.hear({ kind: 'start', bytes: this.want });
      this.state = this.want ? 'body' : 'crc';
    } else if (this.state === 'body') {
      this.hear({ kind: 'byte', value: b, at: this.body.length });
      this.body.push(b);
      if (this.body.length === this.want) this.state = 'crc';
    } else {
      this.crc.push(b);
      if (this.crc.length === 2) this.finish(false);
    }
  }
  private finish(lost: boolean) {
    const ok = !lost && crc16(this.body) === ((this.crc[0] << 8) | this.crc[1]);
    this.hear({ kind: 'end', ok, lost, text: new TextDecoder().decode(new Uint8Array(this.body)) });
    this.state = 'hunt'; this.syns = 0;
  }
}
