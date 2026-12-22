// Plays The Android Trail a few thousand times per strategy and prints how
// often it ends well, how it ends otherwise, and how long a trip is.
//   node scripts/trail/sim.ts [trips] [random|casual|careful|first]
import * as E from '../../src/lib/trail/engine.ts';
import { GOODS } from '../../src/lib/trail/data.ts';

const N = Number(process.argv[2] ?? 2000);
type Bot = { name: string; choose: (n: number) => number; care: number };
process.removeAllListeners('warning');
const bots: Bot[] = [
  { name: 'random   ', choose: (n) => Math.floor(Math.random() * n), care: 0 },
  { name: 'casual   ', choose: (n) => Math.floor(Math.random() * n), care: 1 },
  { name: 'careful  ', choose: (n) => Math.floor(Math.random() * n), care: 2 },
  { name: 'first opt', choose: () => 0, care: 0 },
];
const start = (s: E.State, care: number) => {
  const want = care === 0 ? { beers: 5, tests: 2, answers: 3, ram: 0 } : { beers: 6, tests: 3, answers: 3, ram: 1 };
  for (const g of GOODS) for (let i = 0; i < want[g.id]; i++) if (s.money - g.price > 100) E.buy(s, g.id, 1);
};
const shop = (s: E.State, care: number) => {
  if (!care) { if (E.ramShort(s) && s.money > 170 && Math.random() < 0.5) E.buy(s, 'ram', 1); while (s.beers < 80 && s.money > 100) E.buy(s, 'beers', 1); return; }
  while (E.ramShort(s) && s.money > 170) E.buy(s, 'ram', 1);
  while (s.beers < 120 && s.money > 170) E.buy(s, 'beers', 1);
  while (s.tests < 60 && s.money > 300) E.buy(s, 'tests', 1);
};
const manage = (s: E.State, care: number) => {
  if (!care) return;
  const m = E.morale(s);
  s.pace = m > 65 && s.debt < 45 ? 1 : 0;
  s.pub = s.beers > 40 ? 0 : 1;
  if (care > 1) {
    if (m < 45) { E.rest(s); }
    if (s.debt > 45) E.payOff(s);
    if (E.canHunt(s) && (s.beers < 30 || s.debt > 30)) E.hunted(s, 3 + Math.floor(Math.random() * 3), 0);
  }
};
for (const bot of bots.filter((b) => b.name.startsWith(process.argv[3] ?? ''))) for (const job of [0, 1, 2]) {
  let won = 0, screens = 0, months = 0; const ends: Record<string, number> = {}; let left = 0, total = 0; const evs: number[] = [];
  for (let i = 0; i < N; i++) {
    const s = E.newGame(job, ['Me', 'A', 'B', 'C', 'D'], (Math.random() * 2 ** 31) | 0);
    start(s, bot.care);
    if (!bot.care) { s.pace = Math.floor(Math.random() * 2) as 0; s.pub = Math.floor(Math.random() * 2) as 0; }
    let n = 0, stop: E.Stop | undefined, ev = 0;
    for (;;) {
      stop = E.due(s) ?? E.step(s);
      if (stop.kind === 'end') break;
      if (stop.kind !== 'go' && stop.kind !== 'grave') n++;
      if (stop.kind === 'event') {
        ev++;
        stop.g.fill(stop.ev.text);
        if (stop.ev.run) stop.ev.run(stop.g);
        else { const o = stop.ev.opts!.filter((x) => !x.if || x.if(s)); const t = o[bot.choose(o.length)].run(stop.g); if (/undefined|\{|NaN/.test(t)) throw new Error(stop.ev.id + t); }
      } else if (stop.kind === 'landmark') { if (stop.at.shop) shop(s, bot.care); manage(s, bot.care); }
      else if (stop.kind === 'river') {
        const ft = E.depth(s, stop.at, 0);
        const way = bot.care ? (ft < 2.6 ? 'ford' : s.money > E.ferryPrice(s, stop.at) + 200 ? 'ferry' : 'float') : (['ford', 'float', 'ferry', 'stay'] as const)[bot.choose(4)];
        E.cross(s, stop.at, way === 'ferry' && s.money < E.ferryPrice(s, stop.at) ? 'float' : way, ft);
      } else if (stop.kind === 'dry' && s.money > 100) manage(s, bot.care);
    }
    if (!Number.isFinite(s.money + s.debt + s.tests + s.beers)) throw new Error('NaN');
    screens += n; months += s.t; evs.push(ev);
    if (s.end!.won) { won++; left += E.alive(s).length; total += E.score(s).total; } else { const k = s.end!.line.startsWith('Ran') ? s.end!.line : 'everyone left'; ends[k] = (ends[k] ?? 0) + 1; }
  }
  console.log(bot.name, ['contractor', 'corporate ', 'junior    '][job], `won ${Math.round((won / N) * 100)}%`.padEnd(9), `left ${(left / (won || 1)).toFixed(1)}`, `score ${Math.round(total / (won || 1))}`, `screens ${(screens / N).toFixed(0)}`, `events ${(evs.reduce((a, b) => a + b, 0) / N).toFixed(0)}`, `until ${(2010 + months / N / 12).toFixed(1)}`, JSON.stringify(ends));
}
