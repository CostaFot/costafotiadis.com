// A node and what is in it, as the Compose somebody would have written.
import { seen, type Node } from './tree';

const px = (v: string) => Math.round(parseFloat(v) || 0);
const dp = (v: number) => `${v}.dp`;
const quote = (s: string, max = 60) => `"${(s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s).replace(/[\\"$]/g, '\\$&')}"`;

/** Any colour the browser hands over, as Color(0xAARRGGBB). */
let pen: CanvasRenderingContext2D | null = null;
function colour(c: string) {
  pen ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  pen.clearRect(0, 0, 1, 1); pen.fillStyle = c; pen.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
  return `Color(0x${[a, r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()})`;
}
function pad(t: number, r: number, b: number, l: number) {
  if (!(t || r || b || l)) return '';
  if (t === b && l === r) return t === l ? `.padding(${dp(t)})` : `.padding(${[l && `horizontal = ${dp(l)}`, t && `vertical = ${dp(t)}`].filter(Boolean).join(', ')})`;
  return `.padding(${([['start', l], ['top', t], ['end', r], ['bottom', b]] as const).filter(([, v]) => v).map(([k, v]) => `${k} = ${dp(v)}`).join(', ')})`;
}

export function modifiers(n: Node): string[] {
  const { cs, el } = n, m: string[] = [];
  if (n.parent && n.el === n.parent.el) return m; // loose words wear their parent's style
  const plus = (v: string) => Math.max(0, px(v));
  const auto = n.parent && n.cs.marginLeft === n.cs.marginRight && px(cs.marginLeft) > 24;
  m.push(pad(plus(cs.marginTop), auto ? 0 : plus(cs.marginRight), plus(cs.marginBottom), auto ? 0 : plus(cs.marginLeft)));
  if (n.picture || n.drawing) {
    const [w, h] = [Math.round(n.w), Math.round(n.h)];
    m.push(n.parent && w > 200 && w >= n.parent.w - 4 ? '.fillMaxWidth()' : w === h ? `.size(${dp(w)})` : `.size(${dp(w)}, ${dp(h)})`);
    if (n.parent && w > 200 && w >= n.parent.w - 4) m.push(`.aspectRatio(${w}f / ${h}f)`);
  } else if (!n.parent) m.push('.fillMaxSize()');
  else if (n.w > 200 && n.w >= n.parent.w - px(n.parent.cs.paddingLeft) * 2 - 2 && cs.display !== 'inline') m.push('.fillMaxWidth()');
  const r = px(cs.borderTopLeftRadius), round = /%$/.test(cs.borderTopLeftRadius) ? parseFloat(cs.borderTopLeftRadius) >= 50 : r > 2 && r >= Math.min(n.w, n.h) / 2 - 1;
  const shape = round ? 'CircleShape' : r ? `RoundedCornerShape(${dp(r)})` : '';
  if (n.picture && shape) m.push(`.clip(${shape})`);
  if (seen(cs.backgroundColor) && n.name !== 'Surface') m.push(`.background(${[colour(cs.backgroundColor), shape].filter(Boolean).join(', ')})`);
  const b = px(cs.borderTopWidth);
  if (b && cs.borderTopStyle !== 'none' && px(cs.borderBottomWidth) && seen(cs.borderTopColor)) m.push(`.border(${[dp(b), colour(cs.borderTopColor), shape].filter(Boolean).join(', ')})`);
  if (el.tagName === 'A') m.push(`.clickable { uriHandler.openUri(${quote(el.getAttribute('href') ?? '/', 48)}) }`);
  if (!n.picture) m.push(pad(px(cs.paddingTop), px(cs.paddingRight), px(cs.paddingBottom), px(cs.paddingLeft)));
  return m.filter(Boolean);
}

