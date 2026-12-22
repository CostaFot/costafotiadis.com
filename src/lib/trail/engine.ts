// The Android Trail without a screen: the state, a month at a time, and the
// helpers the events use. The state is plain JSON (it is what a saved game
// is) and the dice are in it, so `scripts/trail/sim.ts` can play thousands of
// trips in Node to balance the numbers.
import {
  BOSSES, EXITS, GOODS, GRAVES, HIRES, ILLS, JOBS, LANDMARKS, PRAISE, RIVERS, TALK, WEATHER,
  type Ev, type Landmark, type River, type Text,
} from './data.ts';
import { EVENTS, FIXED } from './events.ts';

export interface Member { name: string; hp: number; since: number; gone?: { say: string; line: string; t: number } }
export interface State {
  v: number;
  rng: number;
  t: number; // months since January 2010
  job: number;
  party: Member[]; // the first one is you
  money: number;
  beers: number;
  tests: number;
  answers: number;
  tokens: boolean; // the answers are tokens now
  ram: number;
  debt: number;
  pace: 0 | 1 | 2;
  pub: 0 | 1 | 2;
  commits: number;
  seen: string[]; // events that have happened, landmarks and graves passed
  last: Record<string, number>; // month an event last happened
  over: string[]; // rivers crossed
  stayed: string[]; // rivers not crossed
  posts: string[]; // posts met on the way
  hunted: number; // month of the last bug hunt
  heard: number[]; // lines of TALK already said
  quiet: number; // months since something happened
  end?: End;
}
export interface End { won: boolean; say: string; line: string; t: number }

