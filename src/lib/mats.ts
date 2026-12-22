// The guestbook's beer mats (/guestbook/): what one is, and how it is drawn.
// The build and the browser both draw with matHtml(), so a mat looks the same
// in the snapshot, after the live refresh and while it is still being signed.
// Everything a visitor typed goes through esc(); nothing they send is markup.
export interface Mat {
  id: number;
  name: string;
  line: string;
  strokes: number[][]; // [ink, x, y, x, y, ...] on a 0-1000 square; empty when signed with curl
  print: number; // index into PRINTS
  via: 'pen' | 'curl';
  agent?: string | null; // who drew it, when an agent did (Claude, Codex, ...)
  visitor: number | null;
  date: string; // YYYY-MM-DD
}

// A drawing as one line of text, for a link or a curl: strokes split by ";", each
// one ink,x,y,x,y,... (server.js reads the same thing). null when it is not one.
export function readDrawing(text: string): number[][] | null {
  const strokes = text.split(';').filter((s) => s.trim()).map((s) => s.split(',').map((n) => Math.round(Number(n))));
  const fine = (s: number[]) => s.length > 2 && s.length % 2 === 1 && s[0] >= 0 && s[0] < INKS.length && s.slice(1).every((n) => n >= 0 && n <= 1000);
  const points = strokes.reduce((n, s) => n + (s.length - 1) / 2, 0);
  return strokes.length && strokes.length <= LIMITS.strokes && points <= LIMITS.points && strokes.every(fine) ? strokes : null;
}

// Order matters: claps-api stores the index and has the same two lists for the picture it sends.
export const INKS = [
  { name: 'blue', colour: '#1d3fa5' },
  { name: 'black', colour: '#1c1c1c' },
  { name: 'red', colour: '#b3202a' },
  { name: 'green', colour: '#11703c' },
];
export const PRINTS = ['#8c3a00', '#7a1f1f', '#184834', '#1c305c', '#3a281c'];
// claps-api refuses anything over these
export const LIMITS = { name: 40, line: 140, agent: 20, strokes: 200, points: 3000 };
export const PAGE = 48;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const rimDate = (iso: string) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
export const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// A stroke as an SVG path: curves through the midpoints, so a fast scribble
// with few points still reads as one line. A single point is a dot.
export function pathOf([, ...p]: number[]): string {
  if (p.length === 2) return `M${p[0]} ${p[1]}h.1`;
  if (p.length === 4) return `M${p[0]} ${p[1]}L${p[2]} ${p[3]}`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`;
  return `${d}L${p[p.length - 2]} ${p[p.length - 1]}`;
}

function lengthOf([, ...p]: number[]): number {
  let n = 0;
  for (let i = 2; i < p.length; i += 2) n += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return n;
}

// Each path knows its slot in the redraw (hover a mat and it is drawn again, stroke by stroke).
export function inkHtml(strokes: number[][], seconds = 2.4): string {
  const lengths = strokes.map((s) => lengthOf(s) + 40);
  const total = lengths.reduce((a, b) => a + b, 0);
  let at = 0;
  return strokes
    .map((s, i) => {
      const from = (at / total) * seconds;
      const takes = (lengths[i] / total) * seconds;
      at += lengths[i];
      return `<path d="${pathOf(s)}" pathLength="1" stroke="${INKS[s[0]]?.colour ?? INKS[0].colour}" style="--from:${from.toFixed(2)}s;--takes:${takes.toFixed(2)}s"/>`;
    })
    .join('');
}

// The card itself: board, printed band, the words round the rim, the ink.
// #mat-rim is one shared circle, defined once on the page (RIM_PATH).
export const RIM_PATH = 'M86 500a414 414 0 1 1 828 0a414 414 0 1 1 -828 0';
export function discHtml(rim: string, inside: string, label: string): string {
  return `<svg class="disc" viewBox="0 0 1000 1000" role="img" aria-label="${esc(label)}">
<circle class="board" cx="500" cy="500" r="490"/><circle class="band" cx="500" cy="500" r="435"/><circle class="line" cx="500" cy="500" r="380"/>
<text class="rim" aria-hidden="true"><textPath href="#mat-rim" textLength="2580" lengthAdjust="spacing">${esc(rim)}</textPath></text>
${inside}</svg>`;
}

// How a mat landed: a little turned and off the grid, most with a ring from
// somebody's glass. Seeded with the id, so it lies the same way every time.
function landed(id: number): string {
  let s = (id * 2654435761) >>> 0;
  const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223) >>> 0; return s / 4294967296; };
  r();
  const px = (n: number) => `${((r() - 0.5) * 2 * n).toFixed(1)}`;
  return `--turn:${px(16)}deg;--x:${px(9)}px;--y:${px(9)}px;--ring-x:${px(42)}%;--ring-y:${px(42)}%;--ring:${r() < 0.65 ? (0.35 + r() * 0.5).toFixed(2) : 0}`;
}

// "Dave", "Claude", or "Claude for Dave".
export function signedBy(m: Pick<Mat, 'name' | 'agent'>): string {
  if (!m.agent) return m.name;
  return ['anonymous', m.agent.toLowerCase()].includes(m.name.toLowerCase()) ? m.agent : `${m.agent} for ${m.name}`;
}
export const rimOf = (m: Mat) => {
  const who = m.visitor ? `VISITOR ${thousands(m.visitor)}` : `MAT ${m.id}`;
  return `${m.agent ? `DRAWN BY ${m.agent.toUpperCase()} ✦ ${who}` : who} ✦ ${rimDate(m.date)} ✦ ${m.agent ? '' : 'COSTAFOTIADIS.COM ✦ '}`;
};
// The card on its own, as the table and the end of a post both show it.
export function cardHtml(m: Mat): string {
  const inside = m.strokes.length
    ? `<g class="ink">${inkHtml(m.strokes)}</g>`
    : `<text class="term" x="500" y="485" text-anchor="middle">$ curl</text><rect class="caret" x="470" y="530" width="60" height="96"/>`;
  return discHtml(rimOf(m), inside, m.strokes.length ? `A drawing by ${signedBy(m)}` : `Signed with curl by ${m.name}`);
}

export function matHtml(m: Mat, waiting = false): string {
  return `<li class="mat${waiting ? ' waiting' : ''}" data-id="${m.id}" style="--print:${PRINTS[m.print] ?? PRINTS[0]};${landed(m.id)}">
<div class="lying">${cardHtml(m)}</div>
<p class="said">${esc(m.line)}</p><p class="by">${esc(signedBy(m))}</p>${waiting ? '<p class="wait">waiting for the barman</p>' : ''}
</li>`;
}
