// Reads a level off the page: every word of the post is something to smash
// through on the way down, code is tough, a link bounces, a picture is a free
// fall. Everything is in page coordinates (y grows downwards), measured with
// Ranges, so it is whatever the reader's theme, width and fonts made of the post.

export interface Word {
  x: number; w: number;
  /** The top of the word's own letters, not of its line. */
  top: number; baseline: number;
  /** `air` is only there to come apart: the title and the line under it. */
  kind: 'word' | 'link' | 'code' | 'air';
  font: string; color: string;
  /** The whole word, for its letters to fly; a piece of a broken one has none. */
  text?: string;
  node: Node; from: number; to: number;
}
export interface Beer { x: number; y: number }
export interface Level {
  words: Word[]; beers: Beer[];
  left: number; right: number;
  /** The button he comes out of, and the beer button he has to reach. */
  start: { x: number; y: number };
  goal: number;
}

const WORDS = '.post-head .eyebrow, .post-head h1, .post-head .meta > :not(details, [hidden]), .post-head .featured, .prose';

export function readLevel(button: HTMLElement): Level {
  const sx = scrollX, sy = scrollY;
  const ctx = document.createElement('canvas').getContext('2d')!;
  const range = document.createRange();
  const words: Word[] = [];

  for (const root of document.querySelectorAll(WORDS)) {
    const prose = root.matches('.prose');
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const el = node.parentElement!, text = node.textContent!;
      if (!text.trim() || el.closest('.anchor, .gag-layer, script, style, template, video')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.font = font;
      const face = ctx.measureText('x'), xHeight = face.actualBoundingBoxAscent;
      const kind = !prose ? 'air' : el.closest('pre') ? 'code' : el.closest('a[href]') ? 'link' : 'word';
      // Code scrolls sideways inside its block: what is cut off is not there.
      const clip = el.closest('pre, table')?.getBoundingClientRect();
      for (const m of text.matchAll(/\S+/g)) {
        const to = m.index + m[0].length;
        range.setStart(node, m.index);
        range.setEnd(node, to);
        const rects = range.getClientRects();
        for (const r of rects) {
          const l = Math.max(r.left, clip?.left ?? -Infinity), e = Math.min(r.right, clip?.right ?? Infinity);
          if (e - l < 3 || r.height < 4) continue;
          const baseline = r.top + sy + (r.height + face.fontBoundingBoxAscent - face.fontBoundingBoxDescent) / 2;
          words.push({
            x: l + sx, w: e - l, baseline, kind, font, color: cs.color, node, from: m.index, to,
            top: baseline - Math.max(xHeight, ctx.measureText(m[0]).actualBoundingBoxAscent),
            text: rects.length === 1 && l === r.left && e === r.right ? m[0] : undefined,
          });
        }
      }
    }
  }
  words.sort((a, b) => a.top - b.top);

  const column = document.querySelector('.prose')!.getBoundingClientRect(), b = button.getBoundingClientRect();
  const left = Math.max(8, column.left - 6) + sx, right = Math.min(document.documentElement.clientWidth - 8, column.right + 6) + sx;
  const goal = document.querySelector('.post-foot .claps')!.getBoundingClientRect().top + sy;

  // Beers on the way down, in the same places for everyone who reads the post
  // at this width: the dice are seeded with its path.
  let seed = [...location.pathname].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const dice = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const beers: Beer[] = [];
  for (let y = column.top + sy + 120; y < goal - 120; y += 300 + dice() * 260) {
    beers.push({ x: left + 24 + dice() * (right - left - 48), y });
  }

  return { words, beers, left, right, goal, start: { x: b.left + sx + Math.min(12, b.width / 2), y: b.top + sy } };
}
