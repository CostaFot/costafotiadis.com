// The guestbook in the browser: the biro on the blank mat, signing, and the
// live refresh of the table. What a mat looks like is src/lib/mats.ts.
import { INKS, LIMITS, PAGE, PRINTS, type Mat, inkHtml, matHtml, pathOf, readDrawing, thousands } from './mats';

const MINE = 'mats:mine'; // mats signed here that are held until Costa has looked at them
const KEEP_DAYS = 30;
const SORRY: Record<string, string> = {
  line: 'Say something first. One line will do.',
  blank: 'The mat is blank. Draw something, or leave an X.',
  strokes: 'The barman cannot read that one. Wipe it and try again.',
  enough: 'That is enough mats for one evening. Come back later.',
  full: 'No room at the bar right now. Try again later.',
};

function remembered(): (Mat & { at: number })[] {
  try {
    const all = JSON.parse(localStorage.getItem(MINE) || '[]');
    return Array.isArray(all) ? all.filter((m) => Date.now() - m.at < KEEP_DAYS * 86_400_000) : [];
  } catch { return []; }
}
function remember(mats: (Mat & { at: number })[]) {
  try { mats.length ? localStorage.setItem(MINE, JSON.stringify(mats)) : localStorage.removeItem(MINE); } catch {}
}

// Ramer-Douglas-Peucker: drop the points a straight line already covers.
function simplify(p: number[], slack: number): number[] {
  const n = p.length / 2;
  if (n < 3) return p;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const todo = [[0, n - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!;
    const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay;
    const len = Math.hypot(dx, dy);
    let far = 0, at = 0;
    for (let i = a + 1; i < b; i++) {
      const x = p[2 * i] - ax, y = p[2 * i + 1] - ay;
      const d = len ? Math.abs(x * dy - y * dx) / len : Math.hypot(x, y);
      if (d > far) { far = d; at = i; }
    }
    if (far > slack) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i >> 1]);
}

