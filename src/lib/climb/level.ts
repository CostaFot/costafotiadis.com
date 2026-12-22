// Reads a level off the page: every word of the post is a platform, a link is
// a spring, a picture is a wall to climb, and the title is the way out.
// Everything is in page coordinates (y grows downwards), measured with Ranges,
// so it is whatever the reader's theme, width and fonts made of the post.

export interface Platform {
  x: number; w: number;
  /** Where feet go: the top of the word's own letters, not of its line. */
  top: number;
  kind: 'word' | 'link' | 'title' | 'edge';
  text?: string; font?: string; color?: string;
  /** Where the text is drawn from, for when it falls off. */
  baseline?: number;
}
export interface Wall { x: number; y: number; w: number; h: number }
export interface Beer { x: number; y: number }
export interface Level {
  platforms: Platform[]; walls: Wall[]; beers: Beer[];
  left: number; right: number;
  /** The button, where the run starts. */
  start: { x: number; y: number };
  /** The bottom line of the title: a foot on it is a win. */
  goal: number;
}

const WORDS = '.post-head h1, .post-head .meta > :not(details, [hidden]), .post-head .featured, .prose';
const WALLS = '.hero img, .prose img, .prose video, .prose iframe';
const EDGES = '.prose pre, .prose hr, .post-foot';

export function readLevel(button: HTMLElement): Level {
  const sx = scrollX, sy = scrollY;
  const box = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height };
  };
  const ctx = document.createElement('canvas').getContext('2d')!;
  const range = document.createRange();
  const platforms: Platform[] = [];

  for (const root of document.querySelectorAll(WORDS)) {
    const title = root.matches('h1');
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const el = node.parentElement!, text = node.textContent!;
      if (!text.trim() || el.closest('.anchor, .gag-layer, script, style, template, video')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.font = font;
      const face = ctx.measureText('x'), xHeight = face.actualBoundingBoxAscent;
      const link = !title && !!el.closest('.prose a[href]');
      // Code scrolls sideways inside its block: what is cut off is not there.
      const clip = el.closest('pre, table')?.getBoundingClientRect();
      for (const m of text.matchAll(/\S+/g)) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        // A long word broken over two lines is two rects; each is a platform.
        const rects = range.getClientRects();
        for (const r of rects) {
          const l = Math.max(r.left, clip?.left ?? -Infinity), e = Math.min(r.right, clip?.right ?? Infinity);
          if (e - l < 3 || r.height < 4) continue;
          const baseline = r.top + sy + (r.height + face.fontBoundingBoxAscent - face.fontBoundingBoxDescent) / 2;
          platforms.push({
            x: l + sx, w: e - l, baseline,
            top: baseline - Math.max(xHeight, ctx.measureText(m[0]).actualBoundingBoxAscent),
            kind: title ? 'title' : link ? 'link' : 'word',
            // Only a whole word can be drawn falling; the pieces just go.
            text: rects.length === 1 && l === r.left && e === r.right ? m[0] : undefined,
            font, color: cs.color,
          });
        }
      }
    }
  }

  const walls = [...document.querySelectorAll(WALLS)].filter((el) => !el.closest('.gag-layer')).map(box).filter((b) => b.w > 24 && b.h > 24);
  for (const b of [...walls, ...[...document.querySelectorAll(EDGES)].map(box)]) {
    platforms.push({ x: b.x, w: b.w, top: b.y, kind: 'edge' });
  }
  platforms.sort((a, b) => a.top - b.top);

  const column = box(document.querySelector('.prose')!), b = box(button);
  const titles = platforms.filter((p) => p.kind === 'title');
  const goal = Math.max(...titles.map((p) => p.top));

  // A beer every so often on the way up, on the same words for everyone who
  // reads the post at this width: the dice are seeded with its path.
  let seed = [...location.pathname].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const dice = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const beers: Beer[] = [];
  for (let y = b.y - 260; y > goal + 200; y -= 380 + dice() * 260) {
    const near = platforms.filter((p) => p.kind === 'word' && p.w > 20 && Math.abs(p.top - y) < 40);
    const p = near[Math.floor(dice() * near.length)];
    if (p) beers.push({ x: p.x + p.w / 2, y: p.top - 14 });
  }

  return {
    platforms, walls, beers, goal,
    left: Math.max(sx + 8, column.x - 6), right: Math.min(sx + document.documentElement.clientWidth - 8, column.x + column.w + 6),
    start: { x: b.x + Math.min(24, b.w / 2), y: b.y },
  };
}