export const LAST = 203; // December 2026
export const PACES = ['Sustainable', 'Two-week sprints', 'Crunch'];
export const PUBS = ['Every Friday', 'Once a month', 'Dry January, all year'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const yearOf = (t: number) => 2010 + t / 12;
export const date = (t: number) => `${MONTHS[t % 12]} ${2010 + Math.floor(t / 12)}`;
const monthAt = (y: number) => Math.round((y - 2010) * 12);
const clamp = (n: number, a = 0, b = 100) => Math.min(b, Math.max(a, n));

export function rand(s: State): number { // mulberry32, its state in the save
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(s: State, list: readonly T[]): T => list[Math.floor(rand(s) * list.length)];

export function newGame(job: number, names: string[], seed: number): State {
  const used = new Set<string>(); // the events tell people apart by name
  names = names.map((n) => { while (used.has(n)) n += ' 2'; used.add(n); return n; });
  return {
    v: 1, rng: seed | 0, t: 0, job, party: names.map((name) => ({ name, hp: 88, since: 2010 })),
    money: JOBS[job].money, beers: 0, tests: 0, answers: 0, tokens: false, ram: 4, debt: 0, pace: 0, pub: 0,
    commits: 0, seen: [], last: {}, over: [], stayed: [], posts: [], hunted: -99, heard: [], quiet: 0,
  };
}

export const alive = (s: State) => s.party.filter((m) => !m.gone);
export const morale = (s: State) => { const a = alive(s); return a.length ? a.reduce((n, m) => n + m.hp, 0) / a.length : 0; };
export const moraleWord = (s: State) => { const m = morale(s); return m > 72 ? 'good' : m > 48 ? 'fair' : m > 24 ? 'poor' : 'awful'; };
export const weather = (s: State) => WEATHER.find((w) => yearOf(s.t) < w.to)!;
const ramNeed = (s: State) => { const y = yearOf(s.t); return y < 2014.9 ? 4 : y < 2017.5 ? 8 : y < 2020.5 ? 16 : y < 2024 ? 32 : 48; };
export const ramShort = (s: State) => (s.ram >= ramNeed(s) ? 0 : Math.ceil(Math.log2(ramNeed(s) / s.ram)));
export const answersName = (s: State) => (s.tokens ? 'Tokens' : 'Stack Overflow answers');

// ------------------------------------------------------------- what events use

export class G {
  s: State;
  x = '';
  hire = '';
  boss: string;
  constructor(s: State) {
    this.s = s;
    this.boss = pick(s, BOSSES);
    const taken = new Set(s.party.map((m) => m.name));
    this.hire = pick(s, HIRES.filter((n) => !taken.has(n)).length ? HIRES.filter((n) => !taken.has(n)) : HIRES);
  }
  get year() { return yearOf(this.s.t); }
  get me() { return this.s.party[0].name; }
  pick<T>(list: readonly T[]) { return pick(this.s, list); }
  odds(p: number) { return rand(this.s) < p; }
  other(): string { const o = alive(this.s).filter((m) => m !== this.s.party[0]); return o.length ? pick(this.s, o).name : ''; }
  money(n: number) { this.s.money += n; }
  beers(n: number) { this.s.beers = Math.max(0, this.s.beers + n); }
  tests(n: number) { this.s.tests = clamp(this.s.tests + n); }
  debt(n: number) { this.s.debt = clamp(this.s.debt + n); }
  answers(n: number) { this.s.answers = Math.max(0, this.s.answers + n); }
  hp(n: number) { for (const m of alive(this.s)) m.hp = clamp(m.hp + n, 1); }
  hit(name: string, n: number) { const m = this.s.party.find((p) => p.name === name && !p.gone); if (m) m.hp = clamp(m.hp - n, 0); }
  short() { return ramShort(this.s) > 0; }
  toTokens() { this.s.tokens = true; }
  leave(name: string, say: string, line: string) { const m = this.s.party.find((p) => p.name === name && !p.gone); if (m) { m.gone = { say, line, t: this.s.t }; m.hp = 0; } }
  join() { const i = this.s.party.findIndex((m) => m.gone); if (i > 0) this.s.party[i] = { name: this.hire, hp: 85, since: Math.floor(this.year) }; }
  months(n: number) { for (let i = 0; i < n; i++) upkeep(this.s, true); }
  fill(t: Text): string {
    return (typeof t === 'string' ? t : t(this)).replaceAll('{x}', this.x).replaceAll('{boss}', this.boss).replaceAll('{hire}', this.hire);
  }
}

// ------------------------------------------------------------------- one month

// Beers, rot and nerves. Standing still costs all of it and earns nothing.
function upkeep(s: State, still: boolean) {
  if (s.t >= LAST) return;
  const team = alive(s);
  const w = weather(s);
  const want = [4, 1.6, 0][s.pub] * team.length;
  const dry = want > s.beers;
  s.beers = Math.max(0, Math.round((s.beers - want) * 10) / 10);
  const pub = dry ? -1.1 : [1.1, 0.35, -0.7][s.pub];
  const pace = still ? 0.6 : [0.5, -0.5, -2.6][s.pace];
  // The ones who are left have seen worse.
  const debt = s.debt > 75 ? -1 : s.debt > 50 ? -0.4 : 0;
  const tired = (yearOf(s.t) - 2010) * 0.05; // it is a long way
  for (const m of team) m.hp = clamp(m.hp + pub + pace + debt + w.hp - Math.min(2, ramShort(s)) * 0.35 - tired + (5 - team.length) * 0.3 + (rand(s) - 0.5) * 5, 0);
  s.tests = clamp(s.tests - (still ? 0.1 : [0.25, 0.55, 1.1][s.pace]));
  if (!still) s.debt = clamp(s.debt + [0.4, 0.75, 1.4][s.pace] + s.stayed.length * 0.09 - s.tests * 0.0035);
  s.t++;
}

function earn(s: State) {
  const n = alive(s).length;
  const share = 0.3 + 0.7 * (n / 5);
  s.money += Math.round([12, 20, 32][s.pace] * share * weather(s).pay * (1 - s.debt / 250));
  s.commits += Math.round([22, 34, 50][s.pace] * share * (0.7 + morale(s) / 250) * (1 - s.debt / 200));
}

export type Stop =
  | { kind: 'go' }
  | { kind: 'event'; ev: Ev; g: G }
  | { kind: 'landmark'; at: Landmark }
  | { kind: 'river'; at: River }
  | { kind: 'grave'; at: (typeof GRAVES)[number] }
  | { kind: 'ill'; say: string }
  | { kind: 'gone'; m: Member }
  | { kind: 'praise'; say: string }
  | { kind: 'dry' }
  | { kind: 'end' };

const ROAD: { at: number; id: string; stop: (s: State) => Stop }[] = [
  ...LANDMARKS.map((l) => ({ at: monthAt(l.at), id: l.id, stop: (): Stop => ({ kind: 'landmark', at: l }) })),
  ...RIVERS.map((r) => ({ at: monthAt(r.at), id: `river-${r.id}`, stop: (): Stop => ({ kind: 'river', at: r }) })),
  ...FIXED.map((e) => ({ at: monthAt(e.at), id: e.id, stop: (s: State): Stop => startEvent(s, e) })),
  ...GRAVES.map((g) => ({ at: monthAt(g.at), id: `grave-${g.name}`, stop: (): Stop => ({ kind: 'grave', at: g }) })),
].sort((a, b) => a.at - b.at);

// Where the next stop with a name is, for the status panel and the horizon.
export const ahead = (s: State) => ROAD.map((d) => ({ ...d, what: LANDMARKS.find((l) => l.id === d.id) ?? RIVERS.find((r) => `river-${r.id}` === d.id) }))
  .find((d) => d.what && !s.seen.includes(d.id));

// Everything due at or before now, in the order of its date.
export function due(s: State): Stop | undefined {
  const goneNow = settle(s);
  if (s.end) return { kind: 'end' };
  if (goneNow) return { kind: 'gone', m: goneNow };
  const next = ROAD.find((d) => d.at <= s.t && !s.seen.includes(d.id));
  if (!next) return undefined;
  s.seen.push(next.id);
  return next.stop(s);
}

// One month on the road. Call `due` first; this rolls for what isn't on the map.
export function step(s: State): Stop {
  const wasDry = s.beers <= 0;
  earn(s);
  upkeep(s, false);
  const d = due(s);
  if (d) { if (d.kind !== 'grave') s.quiet = 0; return d; }
  if (s.t >= LAST) return finish(s);
  s.quiet++;
  if (!wasDry && s.beers <= 0 && s.pub < 2) { s.quiet = 0; return { kind: 'dry' }; }
  const r = rand(s);
  const p = Math.min(0.6, 0.06 * s.quiet + 0.03);
  if (r < p) {
    s.quiet = 0;
    const kind = rand(s);
    if (kind < 0.17) return ill(s);
    if (kind < 0.25) return praise(s);
    return event(s) ?? { kind: 'go' };
  }
  return { kind: 'go' };
}

const inYear = (s: State, x: { from: number; to: number }) => yearOf(s.t) >= x.from && yearOf(s.t) < x.to;

function event(s: State): Stop | undefined {
  const o = alive(s).length > 1;
  const list = EVENTS.filter((e) => inYear(s, e) && (!e.who || o) && (!e.if || e.if(s))
    && (s.last[e.id] === undefined || (e.again !== undefined && s.t - s.last[e.id] >= e.again)));
  if (!list.length) return undefined;
  // One that is about to run out of time, or hasn't been seen, goes first.
  const weight = (e: Ev) => (e.w ?? 1) * (s.last[e.id] === undefined ? 1 : 0.45);
  let n = rand(s) * list.reduce((a, e) => a + weight(e), 0);
  const ev = list.find((e) => (n -= weight(e)) < 0) ?? list[0];
  return startEvent(s, ev);
}

export function startEvent(s: State, ev: Ev): Stop {
  s.last[ev.id] = s.t;
  if (!s.seen.includes(ev.id)) s.seen.push(ev.id);
  if (ev.post && !s.posts.includes(ev.post)) s.posts.push(ev.post);
  const g = new G(s);
  if (ev.who) g.x = g.other();
  return { kind: 'event', ev, g };
}

function ill(s: State): Stop {
  const list = ILLS.filter((i) => inYear(s, i) && !s.seen.includes(i.say));
  const m = pick(s, alive(s));
  if (!list.length) return { kind: 'go' };
  const i = pick(s, list);
  s.seen.push(i.say);
  m.hp = clamp(m.hp - i.d, 0);
  return { kind: 'ill', say: i.say.replaceAll('{x}', m.name) };
}

function praise(s: State): Stop {
  const list = PRAISE.filter((p) => inYear(s, p) && !s.seen.includes(p.say));
  if (!list.length) return { kind: 'go' };
  const p = pick(s, list);
  s.seen.push(p.say);
  p.run(new G(s));
  return { kind: 'praise', say: p.say };
}

// Who has had enough, and whether that is the end of it. You go last.
function settle(s: State): Member | undefined {
  if (s.end) return undefined;
  const done = (say: string, line: string) => { s.end = { won: false, say, line, t: s.t }; };
  const y = yearOf(s.t);
  if (s.debt >= 100) {
    const to = y < 2014 ? 'PhoneGap' : y < 2018 ? 'React Native' : y < 2025 ? 'Flutter' : 'one weekend, with an agent';
    done(`The codebase has collapsed. The torch will be rewritten in ${to}. You are not invited.`, 'Ran out of codebase.');
    return undefined;
  }
  if (s.money < 0) {
    done(`The money has run out. The company is ${y < 2017 ? 'pivoting to a smart watch' : y < 2019 ? 'pivoting to blockchain' : y < 2022.9 ? 'pivoting to groceries in ten minutes' : 'an AI company now'}.`, 'Ran out of runway.');
    return undefined;
  }
  const others = s.party.slice(1);
  const out = others.find((m) => !m.gone && m.hp <= 0);
  if (out) {
    const list = EXITS.filter((e) => inYear(s, e) && !s.seen.includes(e.say));
    const e = pick(s, list.length ? list : EXITS.filter((x) => inYear(s, x)));
    s.seen.push(e.say);
    out.gone = { say: e.say.replaceAll('{x}', out.name), line: e.line, t: s.t };
    out.hp = 0;
    return out;
  }
  if (s.party[0].hp <= 0) {
    if (others.some((m) => !m.gone)) { s.party[0].hp = 12; return undefined; }
    const e = pick(s, EXITS.filter((x) => inYear(s, x)));
    done(e.say.replaceAll('{x}', s.party[0].name), e.line);
  }
  return undefined;
}

function finish(s: State): Stop {
  s.end = { won: true, say: 'You have reached Acceptance.', line: '', t: s.t };
  return { kind: 'end' };
}

// -------------------------------------------------------------------- choices

// What a choice cost, as the screen shows it.
export function deltas(before: State, s: State): string[] {
  const out: string[] = [];
  const say = (n: number, one: string, many = one) => { const r = Math.round(n); if (r) out.push(`${r > 0 ? '+' : '−'}${Math.abs(r)} ${Math.abs(r) === 1 ? one : many}`); };
  const months = s.t - before.t;
  if (months) out.push(months === 1 ? 'a month lost' : `${months} months lost`);
  const cash = Math.round(s.money - before.money);
  if (cash) out.push(`${cash > 0 ? '+' : '−'}£${Math.abs(cash)}`);
  say(s.beers - before.beers, 'beer', 'beers');
  if (Math.round(s.tests) !== Math.round(before.tests)) out.push(`tests ${s.tests > before.tests ? '+' : '−'}${Math.abs(Math.round(s.tests - before.tests))}%`);
  const d = Math.round(s.debt - before.debt);
  if (d) out.push(`tech debt ${d > 0 ? '+' : '−'}${Math.abs(d)}`);
  const same = s.party.filter((m, i) => !m.gone && before.party[i].name === m.name && !before.party[i].gone);
  const diffs = same.map((m) => ({ m, d: Math.round(m.hp - before.party.find((b) => b.name === m.name)!.hp) }));
  const big = diffs.filter((x) => Math.abs(x.d) >= 12);
  if (big.length === 1 && diffs.length > 1) out.push(`${big[0].m.name} ${big[0].d > 0 ? '+' : '−'}${Math.abs(big[0].d)} morale`);
  else if (diffs.length) { const avg = Math.round(diffs.reduce((n, x) => n + x.d, 0) / diffs.length); if (avg) out.push(`morale ${avg > 0 ? '+' : '−'}${Math.abs(avg)}`); }
  return out;
}

export const buy = (s: State, id: string, n: number) => {
  const good = GOODS.find((x) => x.id === id)!;
  s.money -= good.price * n;
  const k = good.id;
  s[k] += good.step * n;
  if (k === 'tests') s.tests = clamp(s.tests);
};

export function rest(s: State) { new G(s).hp(9); upkeep(s, true); }
export function payOff(s: State) { const g = new G(s); g.debt(-9); g.tests(4); g.hp(-1); upkeep(s, true); }

export function talk(s: State): (typeof TALK)[number] {
  let list = TALK.filter((l, i) => inYear(s, l) && !s.heard.includes(i));
  if (!list.length) { s.heard = []; list = TALK.filter((l) => inYear(s, l)); }
  const l = pick(s, list);
  s.heard.push(TALK.indexOf(l));
  return l;
}

export const canHunt = (s: State) => s.t - s.hunted >= 5;
// The bug hunt: what was hit, and how much of it gets through code review.
export function hunted(s: State, bugs: number, features: number) {
  const kept = Math.min(bugs, 5);
  s.hunted = s.t;
  const g = new G(s);
  g.debt(-kept * 1.6);
  g.beers(kept * 6);
  g.money(-features * 40);
  if (kept) g.hp(2);
  upkeep(s, true);
  return kept;
}

// --------------------------------------------------------------------- rivers

export const depth = (s: State, r: River, waited: number) => Math.max(0.8, Math.round((r.feet + s.debt / 16 - 1.6 - waited * 0.7) * 10) / 10);
export const ferryPrice = (s: State, r: River) => Math.round((110 + r.feet * 25 + s.debt) / 10) * 10;
export type Way = 'ford' | 'float' | 'ferry' | 'stay';
export interface Crossing { ok: boolean; say: string; lost: string[] }

export function cross(s: State, r: River, way: Way, ft: number): Crossing {
  const g = new G(s);
  if (r.post && !s.posts.includes(r.post)) s.posts.push(r.post);
  if (way === 'stay') {
    s.stayed.push(r.id);
    if (r.id === 'agents') g.hp(12); else g.debt(8);
    return { ok: true, say: r.stayed, lost: [] };
  }
  s.over.push(r.id);
  if (way === 'ferry') {
    g.money(-ferryPrice(s, r)); g.debt(-8); upkeep(s, true);
    return { ok: true, say: r.ferried, lost: [] };
  }
  const p = way === 'ford' ? 1.3 - ft * 0.2 + s.tests / 600 : 0.84 - ft * 0.04 + s.tests / 400;
  if (g.odds(p)) {
    if (way === 'ford') { g.debt(-16); g.hp(4); } else g.debt(2);
    return { ok: true, say: way === 'ford' ? r.forded : r.floated, lost: [] };
  }
  const lost: string[] = [];
  const bad = way === 'ford' ? 1 : 0.6;
  const tests = Math.round(s.tests * 0.5 * bad), beers = Math.round(s.beers * 0.5 * bad), cash = Math.round(Math.min(s.money * 0.25, 160) * bad);
  if (tests) { g.tests(-tests); lost.push(`${tests}% test coverage`); }
  if (beers) { g.beers(-beers); lost.push(`${beers} beers`); }
  if (cash) { g.money(-cash); lost.push(`£${cash}`); }
  g.debt(way === 'ford' ? 3 : 5); g.hp(-9 * bad);
  const n = g.other();
  if (n && g.odds(0.42 * bad)) { g.leave(n, `${n} ${r.lost}.`, `Lost at ${r.name}.`); lost.push(`${n} (${r.lost})`); }
  return { ok: false, say: '', lost };
}

// ---------------------------------------------------------------------- score

export function score(s: State) {
  const team = alive(s);
  const health = { good: 500, fair: 400, poor: 300, awful: 200 }[moraleWord(s)];
  const mult = JOBS[s.job].mult;
  const rows = [
    { what: `${team.length} ${team.length === 1 ? 'developer' : 'developers'} in ${moraleWord(s)} spirits`, pts: s.end?.won ? team.length * health : 0 },
    { what: `${s.commits.toLocaleString('en-GB')} commits`, pts: Math.round(s.commits / 10) },
    { what: `${Math.round(s.tests)}% test coverage`, pts: Math.round(s.tests) * 6 },
    { what: `${Math.round(s.beers)} beers`, pts: Math.min(300, Math.round(s.beers)) },
    { what: `£${Math.max(0, Math.round(s.money)).toLocaleString('en-GB')}`, pts: Math.max(0, Math.min(600, Math.round(s.money / 5))) },
    { what: `A codebase you ${s.debt < 25 ? 'would show somebody' : s.debt < 60 ? 'can explain' : 'don’t talk about'}`, pts: Math.round((100 - s.debt) * 6) },
  ];
  const sum = rows.reduce((n, r) => n + r.pts, 0);
  return { rows, sum, mult, total: sum * mult };
}