const FAMILY: [RegExp, string][] = [[/^"?bricolage/i, 'Bricolage'], [/^"?jetbrains/i, 'JetBrainsMono'], [/^"?inter/i, 'Inter']];
function args(n: Node): string[] {
  const { cs } = n, a: string[] = [];
  const mods = modifiers(n);
  const mod = mods.length ? `modifier = Modifier${mods.length > 2 ? mods.map((s) => `\n        ${s}`).join('') : mods.join('')}` : '';
  const from = n.words[0]?.css;
  const type = () => {
    a.push(`color = ${colour(/color:([^;]+)/.exec(from ?? '')?.[1] ?? cs.color)}`, `fontSize = ${(Math.round(parseFloat(cs.fontSize) * 10) / 10)}.sp`);
    if (+cs.fontWeight >= 500) a.push(`fontWeight = FontWeight.W${cs.fontWeight}`);
    const f = FAMILY.find(([re]) => re.test(cs.fontFamily));
    if (f) a.push(`fontFamily = ${f[1]}`);
    if (cs.textTransform === 'uppercase') a[0] = a[0].replace(/^text = "(.*)"$/, (_, t) => `text = "${t.toUpperCase()}"`);
  };
  if (n.name === 'Text') { a.push(`text = ${quote(n.text)}`); if (mod) a.push(mod); type(); }
  else if (n.name === 'AsyncImage' || n.name === 'PlayerSurface') { a.push(`model = ${quote(decodeURIComponent(n.picture!.src).replace(/^.*\//, '').replace(/[?&].*$/, '').replace(/\.[\w-]{6,}(?=\.\w+$)/, ''), 44)}`, `contentDescription = ${n.picture!.alt ? quote(n.picture!.alt) : 'null'}`); if (mod) a.push(mod); if (cs.objectFit === 'cover') a.push('contentScale = ContentScale.Crop'); }
  else if (n.name === 'Icon') { a.push('imageVector = Icons.Default.Whatever', 'contentDescription = null'); if (mod) a.push(mod); a.push(`tint = ${colour(cs.color)}`); }
  else if (n.name === 'SuggestionChip') { a.push('onClick = { }', `label = { Text(${quote(n.text)}) }`); }
  else if (n.name === 'TextField') { a.push(`value = email`, 'onValueChange = { email = it }', `placeholder = { Text(${quote(n.text)}) }`); if (mod) a.push(mod); }
  else if (n.name === 'Surface') { a.push(mod, `color = ${colour(cs.backgroundColor)}`); }
  else {
    if (/Button$/.test(n.name)) a.push('onClick = { }');
    if (mod) a.push(mod);
    const [row, col] = [px(cs.rowGap), px(cs.columnGap)];
    if (/Column$/.test(n.name) && row) a.push(`verticalArrangement = Arrangement.spacedBy(${dp(row)})`);
    if (/Row$/.test(n.name)) {
      if (cs.justifyContent === 'space-between') a.push('horizontalArrangement = Arrangement.SpaceBetween'); else if (col) a.push(`horizontalArrangement = Arrangement.spacedBy(${dp(col)})`);
      if (n.name === 'Row' && cs.alignItems === 'center') a.push('verticalAlignment = Alignment.CenterVertically');
    }
  }
  return a.filter(Boolean);
}

export function kotlin(n: Node, limit = 90): string {
  const out: string[] = [];
  const walk = (q: Node, tab: string) => {
    if (out.length > limit) return;
    const a = args(q), short = a.join(', ');
    const lazy = q.name === 'LazyColumn';
    const words = q.text && !['Text', 'SuggestionChip', 'TextField'].includes(q.name);
    const open = q.kids.length || words ? ' {' : '';
    if (!a.length) out.push(`${tab}${q.name}${open || '()'}`);
    else if (short.length + tab.length < 64 && !short.includes('\n')) out.push(`${tab}${q.name}(${short})${open}`);
    else { out.push(`${tab}${q.name}(`); for (const s of a) for (const l of `${s},`.split('\n')) out.push(`${tab}    ${l.replace(/^ {8}/, '    ')}`); out.push(`${tab})${open}`); }
    if (!open) return;
    if (words) out.push(`${tab}    Text(${quote(q.text)})`);
    for (const k of q.kids) {
      if (out.length > limit) break;
      if (lazy) { out.push(`${tab}    item {`); walk(k, `${tab}        `); out.push(`${tab}    }`); } else walk(k, `${tab}    `);
    }
    out.push(`${tab}}`);
  };
  walk(n, '');
  if (out.length > limit) out.push('// and so on. Pick something smaller.');
  return out.join('\n');
}

/** Night Owl, for the few kinds of word Compose code has. */
export function coloured(code: string): DocumentFragment {
  const f = document.createDocumentFragment();
  const re = /(\/\/.*)|("(?:\\.|[^"\\])*")|\b(\d[\w.]*|0x\w+)\b|\b([A-Z]\w*)(?=[\s({.]|$)|(\w+)(?= = )|(\.\w+)(?=[({])/gm;
  let at = 0;
  for (const m of code.matchAll(re)) {
    f.append(code.slice(at, m.index));
    const s = document.createElement('span');
    s.className = ['c', 's', 'n', 't', 'p', 'f'][m.slice(1).findIndex(Boolean)];
    s.textContent = m[0]; f.append(s); at = m.index + m[0].length;
  }
  f.append(code.slice(at));
  return f;
}