export function openTheTable(pub: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(sel: string) => pub.querySelector<T>(sel)!;
  const api = pub.dataset.api!;
  const table = $('#mats');
  const signing = $('#signing');
  const blank = $('#blank');
  const disc = $<SVGSVGElement>('#blank .disc');
  const ink = $<SVGGElement>('#blank .ink');
  const rim = $('#blank .rim textPath');
  const status = $('#status');
  const form = $<HTMLFormElement>('#receipt');
  const [undo, wipe, cross, put] = ['#undo', '#wipe', '#cross', '.put'].map((s) => $<HTMLButtonElement>(s));
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  let strokes: number[][] = [];
  let current: { pointer: number; stroke: number[]; path: SVGPathElement } | null = null;
  let colour = 0;
  let print = 0;
  let sending = false;
  let agent = ''; // whose drawing it is, when it came in on a link
  let yours = rim.textContent!; // what the rim says otherwise
  const say = (text: string) => { status.textContent = text; };
  const points = () => strokes.reduce((n, s) => n + (s.length - 1) / 2, 0);

  function deal() {
    strokes = [];
    print = Math.floor(Math.random() * PRINTS.length);
    blank.style.setProperty('--print', PRINTS[print]);
    redraw();
  }
  function redraw() {
    ink.innerHTML = inkHtml(strokes);
    undo.disabled = wipe.disabled = !strokes.length;
    signing.classList.toggle('inked', strokes.length > 0);
  }

  // --- the biro
  const where = (e: PointerEvent) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(disc.getScreenCTM()!.inverse());
    return [p.x, p.y].map((v) => Math.max(0, Math.min(1000, Math.round(v))));
  };
  disc.addEventListener('pointerdown', (e) => {
    if (e.button || current || sending) return;
    if (strokes.length >= LIMITS.strokes || points() >= LIMITS.points) { say('The biro has run out. Undo something, or call it done.'); return; }
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur?.();
    disc.setPointerCapture(e.pointerId);
    const stroke = [colour, ...where(e)];
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('stroke', INKS[colour].colour);
    path.setAttribute('d', pathOf(stroke));
    ink.append(path);
    signing.classList.add('inked');
    current = { pointer: e.pointerId, stroke, path };
  });
  disc.addEventListener('pointermove', (e) => {
    if (e.pointerId !== current?.pointer) return;
    const { stroke, path } = current;
    const seen = e.getCoalescedEvents?.() ?? [];
    for (const ev of seen.length ? seen : [e]) {
      const [x, y] = where(ev);
      if (Math.hypot(x - stroke[stroke.length - 2], y - stroke[stroke.length - 1]) >= 5) stroke.push(x, y);
    }
    path.setAttribute('d', pathOf(stroke));
  });
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== current?.pointer) return;
    const [c, ...p] = current.stroke;
    current = null;
    const room = Math.max(1, LIMITS.points - points());
    strokes.push([c, ...simplify(p, 1.6).slice(0, room * 2)]);
    redraw();
  };
  disc.addEventListener('pointerup', lift);
  disc.addEventListener('pointercancel', lift);

  pub.querySelectorAll<HTMLInputElement>('.pen input').forEach((radio) => {
    const pick = () => { colour = +radio.value; pub.style.setProperty('--pen', INKS[colour].colour); };
    radio.addEventListener('change', pick);
    if (radio.checked) pick(); // a reload keeps the last radio picked
  });
  undo.addEventListener('click', () => { strokes.pop(); redraw(); });
  wipe.addEventListener('click', () => { strokes = []; agent = ''; rim.textContent = yours; redraw(); });
  // The old way to sign for anyone who cannot (or will not) draw.
  cross.addEventListener('click', () => {
    if (sending || strokes.length + 2 > LIMITS.strokes) return;
    const near = (...p: number[]) => p.map((v) => Math.round(v + (Math.random() - 0.5) * 45)); // whole numbers: claps-api takes nothing else
    strokes.push([colour, ...near(345, 330, 485, 500, 660, 680)], [colour, ...near(665, 335, 510, 505, 340, 670)]);
    redraw();
  });

  $('#ask').addEventListener('click', async () => {
    const note = $('#note');
    note.hidden = false;
    let copied = true;
    try { await navigator.clipboard.writeText(note.querySelector('pre')!.textContent!); } catch { copied = false; }
    $('#copied').textContent = copied ? 'Copied. Paste it to your agent:' : 'Copy this and give it to your agent:';
    note.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
  });

  // --- the table
  const ids = () => [...table.querySelectorAll<HTMLElement>('.mat:not(.waiting)')].map((el) => +el.dataset.id!);
  type Table = { mats: Mat[]; total: number; agents: number };
  function lay({ mats, total, agents }: Table) {
    const up = new Set(mats.map((m) => m.id));
    const waiting = remembered().filter((m) => !up.has(m.id));
    remember(waiting);
    const same = ids().join() === mats.map((m) => m.id).join();
    table.querySelectorAll('.waiting').forEach((el) => el.remove());
    if (!same) table.innerHTML = mats.map((m) => matHtml(m)).join('');
    table.insertAdjacentHTML('afterbegin', waiting.sort((a, b) => b.id - a.id).map((m) => matHtml(m, true)).join(''));
    count(total);
    score(total - agents, agents);
  }
  function score(humans: number, agents: number) {
    $('#humans').textContent = thousands(humans);
    $('#agents').textContent = thousands(agents);
  }
  function count(total: number) {
    $('#empty').hidden = !!table.children.length;
    $('#more').hidden = ids().length >= total;
  }
  const fetchMats = async (query: string): Promise<Table> => {
    const res = await fetch(`${api}/mats?limit=${PAGE}${query}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  };
  const mine = remembered();
  if (mine.length) { table.insertAdjacentHTML('afterbegin', mine.sort((a, b) => b.id - a.id).map((m) => matHtml(m, true)).join('')); $('#empty').hidden = true; }
  fetchMats('').then(lay).catch(() => { /* the snapshot stands */ });
  $('#more button').addEventListener('click', async (e) => {
    const button = e.currentTarget as HTMLButtonElement;
    button.disabled = true;
    try {
      const { mats, total } = await fetchMats(`&before=${Math.min(...ids())}`);
      table.insertAdjacentHTML('beforeend', mats.map((m) => matHtml(m)).join(''));
      count(mats.length ? total : 0);
    } catch { /* leave the button; they can press it again */ }
    button.disabled = false;
  });

  // The rim of the blank one carries the number it will be signed with, give or take whoever else is here.
  fetch(pub.dataset.counter!, { signal: AbortSignal.timeout(8000) })
    .then((r) => r.text())
    .then((svg) => {
      const n = /Visitor counter: (\d+)/.exec(svg)?.[1];
      if (n) yours = `YOU ARE VISITOR ${thousands(+n)} ✦ THIS ONE IS YOURS ✦ `;
      if (!agent) rim.textContent = yours;
    })
    .catch(() => {});

  // --- signing
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    const field = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value.trim();
    if (!field('line')) { say(SORRY.line); return; }
    if (!strokes.length) { say(SORRY.blank); return; }
    sending = put.disabled = true;
    say('Taking it to the bar…');
    try {
      const res = await fetch(`${api}/mats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: field('name'), line: field('line'), link: field('link'), agent, strokes, print }),
        signal: AbortSignal.timeout(15000),
      });
      const mat = await res.json().catch(() => ({}));
      if (!res.ok) { say(SORRY[mat.error] ?? 'Bar is closed 🫠 Your mat is still here, try again in a bit.'); return; }
      if (mat.held) remember([...remembered(), { ...mat, at: Date.now() }]);
      const from = disc.getBoundingClientRect();
      table.insertAdjacentHTML('afterbegin', matHtml(mat, mat.held));
      $('#empty').hidden = true;
      (form.elements.namedItem('line') as HTMLInputElement).value = '';
      history.replaceState(null, '');
      agent = '';
      rim.textContent = yours;
      signing.classList.remove('drawing');
      deal();
      say('Cheers 🍺'); // a held mat says so itself, on its tag
      if (!mat.held) fetchMats('').then((t) => score(t.total - t.agents, t.agents)).catch(() => {});
      land(table.firstElementChild as HTMLElement, from);
    } catch {
      say('Bar is closed 🫠 Your mat is still here, try again in a bit.');
    } finally {
      sending = put.disabled = false;
    }
  });
  // From the signer's hand to its place on the table.
  function land(li: HTMLElement, from: DOMRect) {
    li.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
    if (still.matches) return;
    const lying = li.querySelector<HTMLElement>('.lying')!;
    const to = lying.getBoundingClientRect();
    const dx = from.x + from.width / 2 - to.x - to.width / 2, dy = from.y + from.height / 2 - to.y - to.height / 2;
    const rest = getComputedStyle(lying).transform;
    li.style.position = 'relative';
    li.style.zIndex = '5';
    lying.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) rotate(-4deg) scale(${from.width / to.width})`, easing: 'cubic-bezier(.5,0,.7,1)' },
        { transform: `${rest} scale(1.18)`, offset: 0.75, easing: 'ease-in' },
        { transform: `${rest} scale(0.97)`, offset: 0.9 },
        { transform: rest },
      ],
      { duration: 850 },
    ).finished.finally(() => { li.style.position = li.style.zIndex = ''; });
  }

  deal();
  signing.hidden = false;

  // A mat an agent drew, off the link it gave its person (see the page's inline script).
  const sent = new URLSearchParams(history.state?.mat || '');
  const drawing = readDrawing(sent.get('draw') || '');
  if (sent.has('draw') && !drawing) say('That link has a drawing on it the barman cannot read. Ask your agent for another go.');
  if (sent.size) {
    for (const name of ['name', 'line'] as const) (form.elements.namedItem(name) as HTMLInputElement).value = (sent.get(name) || '').slice(0, LIMITS[name]);
  }
  if (drawing) {
    agent = (sent.get('agent') || 'an agent').trim().slice(0, LIMITS.agent);
    strokes = drawing;
    redraw();
    rim.textContent = `DRAWN BY ${agent.toUpperCase()} ✦ FOR YOU ✦ `;
    signing.classList.add('drawing');
    say(`${agent} drew you this one. Put it on the table if you like it.`);
  }
}
