// When each post and page last changed, by slug, read off the frontmatter: the
// sitemap's <lastmod>. astro.config.mjs runs outside the content layer, so this
// reads the files, like drafts.mjs.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { POSTS_DIR } from './drafts.mjs';

const PAGES_DIR = 'src/content/pages';

export function lastmods(dirs = [POSTS_DIR, PAGES_DIR]) {
  const out = new Map();
  for (const dir of dirs) {
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.md')) continue;
      const fm = readFileSync(join(dir, f), 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
      const field = (key) => fm.match(new RegExp(`^${key}:\\s*["']?([^\\s"']+)`, 'm'))?.[1];
      const date = field('date_updated') ?? field('date_published');
      if (field('slug') && date) out.set(field('slug'), new Date(date).toISOString());
    }
  }
  return out;
}
