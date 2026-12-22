// Is every post a fair game? The game (src/lib/drop/) builds its level from the
// words on the page, so a new post, a new component or a CSS change can make
// one nobody can finish. Two bots play every post, without drawing it: one that
// steers, and one that presses a key once and lets go.
//
//   npm run build && npm start            (in another terminal)
//   node scripts/drop-check.mjs [--host http://localhost:3000] [--w 1280,390]
//                               [--pages /a/,/b/] [--rest 0.25] [--port 9700]
//
// --rest is how often the steering bot looks where it is going: 0.25 s is
// somebody paying attention. It exits 1 when that bot does not get to the end
// of a post. "lead" is the least it was ahead of the collector, in pixels, and
// "idle" how far down the lazy one got.
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = { host: 'http://localhost:3000', w: '1280,390', pages: '', rest: '0.25', port: 9700 };
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i];
const posts = new URL('../src/content/posts/', import.meta.url);
const pages = opt.pages ? opt.pages.split(',') : readdirSync(posts).filter((f) => f.endsWith('.md'))
  .map((f) => `/${readFileSync(new URL(f, posts), 'utf8').match(/^slug:\s*["']?([^"'\n]+)/m)[1]}/`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page.
function bot(rest) {
  const { level, step, newRun } = window.drop, { words } = level;
  const COST = { word: 1, code: 4, link: 9, air: 0 };
  const go = (steers) => {
    const s = newRun(level), input = { left: false, right: true };
    let x = s.x, look = 0, lead = Infinity, sim = 0;
    while (!s.over && sim < 600) {
      sim += 1 / 120;
      if (s.started && !steers) input.right = false;
      if (s.started && steers) {
        if ((look -= 1 / 120) <= 0) {
          look = rest;
          const ahead = words.filter((w) => w.top > s.y + 2 && w.top < s.y + 230 && !s.broken.has(w));
          const beer = level.beers.find((b, i) => !s.beers.has(i) && b.y > s.y + 20 && b.y < s.y + 420);
          let least = Infinity;
          for (let c = level.left + 8; c < level.right - 6; c += 12) {
            let cost = Math.abs(c - s.x) / 130 + (beer && Math.abs(c - beer.x) < 22 ? -5 : 0);
            for (const w of ahead) if (w.x - 6 < c && w.x + w.w + 6 > c) cost += COST[w.kind];
            if (cost < least) { least = cost; x = c; }
          }
        }
        input.left = s.x > x + 8;
        input.right = s.x < x - 8;
      }
      step(level, s, input, innerHeight, () => {});
      if (s.started) lead = Math.min(lead, s.y - s.gc);
    }
    return { over: s.over ?? 'stuck', t: +s.t.toFixed(1), lead: Math.round(lead), beers: `${s.beers.size}/${level.beers.length}`, down: Math.round((100 * (s.y - level.start.y)) / (level.goal - level.start.y)) };
  };
  const idle = go(false), { down, ...r } = go(true);
  return { ...r, ...(r.over === 'win' ? {} : { down: `${down}%` }), idle: idle.over === 'win' ? 'won' : `${idle.down}%`, tall: Math.round(level.goal - level.start.y) };
}

async function job(w, port) {
  const profile = mkdtempSync(join(tmpdir(), 'drop-'));
  const browser = spawn('brave', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${w},800`, '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const rows = [];
  try {
    let page;
    for (let i = 0; i < 100 && !page; i++) {
      try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
      if (!page) await sleep(100);
    }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r, { once: true }));
    let id = 0;
    const waiting = new Map();
    let onLoad;
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); } else if (m.method === 'Page.loadEventFired') onLoad?.();
    });
    const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const run = async (expression) => {
      const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
      return result.result.value;
    };
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 600 });
    for (const path of pages) {
      const loaded = new Promise((r) => { onLoad = r; });
      await send('Page.navigate', { url: opt.host + path });
      await loaded;
      const r = await run(`(async () => {
        await document.fonts.ready;
        document.querySelector('.drop').click();
        for (let i = 0; i < 100 && !window.drop; i++) await new Promise((r) => setTimeout(r, 50));
        return (${bot})(${Number(opt.rest)});
      })()`).catch((e) => ({ over: `threw ${e.message}` }));
      rows.push({ w, path, ...r });
    }
    ws.close();
  } finally {
    browser.kill('SIGKILL');
    await sleep(200);
    rmSync(profile, { recursive: true, force: true });
  }
  return rows;
}

const rows = (await Promise.all(opt.w.split(',').map((w, i) => job(Number(w), Number(opt.port) + i)))).flat();
for (const { w, path, over, ...rest } of rows) console.log(`${String(w).padEnd(5)}${over.padEnd(10)} ${path.slice(0, 62).padEnd(63)}`, JSON.stringify(rest));
const lost = rows.filter((r) => r.over !== 'win');
console.log(`\n${rows.length - lost.length} of ${rows.length} finished, ${rows.filter((r) => r.idle === 'won').length} of them by doing nothing`);
process.exit(lost.length ? 1 : 0);
