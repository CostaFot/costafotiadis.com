// Reads a page the way Android Studio's Layout Inspector reads a screen: what
// is in what, where it ended up and what it looks like, and gives every piece
// the Compose name it would have had. Kotlin comes out of it in kotlin.ts.
export type Words = { text: string; x: number; y: number; w: number; h: number; css: string };
export type Node = {
  id: number; name: string; el: HTMLElement; cs: CSSStyleDeclaration;
  x: number; y: number; w: number; h: number; depth: number;
  text: string; words: Words[]; kids: Node[]; parent?: Node;
  picture?: { src: string; alt: string }; drawing?: string;
};

const INLINE = /^(inline|inline-block|contents)$/;
const px = (v: string) => parseFloat(v) || 0;
export const seen = (c: string) => c !== 'transparent' && !/(,|\/)\s*0\)$/.test(c);
export const paints = (cs: CSSStyleDeclaration) =>
  seen(cs.backgroundColor) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' ||
  (['Top', 'Right', 'Bottom', 'Left'] as const).some((s) => px(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none' && seen(cs[`border${s}Color`]));

/** The words of one text node, a piece per line it was broken into (a hyphen can end one too). */
function lines(t: Text, win: Window, y0: number): Words[] {
  const cs = win.getComputedStyle(t.parentElement!), out: Words[] = [];
  const range = t.ownerDocument.createRange();
  for (const m of t.data.matchAll(/[^\s-]+-*|-+/g)) {
    range.setStart(t, m.index); range.setEnd(t, m.index + m[0].length);
    for (const r of [...range.getClientRects()].slice(0, 1)) {
      if (r.width < 0.5) continue;
      const last = out[out.length - 1];
      if (last && Math.abs(last.y - (r.top + y0)) < 3) { last.text += (/\s/.test(t.data[m.index - 1]) ? ' ' : '') + m[0]; last.w = r.right - last.x; }
      else out.push({
        text: m[0], x: r.left, y: r.top + y0, w: r.width, h: r.height,
        css: `font:${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize}/${r.height}px ${cs.fontFamily};color:${cs.color};letter-spacing:${cs.letterSpacing};text-transform:${cs.textTransform};font-feature-settings:${cs.fontFeatureSettings};text-decoration:${cs.textDecorationLine} ${cs.textDecorationColor};text-underline-offset:${cs.textUnderlineOffset};font-variation-settings:${cs.fontVariationSettings}`,
      });
    }
  }
  return out;
}

export function read(doc: Document, W: number, H: number): Node {
  const win = doc.defaultView!;
  let id = 0;
  const style = (e: Element) => win.getComputedStyle(e);
  const texts = (e: Element) => { const w = doc.createTreeWalker(e, 4), r: Text[] = []; while (w.nextNode()) { const t = w.currentNode as Text; if (t.data.trim() && !t.parentElement!.closest('svg, script, style, [hidden], .sr-only')) r.push(t); } return r; };
  const own = (e: Element) => [...e.childNodes].some((n) => n.nodeType === 3 && (n as Text).data.trim());
  const isWords = (e: Element) => !e.querySelector('img, svg, input, button, video, details') && !!e.textContent!.trim() && (own(e) || [...e.children].every((c) => INLINE.test(style(c).display) && !paints(style(c)))) && [...e.querySelectorAll('*')].every((c) => INLINE.test(style(c).display) || c.closest('[hidden]'));

  function name(e: HTMLElement, cs: CSSStyleDeclaration, words: boolean): string {
    const tag = e.tagName;
    if (tag === 'IMG' || tag === 'PICTURE') return 'AsyncImage';
    if (tag === 'VIDEO') return 'PlayerSurface';
    if (tag === 'svg') return 'Icon';
    if (tag === 'HR') return 'HorizontalDivider';
    if (tag === 'INPUT') return 'TextField';
    if (tag === 'CANVAS') return 'Canvas';
    if (e.closest('.chips') && words && paints(cs)) return 'SuggestionChip';
    if (tag === 'BUTTON' || tag === 'SUMMARY') return e.querySelector('svg') && !e.textContent!.trim() ? 'IconButton' : 'Button';
    if (words) return 'Text';
    if (tag === 'BODY') return 'Surface';
    const kids = [...e.children].map((c) => [c.getBoundingClientRect(), style(c)] as const).filter(([r, s]) => r.width > 1 && r.height > 1 && s.position !== 'absolute');
    if (kids.length > 1) {
      const side = kids.some(([r], i) => i > 0 && r.left >= kids[i - 1][0].right - 1);
      const down = kids.some(([r], i) => i > 0 && r.top >= kids[i - 1][0].bottom - 1);
      if (side) return down ? 'FlowRow' : 'Row';
      return /^(UL|OL|MAIN)$/.test(tag) ? 'LazyColumn' : 'Column';
    }
    return paints(cs) ? 'Card' : 'Box';
  }

  function visit(e: HTMLElement, depth: number, parent?: Node): Node[] {
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|DIALOG|BR|SOURCE)$/.test(e.tagName)) return [];
    const shut = e.parentElement?.closest('details:not([open])');
    if (shut && !e.closest('summary')) return [];
    const cs = style(e), r = e.getBoundingClientRect();
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return [];
    if (cs.display !== 'contents' && (r.width < 2 || r.height < 1 || r.top >= H - 6 || r.bottom <= 0 || r.right <= 0 || r.left >= W)) return [];
    const svg = e.tagName === 'svg', named = e.classList.contains('name'); // the masthead's name is letters in spans, drawn by their ::after
    const words = !svg && (named || isWords(e));
    const n: Node = { id: id++, name: name(e, cs, words), el: e, cs, x: r.left, y: r.top, w: r.width, h: r.height, depth, text: '', words: [], kids: [], parent };
    if (e.tagName === 'IMG') n.picture = { src: (e as HTMLImageElement).currentSrc || (e as HTMLImageElement).src, alt: (e as HTMLImageElement).alt };
    else if (e.tagName === 'VIDEO') n.picture = { src: (e as HTMLVideoElement).poster, alt: '' };
    else if (svg) n.drawing = e.outerHTML;
    else if (e.tagName === 'INPUT') {
      const at = e as HTMLInputElement;
      if (at.type === 'hidden') return [];
      n.text = at.value || at.placeholder;
      n.words = [{ text: n.text, x: r.left + px(cs.paddingLeft) + 1, y: r.top, w: r.width, h: r.height, css: `font:${cs.fontWeight} ${cs.fontSize}/${r.height}px ${cs.fontFamily};color:${cs.color};opacity:.7` }];
    } else if (named) {
      n.text = e.getAttribute('aria-label') ?? e.textContent!;
      const h = style(e.closest('h1') ?? e);
      n.words = [...e.querySelectorAll('.word')].map((w) => { const q = w.getBoundingClientRect(); return { text: w.textContent!, x: q.left, y: q.top, w: q.width, h: q.height, css: `font:${h.fontWeight} ${h.fontSize}/${q.height}px ${h.fontFamily};letter-spacing:${h.letterSpacing};color:${h.color}` }; });
    } else if (words) {
      n.text = e.textContent!.replace(/\s+/g, ' ').trim();
      n.words = texts(e).flatMap((t) => lines(t, win, 0)).filter((l) => l.y < H - 4);
    } else {
      // loose words between the boxes are a Text of their own
      for (const c of e.childNodes) {
        if (c.nodeType === 1) n.kids.push(...visit(c as HTMLElement, depth + 1, n));
        else if (c.nodeType === 3 && (c as Text).data.trim()) {
          const l = lines(c as Text, win, 0).filter((q) => q.y < H - 4);
          if (!l.length) continue;
          const x = Math.min(...l.map((q) => q.x)), y = Math.min(...l.map((q) => q.y));
          n.kids.push({ id: id++, name: 'Text', el: e, cs, x, y, w: Math.max(...l.map((q) => q.x + q.w)) - x, h: Math.max(...l.map((q) => q.y + q.h)) - y, depth: depth + 1, text: (c as Text).data.replace(/\s+/g, ' ').trim(), words: l, kids: [], parent: n });
        }
      }
      if (cs.display === 'contents') { n.kids.forEach((k) => { k.parent = parent; }); return n.kids; }
      const bare = !paints(cs) && e.tagName !== 'BUTTON' && e.tagName !== 'BODY';
      if (!n.kids.length && bare) return [];
      // a box round one thing that adds nothing to it is not worth a layer
      if (n.kids.length === 1 && bare && !(e.tagName === 'A')) { const k = n.kids[0]; k.parent = parent; const up = (q: Node) => { q.depth--; q.kids.forEach(up); }; up(k); return [k]; }
    }
    return [n];
  }
  const root = visit(doc.body, 0)[0];
  Object.assign(root, { x: 0, y: 0, w: W, h: H });
  return root;
}
export const flat = (n: Node): Node[] => [n, ...n.kids.flatMap(flat)];
