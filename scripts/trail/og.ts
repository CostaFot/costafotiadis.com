// The share picture, public/lab/trail/og.png: the title screen five times the
// size, with a line under it.  node scripts/trail/og.ts
import sharp from 'sharp';
import * as A from '../../src/lib/trail/art.ts';
import GLYPHS from '../../src/lib/trail/glyphs.json' with { type: 'json' };

const w = 1200, h = 630, k = 5, px = Buffer.alloc(w * h * 3);
const pal = A.PALETTE.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const dot = (x: number, y: number, n: number, c: number) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (x + i >= 0 && x + i < w && y + j < h) px.set(pal[c], ((y + j) * w + x + i) * 3); };
const p = new A.Pix();
A.title(p, 8.3);
// 1160 wide; the margin is the picture's own edge, mirrored
for (let y = 0; y < A.H; y++) for (let x = -4; x < A.W + 4; x++) dot(20 + x * k, y * k, k, p.buf[y * A.W + (x < 0 ? -x : x >= A.W ? 2 * A.W - 2 - x : x)]);
const line = 'Try not to die of Gradle.', s = 4;
let x = Math.round((w - line.length * 6 * s) / 2);
for (const ch of line) { (GLYPHS as Record<string, number[]>)[ch].forEach((col, i) => { for (let j = 0; j < 8; j++) if ((col >> j) & 1) dot(x + i * s, 581 + j * s, s, 1); }); x += 6 * s; }
await sharp(px, { raw: { width: w, height: h, channels: 3 } }).png({ palette: true }).toFile('public/lab/trail/og.png');
