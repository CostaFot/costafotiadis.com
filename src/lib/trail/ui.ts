// The Android Trail on a page: the screen on top, the white status panel, the
// words and the numbered menu. engine.ts knows the rules, art.ts draws, and
// this decides what is on screen. The keyboard works the way it used to:
// numbers choose, the space bar goes on.
import * as A from './art.ts';
import * as E from './engine.ts';
import { GOODS, JOBS, JOB_HELP, NAMES, type Ev, type Landmark, type River } from './data.ts';
import GLYPHS from './glyphs.json';
import { fx, hush, sound, tune } from './sound.ts';

type Item = { label: string; run: () => void; note?: string; off?: boolean };
type Scene = (p: A.Pix, t: number, dt: number) => void;
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const gbp = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`;
const store = {
  get<T>(k: string): T | undefined { try { return JSON.parse(localStorage.getItem(`trail:${k}`) ?? 'null') ?? undefined; } catch { return undefined; } },
  set(k: string, v: unknown) { try { if (v === undefined) localStorage.removeItem(`trail:${k}`); else localStorage.setItem(`trail:${k}`, JSON.stringify(v)); } catch { /* private window */ } },
};

export function play() {
  const root = $('#trail'), canvas = $<HTMLCanvasElement>('#trail-screen'), panel = $('#trail-status'), say = $('#trail-say'), menu = $('#trail-menu'), mute = $<HTMLButtonElement>('#trail-sound');
  const ctx = canvas.getContext('2d')!;
  const posts: Record<string, string> = JSON.parse($('#trail-posts').textContent!);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pix = new A.Pix();

  let s: E.State = E.newGame(1, ['You', 'A', 'B', 'C', 'D'], 1);
  let scene: Scene = (p, t) => A.title(p, t);
  let items: Item[] = [];
  let off = 0; // how far the wagon has rolled, in pixels
  let shown = 0; // when this screen came up, so a held space bar doesn't skip the next one
  let byKey = false;
  type Grave = { t: number; name: string; years: string; line: string };
  let mine = store.get<Grave>('grave');

  const rig = (): A.Rig => ({
    pull: s.over.includes('agents') ? 'robots' : s.over.includes('studio') ? 'elephants' : 'ants',
    people: s.party.map((m) => !m.gone),
    orange: s.seen.includes('acquired'),
  });

  // ------------------------------------------------------------------ the frame

  let last = 0, clock = 0, visible = true, speed = 1;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    if (now - last < 30) return; // thirty a second is plenty for this
    last = now;
    if (!visible) return;
    clock += dt;
    scene(pix, calm.matches && !hunting ? 1 : clock, dt * speed);
    pix.blit(ctx);
  };
  requestAnimationFrame(frame);

  // --------------------------------------------------------------- words and menu

  const para = (t: string, cls = '') => el('p', cls, t);
  function show(words: (string | Node)[], list: Item[], o: { status?: boolean; label?: string } = {}) {
    say.replaceChildren(...words.map((w) => (typeof w === 'string' ? para(w) : w)));
    items = list;
    const lone = list.length === 1;
    menu.replaceChildren(...list.map((it, i) => {
      const b = el('button', lone ? 'go' : '');
      b.type = 'button';
      b.disabled = !!it.off;
      if (!lone) b.append(el('span', 'n', `${i + 1}.`));
      const l = el('span', '', it.label);
      if (it.note) l.append(el('small', '', it.note));
      b.append(l);
      if (lone) b.append(el('kbd', '', 'space'));
      b.addEventListener('click', () => choose(i));
      return b;
    }));
    menu.className = `menu${lone ? ' lone' : ''}`;
    panel.hidden = !o.status;
    if (o.status) status();
    if (o.label) canvas.setAttribute('aria-label', o.label);
    canvas.style.touchAction = '';
    shown = performance.now();
    if (byKey) menu.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }
  function choose(i: number) {
    const it = items[i];
    if (!it || it.off) return;
    fx.key();
    it.run();
  }
  const next = (label: string, run: () => void): Item[] => [{ label, run }];

  document.addEventListener('pointerdown', () => { byKey = false; }, true);
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !visible) return;
    const at = e.target as HTMLElement;
    if (at.closest('input, textarea, select, [contenteditable], dialog, [role="dialog"]')) return;
    if (at !== document.body && !root.contains(at)) return;
    byKey = true;
    if (hunting) { hunting.key(e, true); return; }
    if (e.key === ' ' || e.key === 'Enter') {
      if (e.repeat || performance.now() - shown < 250) { e.preventDefault(); return; }
      if (at.closest('button, a')) return; // it does what it says
      if (items.length === 1) { e.preventDefault(); choose(0); } else if (e.key === ' ' && root.contains(at)) e.preventDefault();
    } else if (/^[1-9]$/.test(e.key) && items.length > 1 && !e.repeat) { e.preventDefault(); choose(Number(e.key) - 1); }
  });
  document.addEventListener('keyup', (e) => hunting?.key(e, false));

  const paintMute = () => { mute.textContent = `sound ${sound.on ? 'on' : 'off'}`; mute.setAttribute('aria-pressed', String(sound.on)); };
  sound.on = store.get<boolean>('sound') ?? true;
  paintMute();
  mute.addEventListener('click', () => { sound.on = !sound.on; store.set('sound', sound.on); paintMute(); fx.key(); });

  function status() {
    const a = E.ahead(s);
    const months = a ? a.at - s.t : E.LAST - s.t;
    const name = a ? ('name' in a.what! ? a.what.name.replace(/^the /, 'The ') : '') : 'Acceptance';
    const rows: [string, string, string?][] = [
      ['Date', E.date(s.t).replace(/^(\w{3})\w*/, '$1')], ['Morale', E.moraleWord(s), E.morale(s) < 30 ? 'bad' : ''],
      ['Weather', E.weather(s).name, 'wide'],
      ['Money', gbp(s.money), s.money < 80 ? 'bad' : ''], ['Beers', String(Math.round(s.beers)), s.beers < 10 && s.pub < 2 ? 'bad' : ''],
      ['Tests', `${Math.round(s.tests)}%`], ['Debt', `${Math.round(s.debt)}/100`, s.debt > 70 ? 'bad' : ''],
      ['Next', `${name}${months > 0 ? `, ${months} ${months === 1 ? 'month' : 'months'}` : ''}`, 'wide'],
    ];
    panel.replaceChildren(...rows.map(([k, v, c]) => { const d = el('div', c); d.append(el('dt', '', `${k}:`), el('dd', '', v)); return d; }));
  }

  const diary = (slug?: string) => {
    if (!slug || !posts[slug]) return [];
    const p = para('From the diary: ', 'diary'), a = el('a', '', posts[slug]);
    a.href = `/${slug}/`; a.target = '_blank'; a.rel = 'noopener';
    p.append(a);
    return [p];
  };

  // ---------------------------------------------------------------- setting out

  function titleScreen() {
    hush();
    scene = (p, t) => A.title(p, t);
    const saved = store.get<E.State>('save');
    const list: Item[] = [
      { label: 'Travel the trail', run: jobs },
      { label: 'Learn about the trail', run: learn },
      { label: 'See the Top Ten', run: () => topTen(titleScreen) },
    ];
    if (saved?.v === 1 && !saved.end) list.unshift({ label: `Carry on from ${E.date(saved.t)}`, run: () => { s = saved; off = s.t * 30; sizeUp(); } });
    show(['You may:'], list, { label: 'The Android Trail. A covered wagon with APK written on it crosses a dark plain under purple mountains.' });
  }

  function learn() {
    show([
      'It’s January 2010. You have a torch app, four other developers and Eclipse.',
      'Take all of it to Acceptance, in December 2026. There are six rivers on the way, and a dessert roughly once a year until there isn’t.',
      'Keep morale up with rest and beers. Keep the tech debt down by going slower, writing tests, or hunting bugs. If the debt gets to 100 or the money gets to nothing, that’s where you stop.',
      'Everybody loses people. Nobody loses them to what they expected.',
    ], next('Back', titleScreen));
  }

  function jobs() {
    tune('phrase');
    show(['Many kinds of people made the trip.', 'You may:'], [
      ...JOBS.map((j, i) => ({ label: j.label, run: () => names(i) })),
      { label: 'Find out the differences between these', run: () => show([JOB_HELP], next('Back', jobs)) },
    ]);
  }

  function names(job: number) {
    const pool = [...NAMES].sort(() => Math.random() - 0.5);
    const form = el('form', 'names');
    const old = store.get<string[]>('names');
    const fields = [0, 1, 2, 3, 4].map((i) => {
      const l = el('label', '', i ? `${i + 1}. ` : '1. You: ');
      const f = el('input'); f.maxLength = 10; f.autocomplete = 'off'; f.spellcheck = false;
      f.value = old?.[i] ?? (i ? pool[i] : ''); f.placeholder = i ? pool[i] : 'Your name'; f.setAttribute('aria-label', i ? `Developer ${i + 1}` : 'Your name');
      l.append(f); form.append(l);
      return f;
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); done(); });
    form.append(Object.assign(el('button', 'hide', 'Done'), { type: 'submit', tabIndex: -1 }));
    const done = () => {
      const list = fields.map((f, i) => f.value.trim() || (i ? f.placeholder : 'You'));
      if (fields.some((f) => f.value.trim())) store.set('names', fields.map((f) => f.value.trim()));
      s = E.newGame(job, list, (Math.random() * 2 ** 31) | 0);
      off = 0;
      const total = gbp(s.money);
      show([
        `You have ${total} and a laptop with 4 GB of RAM.`,
        'Before you leave you should stock up. The shop is called the Eclipse Marketplace. It takes a while to load.',
      ], next('Go in', () => shop(() => {
        tune('phrase');
        go();
      }, true)));
    };
    show(['Who is on the team? Work with people you’d put on a tombstone.', form], [{ label: 'That’s everybody', run: done }]);
    if (!matchMedia('(pointer: coarse)').matches) fields[0].focus({ preventScroll: true });
  }

  function shop(leave: () => void, first = false) {
    const y = E.yearOf(s.t);
    const name = y < 2015 ? 'The Eclipse Marketplace' : y < 2023 ? 'The office supplies cupboard' : 'The company card';
    // The first time the basket comes with what somebody who has been would take.
    const cart: Record<string, number> = first ? { beers: 5, tests: 2, answers: 2 } : {};
    const table = el('div', 'shop');
    const foot = para('', 'total');
    const sum = () => GOODS.reduce((n, g) => n + (cart[g.id] ?? 0) * g.price, 0);
    const paint = () => { foot.textContent = `Bill: ${gbp(sum())}. You have ${gbp(s.money)}.`; };
    for (const g of GOODS) {
      const row = el('div', 'row');
      const title = g.id === 'answers' ? E.answersName(s) : g.name;
      const what = el('div', 'what', title), note = el('small', '', `${gbp(g.price)} per ${g.id === 'answers' && s.tokens ? 'week of tokens' : g.unit}. ${g.id === 'answers' && s.tokens ? 'It used to be answers.' : g.id === 'ram' && !first ? `You have ${s.ram} GB. ${E.ramShort(s) ? 'It isn’t enough.' : 'It’s enough, for now.'}` : g.note}`);
      const n = el('output', '', String(cart[g.id] ?? 0));
      const set = (d: number) => {
        const v = Math.min(g.max, Math.max(0, (cart[g.id] ?? 0) + d));
        if (d > 0 && sum() + g.price > s.money) { fx.bad(); return; }
        cart[g.id] = v; n.textContent = String(v); fx.key(); paint();
      };
      const btn = (t: string, d: number) => { const b = el('button', 'step', t); b.type = 'button'; b.setAttribute('aria-label', `${d > 0 ? 'One more' : 'One less'}: ${title}`); b.addEventListener('click', () => set(d)); return b; };
      row.append(what, btn('−', -1), n, btn('+', 1), note);
      table.append(row);
    }
    paint();
    show([name, table, foot], [{ label: first ? 'Pay and set off' : 'Pay and leave', run: () => { for (const g of GOODS) if (cart[g.id]) E.buy(s, g.id, cart[g.id]); save(); leave(); } }], {});
    say.querySelector('p')!.className = 'title';
  }

  // ------------------------------------------------------------------ on the road

  const save = () => store.set('save', s.end ? undefined : s);
  let moving = false;

  function go() {
    moving = true;
    let month = 0, stone = -1;
    // Something may be due where you stand (two stops can share a month).
    const now = E.due(s);
    if (now) { halt(now); return; }
    const words = para('', 'passing');
    show([words], [{ label: 'Size up the situation', run: () => { moving = false; sizeUp(); } }], { status: true, label: 'The wagon on the trail.' });
    function halt(stop: E.Stop) { moving = false; save(); arrive(stop); }
    scene = (p, t, dt) => {
      if (moving) {
        off += calm.matches ? 0 : dt * [34, 46, 62][s.pace];
        month += dt / (stone >= 0 ? 1.15 : 0.62);
        if (stone >= 0) { stone += dt / 3.4; if (stone > 1) { stone = -1; words.textContent = ''; } }
        while (month >= 1 && moving) {
          month--;
          const stop = E.step(s);
          status();
          if (mine && stop.kind === 'go' && s.t >= mine.t && s.t < mine.t + 24 && !s.seen.includes('mine')) { s.seen.push('mine'); stone = 0; words.textContent = `You pass a grave. Here lies ${mine.name}, ${mine.years}. “${mine.line}”`; continue; }
          if (stop.kind === 'go') continue;
          if (stop.kind === 'grave') { stone = 0; words.textContent = `You pass a grave. ${stop.at.name}, ${stop.at.years}. “${stop.at.line}”`; continue; }
          halt(stop);
        }
      }
      const a = E.ahead(s);
      const left = a ? a.at - s.t - month : 99;
      A.travel(p, {
        off, t, year: E.yearOf(s.t), rig: rig(), wet: E.weather(s).name === 'Layoffs',
        mark: a && left < 6 ? { id: a.id, near: Math.max(0, Math.min(1, 1 - left / 6)) } : undefined,
        stone: stone >= 0 ? stone : undefined,
      });
    };
  }

  // Standing on the trail, with whatever is on the horizon.
  const still = () => { const at = off; scene = (p, t) => A.travel(p, { off: at, t, year: E.yearOf(s.t), rig: rig(), wet: E.weather(s).name === 'Layoffs' }); };

  function arrive(stop: E.Stop) {
    switch (stop.kind) {
      case 'end': return s.end!.won ? won() : lost();
      case 'landmark': return landmark(stop.at);
      case 'river': return river(stop.at);
      case 'event': return event(stop.ev, stop.g);
      case 'gone': return buried([stop.m], go);
      case 'ill': still(); fx.bad(); return show([stop.say], next('Go on', go), { status: true });
      case 'praise': still(); fx.good(); return show([stop.say], next('Go on', go), { status: true });
      case 'dry': still(); fx.bad(); return show(['You have run out of beers. Everybody is being very professional about it, and that’s the worrying part.'], [
        { label: 'Go on', run: go },
        { label: 'Order some', note: `${gbp(60)} for 48. It’s dearer out here.`, off: s.money < 60, run: () => { s.money -= 60; s.beers += 48; go(); } },
        { label: 'Hunt for bugs', note: 'Testers pay in beer', off: !E.canHunt(s), run: () => hunt(go) },
      ], { status: true });
      default: return go();
    }
  }

  // The people who left since `before`, one stone each.
  const gone = (before: E.State) => s.party.filter((m) => m.gone).concat().filter((m) => before.party.some((b) => b.name === m.name && !b.gone));
  function buried(list: E.Member[], then: () => void) {
    if (!list.length) { then(); return; }
    const [m, ...rest] = list;
    const years = `${m.since} – ${Math.floor(E.yearOf(m.gone!.t))}`;
    tune('taps');
    scene = (p, t) => A.tombstone(p, ['Here lies', m.name.toUpperCase(), years, '', ...wrap(m.gone!.line, 25)], t);
    show([m.gone!.say], next('Go on', () => { hush(); buried(rest, then); }), { status: true, label: `A tombstone. Here lies ${m.name}, ${years}. ${m.gone!.line}` });
  }
  const wrap = (t: string, n: number) => t.split(' ').reduce<string[]>((a, w) => { if (a.length && (a[a.length - 1] + ' ' + w).length <= n) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);

  const copy = (): E.State => structuredClone(s);
  const cost = (before: E.State) => { const d = E.deltas(before, s); return d.length ? [para(d.join(' · '), 'cost')] : []; };

  function event(ev: Ev, g: E.G) {
    still(); fx.event();
    const text = g.fill(ev.text);
    const before = copy();
    const after = (say: (string | Node)[]) => { save(); show([...say, ...cost(before), ...diary(ev.post)], next('Go on', () => buried(gone(before), go)), { status: true }); };
    if (ev.run) { const t = ev.run(g); after(t ? [text, t] : [text]); return; }
    show([text], ev.opts!.filter((o) => !o.if || o.if(s)).map((o) => ({ label: g.fill(o.label), run: () => after([g.fill(o.run(g))]) })), { status: true, label: 'The wagon has stopped on the trail.' });
  }

  function landmark(l: Landmark) {
    const r = rig();
    tune('phrase');
    scene = (p, t) => A.sight(p, l.id, t, { ...r, people: rig().people });
    const head = para(`${l.name}, ${E.date(s.t)}`, 'title');
    camp([head, l.text, ...diary(l.post)], l);
  }

  function sizeUp() { still(); camp([para(`The trail, ${E.date(s.t)}`, 'title'), 'You stop for a bit. You may:']); }

  // What you can do when you aren't moving.
  function camp(words: (string | Node)[], at?: Landmark) {
    save();
    const back = (more: (string | Node)[]) => camp([...(at ? [para(`${at.name}, ${E.date(s.t)}`, 'title')] : []), ...more], at);
    const doing = (fn: () => string) => () => { const b = copy(); const t = fn(); if (over()) return; const c = cost(b); buried(gone(b), () => back([t, ...c])); };
    const list: Item[] = [
      { label: 'Continue on the trail', run: go },
      { label: 'Check the codebase', run: () => check(() => camp(words, at)) },
      { label: `Change the pace`, note: E.PACES[s.pace], run: () => pace(() => camp(words, at)) },
      { label: 'Change the pub', note: E.PUBS[s.pub], run: () => pub(() => camp(words, at)) },
      { label: 'Rest for a month', run: doing(() => { E.rest(s); return `You rest for a month. ${E.yearOf(s.t) > 2020.3 && E.yearOf(s.t) < 2022 ? 'Somebody learns to make bread.' : ['Somebody goes to a dentist.', 'Somebody finds out they have a garden.', 'Somebody’s children ask who they are.', 'Nobody opens the laptop. One person opens the laptop.'][s.t % 4]}`; }) },
      { label: 'Pay off tech debt for a month', run: doing(() => { E.payOff(s); return 'A month of cleaning up. In the demo you show two identical screens, and say one of them is better.'; }) },
      { label: 'Hunt for bugs', note: E.canHunt(s) ? 'Takes a month. Testers pay in beer.' : 'You’ve just been. They need time to breed.', off: !E.canHunt(s), run: () => hunt(() => (at ? landmark(at) : sizeUp())) },
      { label: 'Talk to people', run: () => { const t = E.talk(s); back([`${t.who} says:`, para(`“${t.say}”`, 'quote')]); } },
    ];
    if (at?.shop) list.push({ label: 'Buy supplies', run: () => shop(() => camp(words, at)) });
    show(words, list, { status: true });
  }

  // Resting and hunting take a month, and a month can be one too many.
  function over() { const d = E.due(s); if (d?.kind === 'end') { arrive(d); return true; } if (d?.kind === 'gone') { buried([d.m], go); return true; } if (d) { arrive(d); return true; } return false; }

  function check(back: () => void) {
    const kloc = Math.round(8 + s.t * 2.1 + s.commits / 90);
    const t = el('dl', 'list');
    const row = (k: string, v: string, c = '') => { const d = el('div', c); d.append(el('dt', '', k), el('dd', '', v)); t.append(d); };
    row('The torch', `${1 + Math.floor(s.t * 1.05)} ${s.t ? 'modules' : 'module'}, 1 torch`);
    row('Lines of code', `${kloc},000`);
    row('Commits', s.commits.toLocaleString('en-GB'));
    row(E.answersName(s), String(s.answers));
    row('RAM', `${s.ram} GB${E.ramShort(s) ? ', not enough' : ''}`);
    row('Moved to', [...s.over].map((id) => ({ studio: 'Android Studio', kotlin: 'Kotlin', androidx: 'AndroidX', coroutines: 'coroutines', compose: 'Compose', agents: 'agents' })[id]).join(', ') || 'nothing yet');
    for (const m of s.party) row(m.name, m.gone ? m.gone.say.replace(`${m.name} `, '').replace(/^(has|is) /, '').split('.')[0] : m.hp > 72 ? 'good' : m.hp > 48 ? 'fair' : m.hp > 24 ? 'tired' : 'updating their CV', m.gone ? 'dim' : m.hp <= 24 ? 'bad' : '');
    show([para('The codebase', 'title'), t], next('Back', back), { status: true });
  }
  const pace = (back: () => void) => show([para('Change the pace', 'title'), `It’s ${E.PACES[s.pace].toLowerCase()} now.`], [
    { label: E.PACES[0], note: 'Least money, least debt. People go home at five.', run: () => { s.pace = 0; back(); } },
    { label: E.PACES[1], note: 'More of both. They’re never two weeks.', run: () => { s.pace = 1; back(); } },
    { label: E.PACES[2], note: 'Good money. Debt and people go quickly.', run: () => { s.pace = 2; back(); } },
  ], { status: true });
  const pub = (back: () => void) => show([para('Change the pub', 'title'), `You have ${Math.round(s.beers)} beers.`], [
    { label: E.PUBS[0], note: 'Four beers each a month. Good for morale.', run: () => { s.pub = 0; back(); } },
    { label: E.PUBS[1], note: 'Not quite two each. Nobody complains out loud.', run: () => { s.pub = 1; back(); } },
    { label: E.PUBS[2], note: 'Nothing. Morale goes, slowly.', run: () => { s.pub = 2; back(); } },
  ], { status: true });

  // ---------------------------------------------------------------------- rivers

  function river(r: River) {
    let waited = 0, at = 0, sunk = 0, moved: 'no' | 'over' | 'down' = 'no', way: E.Way = 'ford', done = () => {};
    const files = Math.round(140 + s.commits / 2.6);
    const was = rig();
    fx.event();
    const ft = () => E.depth(s, r, waited);
    scene = (p, t, dt) => {
      if (moved === 'over') { at = Math.min(1, at + dt / 3.4); if (at >= 1) { moved = 'no'; done(); } }
      if (moved === 'down') { if (at < 0.46) at += dt / 3.4; else { if (!sunk) fx.splash(); sunk += dt; if (sunk > 1.7) { moved = 'no'; done(); } } }
      A.river(p, t, at, { rig: was, ft: ft(), ferry: way === 'ferry' && at > 0, float: way === 'float', sunk: sunk || undefined });
    };
    const bank = (extra?: string) => {
      const price = E.ferryPrice(s, r);
      show([para(`${r.name[0].toUpperCase()}${r.name.slice(1)}, ${E.date(s.t)}`, 'title'), ...(extra ? [extra] : [r.text]),
        `To get from ${r.from} to ${r.to} you have to cross. It’s ${files.toLocaleString('en-GB')} files wide and ${ft()} feet deep in the middle.`], [
        { label: 'Try to ford it', note: r.ford, run: () => cross('ford') },
        { label: 'Seal the wagon and float it', note: r.float, run: () => cross('float') },
        { label: `Take the ferry for ${gbp(price)}`, note: r.ferry, off: s.money < price, run: () => cross('ferry') },
        { label: 'Wait a month', note: r.wait, off: waited >= 4, run: () => { waited++; E.rest(s); if (s.beers < 0) s.beers = 0; bank(waited === 4 ? 'You’ve waited four months. It isn’t getting any shallower.' : 'You wait. The water goes down a bit as other people file the bugs.'); } },
        { label: 'Stay on this side', note: r.stay, run: () => cross('stay') },
        { label: 'Ask somebody about it', run: () => show([r.info, 'Under two and a half feet you can usually ford it. Over four, things float away.'], next('Back', () => bank()), { status: true }) },
      ], { status: true, label: `The wagon at ${r.name}.` });
    };
    const cross = (w: E.Way) => {
      way = w;
      const before = copy(), res = E.cross(s, r, w, ft());
      save();
      const words = () => (res.ok ? [res.say] : [`The wagon tips over in the middle of ${r.name}.`, res.lost.length ? `You lose: ${res.lost.join(', ')}.` : 'There was nothing left in it to lose.', 'You drag the rest of it across.']);
      done = () => { if (res.ok) fx.good(); else fx.bad(); show([...words(), ...(res.ok ? cost(before) : []), ...diary(r.post)], next('Go on', () => buried(gone(before), go)), { status: true }); };
      if (w === 'stay' || calm.matches) { done(); return; }
      show([w === 'ferry' ? 'You get on the ferry.' : w === 'ford' ? 'You walk in.' : 'You push off.'], []);
      moved = res.ok ? 'over' : 'down';
    };
    bank();
  }

  // --------------------------------------------------------------------- the hunt

  let hunting: { key: (e: KeyboardEvent, down: boolean) => void } | undefined;
  function hunt(back: () => void) {
    const aim = { x: A.W / 2, y: A.H / 2 };
    const start = () => {
      let left = 24, ammo = 10, got = 0, features = 0, spawn = 0, over = false, t = 0;
      const bugs: A.Bug[] = [], shots: { x: number; y: number; t: number }[] = [], held = new Set<string>();
      const fire = () => {
        if (over || ammo <= 0 || t < 0.3) return;
        ammo--; shots.push({ ...aim, t }); fx.shot();
        const hit = bugs.filter((b) => b.dead === undefined && Math.hypot(b.x - aim.x, b.y - aim.y) < 11).sort((a, b) => Math.hypot(a.x - aim.x, a.y - aim.y) - Math.hypot(b.x - aim.x, b.y - aim.y))[0];
        if (hit) { hit.dead = t; fx.hit(); if (hit.kind === 'feature') features++; else got++; }
      };
      const point = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); aim.x = ((e.clientX - b.left) / b.width) * A.W; aim.y = ((e.clientY - b.top) / b.height) * A.H; };
      const down = (e: PointerEvent) => { e.preventDefault(); point(e); fire(); };
      canvas.addEventListener('pointermove', point); canvas.addEventListener('pointerdown', down);
      hunting = { key: (e, d) => { if (e.key.startsWith('Arrow')) { e.preventDefault(); if (d) held.add(e.key); else held.delete(e.key); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (d && !e.repeat) fire(); } } };
      show(['Shoot the bugs. Leave the butterflies, those are features.'], [], { label: 'A field with bugs running across it.' });
      canvas.style.touchAction = 'none'; canvas.classList.add('hunting');
      scene = (p, _t, dt) => {
        t += dt; if (!over) left -= dt;
        for (const [k, x, y] of [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]] as const) if (held.has(k)) { aim.x = Math.max(4, Math.min(A.W - 4, aim.x + x * dt * 130)); aim.y = Math.max(16, Math.min(A.H - 4, aim.y + y * dt * 130)); }
        spawn -= dt;
        if (spawn <= 0 && !over) {
          spawn = 0.65 + Math.random() * 0.75;
          const r = Math.random(), d = Math.random() < 0.5 ? 1 : -1, kind = r < 0.2 ? 'feature' : r < 0.42 ? 'heisen' : 'bug';
          bugs.push({ x: d > 0 ? -10 : A.W + 10, y: 22 + Math.random() * (A.H - 34), vx: d * (kind === 'feature' ? 22 : 34 + Math.random() * 38), vy: (Math.random() - 0.5) * 16, kind });
        }
        for (const b of bugs) if (b.dead === undefined) { b.x += b.vx * dt; b.y += b.vy * dt + (b.kind === 'feature' ? Math.sin(t * 5 + b.vx) * 0.6 : 0); if (b.y < 18 || b.y > A.H - 6) b.vy *= -1; }
        A.field(p, t, bugs, aim, shots, `Breakpoints ${ammo}   Bugs ${got}   ${Math.max(0, Math.ceil(left))}s`);
        if (!over && (left <= 0 || (ammo <= 0 && t - shots[shots.length - 1].t > 0.9))) { over = true; finish(got, features); }
      };
      const finish = (n: number, f: number) => {
        canvas.removeEventListener('pointermove', point); canvas.removeEventListener('pointerdown', down);
        canvas.classList.remove('hunting'); hunting = undefined;
        const before = copy(), kept = E.hunted(s, n, f);
        still();
        const words = [
          !n ? 'You didn’t hit anything. The bugs are in production now.' : kept < n ? `You squashed ${n} bugs, but could only get ${kept} through code review.` : `You squashed ${n === 1 ? 'one bug' : `${n} bugs`}, and got ${n === 1 ? 'it' : 'them all'} through code review.`,
          ...(f ? [f === 1 ? 'You also shot a feature. It had a roadmap.' : `You also shot ${f} features. The product manager is walking over.`] : []),
        ];
        if (n && !f) fx.good();
        show([...words, ...cost(before)], next('Go on', () => { if (!over2()) back(); }), { status: true });
      };
      const over2 = () => { const d = E.due(s); if (!d) return false; arrive(d); return true; };
    };
    const t0 = clock;
    scene = (p, t) => A.field(p, t, [{ x: 60 + Math.sin(t - t0) * 20, y: 60, vx: Math.cos(t - t0), vy: 0, kind: 'bug' }, { x: 160, y: 80 + Math.sin(t * 2) * 4, vx: 1, vy: 0, kind: 'feature' }], aim, [], 'Ready');
    show([
      para('Hunting for bugs', 'title'),
      'You have ten breakpoints and 24 seconds. Point and click, or use the arrow keys and space.',
      'Blue ones disappear when you look straight at them. Butterflies are features: don’t shoot those.',
    ], [{ label: 'Start', run: start }]);
  }

  // ----------------------------------------------------------------- how it ends

  function lost() {
    const me = s.party[0], y = Math.floor(E.yearOf(s.t)), end = s.end!;
    store.set('save', undefined);
    tune('taps');
    let line = end.line;
    const years = `2010 – ${y}`;
    const lines = () => ['Here lies', me.name.toUpperCase(), years, '', ...wrap(line, 25).slice(0, 3)];
    scene = (p, t) => A.tombstone(p, lines(), t);
    const keep = () => { const g = { t: s.t, name: me.name, years, line }; store.set('grave', g); mine = g; };
    keep();
    const form = el('label', 'epitaph', 'Your epitaph: ');
    const f = el('input'); f.maxLength = 60; f.value = line; f.autocomplete = 'off';
    f.addEventListener('input', () => { line = f.value.trim() || end.line; keep(); });
    form.append(f);
    show([end.say, `You got as far as ${E.date(s.t)}. The next time you travel, you’ll pass this.`, form, ...readings()], [
      { label: 'Share the tombstone', run: () => share(`${me.name}, ${years}. ${end.say}`) },
      { label: 'Try again', run: () => { hush(); jobs(); } },
      { label: 'Back to the start', run: titleScreen },
    ], { label: `A tombstone. Here lies ${me.name}, ${years}. ${line}` });
  }

  function won() {
    store.set('save', undefined);
    const team = E.alive(s), r = rig(), keep = s.stayed.includes('agents');
    tune('susanna');
    scene = (p, t) => A.acceptance(p, t, r);
    const others = s.party.filter((m) => m.gone).length;
    show([
      para('You have reached Acceptance.', 'title'),
      `It’s December 2026. ${team.length === 1 ? `${team[0].name} made it, alone` : `${team.map((m) => m.name).join(', ').replace(/, ([^,]*)$/, ' and $1')} made it`}${others ? `, and ${others === 1 ? 'one stone is' : `${others} stones are`} back along the road` : ', and nobody was left behind. That isn’t supposed to happen'}.`,
      'The torch still works. You need an account for it.',
      keep ? 'You still type it all by hand. People bring their children to watch.' : 'Nobody here writes code by hand. Everybody looks rested. You keep a keyboard in a drawer.',
      ...diary('5-stages-of-developer-grief'),
    ], next('See your score', points), { label: 'The sun coming up over Acceptance. The wagon has stopped.' });
  }

  function points() {
    const sc = E.score(s);
    const t = el('dl', 'list');
    for (const r of sc.rows) { const d = el('div'); d.append(el('dt', '', r.what), el('dd', '', r.pts.toLocaleString('en-GB'))); t.append(d); }
    const d = el('div', 'sum'); d.append(el('dt', '', sc.mult > 1 ? `Total, times ${sc.mult} for ${['', 'a senior', 'a junior'][s.job]}` : 'Total'), el('dd', '', sc.total.toLocaleString('en-GB'))); t.append(d);
    const list = ten();
    const row: Row = { name: s.party[0].name, pts: sc.total, you: Date.now() };
    const made = sc.total > list[list.length - 1].pts;
    if (made) store.set('ten', [...list, row].sort((a, b) => b.pts - a.pts).slice(0, 10));
    show([para('Points for arriving', 'title'), t, ...readings()], [
      { label: made ? 'See yourself in the Top Ten' : 'See the Top Ten', run: () => topTen(points2, row.you) },
      { label: 'Share it', run: () => share(`${s.party[0].name} reached Acceptance with ${E.alive(s).length} of 5 developers and ${sc.total.toLocaleString('en-GB')} points.`) },
      { label: 'Travel again', run: () => { hush(); jobs(); } },
    ]);
  }
  const points2 = () => titleScreen();

  const readings = () => {
    const list = s.posts.filter((p) => posts[p]);
    if (!list.length) return [];
    const box = el('details', 'readings'), ul = el('ul');
    box.append(el('summary', '', `${list.length} ${list.length === 1 ? 'thing' : 'things'} on the way really happened`), ul);
    for (const p of list) { const li = el('li'), a = el('a', '', posts[p]); a.href = `/${p}/`; a.target = '_blank'; a.rel = 'noopener'; li.append(a); ul.append(li); }
    return [box];
  };

  type Row = { name: string; pts: number; you?: number };
  const TEN: Row[] = [
    { name: 'A staff engineer nobody has met', pts: 9650 }, { name: 'The goat person', pts: 8200 }, { name: 'An agent, unattended', pts: 7100 },
    { name: 'The CEO’s mother', pts: 5900 }, { name: 'Your old intern', pts: 4800 }, { name: 'The iOS team, in two days', pts: 3900 },
    { name: 'A contractor on day 900', pts: 3000 }, { name: 'Greg', pts: 2100 }, { name: 'A man from Deloitte', pts: 1200 }, { name: 'Clippy', pts: 250 },
  ];
  const ten = () => store.get<Row[]>('ten') ?? TEN;
  const rank = (n: number) => (n >= 7000 ? 'Principal' : n >= 4500 ? 'Staff' : n >= 2000 ? 'Senior' : 'Senior, they said');
  function topTen(back: () => void, me?: number) {
    const t = el('ol', 'ten');
    for (const r of ten()) { const li = el('li', me && r.you === me ? 'me' : ''); li.append(el('span', '', r.name), el('span', 'rank', rank(r.pts)), el('span', 'pts', r.pts.toLocaleString('en-GB'))); t.append(li); }
    show([para('The Android Trail Top Ten', 'title'), t], next('Back', back));
  }

  // The picture on the screen, five times the size, with the address under it.
  async function share(text: string) {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
    const g = c.getContext('2d')!;
    g.fillRect(0, 0, 1200, 630);
    g.imageSmoothingEnabled = false;
    g.drawImage(canvas, 20, 14, A.W * 5, A.H * 5);
    const url = `${location.host}/lab/trail`.replace(/^(localhost|127).*?\//, 'www.costafotiadis.com/');
    let x = Math.round(600 - (url.length * 18) / 2);
    g.fillStyle = A.PALETTE[4];
    for (const ch of url) { ((GLYPHS as Record<string, number[]>)[ch] ?? []).forEach((col, i) => { for (let j = 0; j < 8; j++) if ((col >> j) & 1) g.fillRect(x + i * 3, 590 + j * 3, 3, 3); }); x += 18; }
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!blob) return;
    const file = new File([blob], 'the-android-trail.png', { type: 'image/png' });
    const link = `https://www.costafotiadis.com/lab/trail/`;
    const note = (t: string) => { menu.parentElement!.querySelector('.note')?.remove(); const p = para(t, 'note'); p.setAttribute('role', 'status'); menu.before(p); };
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `${text} ${link}` }); return; }
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
    const a = el('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    try { await navigator.clipboard.writeText(`${text} ${link}`); note('The picture is in your downloads. The words are on your clipboard.'); } catch { note('The picture is in your downloads.'); }
  }

  titleScreen();
  // For checking a screen without playing to it (scripts/shot.mjs).
  if (location.hostname === 'localhost') Object.assign(window, { trail: { get s() { return s; }, set s(v) { s = v; }, set speed(v: number) { speed = v; }, go, arrive, E, sizeUp, points } });
}
