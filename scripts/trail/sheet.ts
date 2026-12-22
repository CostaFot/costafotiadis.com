// Draws every picture of The Android Trail to one PNG, for a look at the art
// without playing to it.  node scripts/trail/sheet.ts out.png [scale] [from-to]
import sharp from 'sharp';
import * as A from '../../src/lib/trail/art.ts';
import { LANDMARKS } from '../../src/lib/trail/data.ts';

const [, , out = 'sheet.png', k = '2'] = process.argv;
const people = [true, true, true, true, true];
const rig = (pull: A.Pull, orange = false): A.Rig => ({ pull, people, orange });
const shots: ((p: A.Pix) => void)[] = [
  (p) => A.title(p, 2),
  (p) => A.travel(p, { off: 40, t: 1, year: 2011, rig: rig('ants'), wet: false, mark: { id: 'froyo', near: 0.9 } }),
  (p) => A.travel(p, { off: 200, t: 1, year: 2016, rig: rig('elephants', true), wet: false, stone: 0.7 }),
  (p) => A.travel(p, { off: 330, t: 1, year: 2023, rig: { pull: 'elephants', people: [true, false, true, false, true], orange: true }, wet: true }),
  (p) => A.travel(p, { off: 90, t: 1, year: 2026, rig: rig('robots', true), wet: false }),
  ...LANDMARKS.map((l) => (p: A.Pix) => A.sight(p, l.id, 1.3, rig('elephants'))),
  (p) => A.river(p, 1, 0.97, { rig: rig('elephants'), ft: 3 }),
  (p) => A.river(p, 1, 0, { rig: rig('elephants'), ft: 3 }),
  (p) => A.river(p, 1, 0.5, { rig: rig('elephants'), ft: 4 }),
  (p) => A.river(p, 1, 0.5, { rig: rig('elephants'), ft: 3, ferry: true }),
  (p) => A.river(p, 1, 0.5, { rig: rig('elephants'), ft: 3, sunk: 1 }),
  (p) => A.tombstone(p, ['Here lies', 'DAVE', '2010 - 2019', '', 'Waiting for Gradle.'], 1),
  (p) => A.acceptance(p, 1, rig('robots', true)),
  (p) => A.field(p, 1, [{ x: 60, y: 60, vx: 1, vy: 0, kind: 'bug' }, { x: 150, y: 50, vx: -1, vy: 0, kind: 'heisen' }, { x: 100, y: 90, vx: 1, vy: 0, kind: 'feature' }, { x: 190, y: 80, vx: 1, vy: 0, kind: 'feature', dead: 0.9 }], { x: 70, y: 66 }, [], 'Breakpoints 8   Bugs 2   14s'),
];
if (process.argv[4]) { const [a, b] = process.argv[4].split('-').map(Number); shots.splice(b); shots.splice(0, a); }
const cols = 4, gap = 4, rows = Math.ceil(shots.length / cols), sw = cols * (A.W + gap), sh = rows * (A.H + gap);
const rgb = Buffer.alloc(sw * sh * 3, 60);
const pal = A.PALETTE.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
shots.forEach((draw, n) => {
  const p = new A.Pix(); draw(p);
  const x0 = (n % cols) * (A.W + gap), y0 = Math.floor(n / cols) * (A.H + gap);
  for (let y = 0; y < A.H; y++) for (let x = 0; x < A.W; x++) rgb.set(pal[p.buf[y * A.W + x]], ((y0 + y) * sw + x0 + x) * 3);
});
await sharp(rgb, { raw: { width: sw, height: sh, channels: 3 } }).resize(sw * Number(k), sh * Number(k), { kernel: 'nearest' }).png().toFile(out);
console.log(out, shots.length);
