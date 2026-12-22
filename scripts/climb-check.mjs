// Can every post be climbed? "Play this post" (src/lib/climb/) builds its level
// from the words on the page, so a new post, a new component or a CSS change
// can make a gap nobody can jump. A bot plays every post, without drawing it.
//
//   npm run build && npm start            (in another terminal)
//   node scripts/climb-check.mjs [--host http://localhost:3000] [--w 1280,390]
//                                [--pages /a/,/b/] [--rest 0.25] [--port 9700]
//
// --rest is how long the bot stands about after each landing: 0 is flawless
// play, 0.25 (the default) somebody getting the hang of it. "stuck" means a
// gap it could not get over with the collector switched off, and exits 1;
// "collected" only means it was too slow, "lead" is the least it was ahead by,
// and "stall" is the longest it went without getting any higher, and where.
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
  const { level, step, newRun } = window.climb, ps = level.platforms;
  const flight = (h) => (680 + Math.sqrt(Math.max(0, 680 * 680 - 4200 * h))) / 2100;
  const go = (chased) => {
    const s = newRun(level), input = { left: false, right: false, up: false, down: false };
    let target, x, wait = rest, lead = Infinity, top = s.y, since = 0, sim = 0, stall = 0, at = 0;
    // A jump it keeps missing is one to stop trying.
    const missed = new Map(), tired = (p) => (missed.get(p) ?? 0) * 25;
    const steer = (x, slack) => { input.left = s.x > x + slack; input.right = s.x < x - slack; };
    const aim = (p) => Math.max(p.x + Math.min(6, p.w / 2), Math.min(p.x + p.w - Math.min(6, p.w / 2), s.x));
    while (!s.over && sim < 900) {
      sim += 1 / 120;
      if (s.climbing) { input.up = true; input.left = input.right = false; }
      else if (s.on) {
        input.up = false;
        if (target && s.y > target.top + 4) missed.set(target, (missed.get(target) ?? 0) + 1);
        target = undefined;
        if ((wait -= 1 / 120) <= 0) {
          const wall = level.walls.find((w) => w.y + 4 < s.y && w.y + w.h > s.y - 80);
          const above = ps.filter((p) => p.top < s.y - 12 && p.top > s.y - 102);
          const near = above.filter((p) => Math.abs(aim(p) - s.x) < 190 * flight(s.y - p.top));
          target = near.sort((a, b) => a.top - (a.kind === 'link' ? 60 : 0) + tired(a) - b.top + (b.kind === 'link' ? 60 : 0) - tired(b) || Math.abs(aim(a) - s.x) - Math.abs(aim(b) - s.x))[0];
          if (wall && (!target || target.kind === 'edge' || wall.y < target.top)) {
            x = Math.max(wall.x + 12, Math.min(wall.x + wall.w - 12, s.x));
            target = undefined;
            steer(x, 4);
            input.up = Math.abs(x - s.x) < 8 || (Math.abs(x - s.x) < 150 && Math.abs(s.vx) > 260);
          } else if (target) { x = aim(target); steer(x, 3); input.up = true; }
          else {
            const next = above.sort((a, b) => Math.abs(aim(a) - s.x) - Math.abs(aim(b) - s.x))[0];
            // Too far from standing: walk at it and jump with a run-up.
            if (next) { x = aim(target = next); steer(x, 3); input.up = Math.abs(x - s.x) < 255 * flight(s.y - next.top) && Math.abs(s.vx) > 260; } else input.left = input.right = false;
          }
        } else input.left = input.right = false;
      } else {
        // Coming down short of it: the second jump, a fresh press of the key.
        input.up = !(s.spare && target && s.vy > 0 && s.y > target.top + 2 && input.up);
        steer(x ?? s.x, 3);
        wait = rest;
      }
      if (!chased) s.gc = 1e9;
      step(level, s, input, innerHeight, (e) => {
        if (e.type !== 'spring') return;
        // Thrown up by a link: steer for a picture, or anywhere but back onto it.
        const w = level.walls.find((w) => w.y + 4 < s.y && w.y + w.h > s.y - 200);
        target = undefined;
        x = w ? w.x + w.w / 2 : s.x + (s.x > (level.left + level.right) / 2 ? -110 : 110);
      });
      if (s.started) lead = Math.min(lead, s.gc - s.y);
      if (s.y < top - 5) { if (sim - since > stall) { stall = sim - since; at = Math.round(top); } top = s.y; since = sim; }
      if (!chased && sim - since > 12) return { over: 'stuck', y: Math.round(s.y), x: Math.round(s.x), on: s.on?.text ?? s.on?.kind, near: ps.filter((p) => p.top < s.y - 12).slice(-1)[0] };
    }
    return { over: s.over ?? 'timeout', t: +s.t.toFixed(1), lead: Math.round(lead), beers: `${s.beers.size}/${level.beers.length}`, tall: Math.round(level.start.y - level.goal), stall: `${stall.toFixed(1)}s at ${at}` };
  };
  const free = go(false);
  return free.over === 'win' ? { ...go(true), free: free.t, words: ps.length } : free;
}

async function job(w, port) {
  const profile = mkdtempSync(join(tmpdir(), 'climb-'));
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
        document.querySelector('.climb').click();
        for (let i = 0; i < 100 && !window.climb; i++) await new Promise((r) => setTimeout(r, 50));
        return (${bot})(${Math.max(0.03, Number(opt.rest))});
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
const bad = rows.filter((r) => !['win', 'collected'].includes(r.over));
const won = rows.filter((r) => r.over === 'win').length;
console.log(`\n${rows.length - bad.length} of ${rows.length} can be climbed, ${won} ahead of the collector`);
process.exit(bad.length ? 1 : 0);
