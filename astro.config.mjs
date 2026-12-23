import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { rehypeHeadingIds } from '@astrojs/markdown-remark';
import rewriteLinks from './src/lib/remark-rewrite-links.mjs';
import headingAnchors from './src/lib/rehype-heading-anchors.mjs';
import { draftSlugs } from './src/lib/drafts.mjs';
import { lastmods } from './src/lib/lastmod.mjs';

// Drafts render (noindex) but stay out of the sitemap.
const drafts = draftSlugs();
const slugOf = (page) => new URL(page).pathname.replace(/^\/|\/$/g, '');
const notDraft = (page) => !drafts.has(slugOf(page));
// Posts and pages say when they last changed; the rest have no date to give.
const dates = lastmods();
const withDate = (item) => (dates.has(slugOf(item.url)) ? { ...item, lastmod: dates.get(slugOf(item.url)) } : item);

// Canonical URLs always point at the real domain, even while the site is
// previewed on a Railway-generated one.
export default defineConfig({
  site: 'https://www.costafotiadis.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap({ filter: notDraft, serialize: withDate })],
  markdown: {
    remarkPlugins: [rewriteLinks],
    rehypePlugins: [rehypeHeadingIds, headingAnchors],
    shikiConfig: { theme: 'night-owl', wrap: false },
  },
});
