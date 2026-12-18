// Prints the CV page (src/content/pages/resume.md) to the PDF behind its
// "Click to download" link, so the page and the PDF say the same thing.
// The PDF used to be exported by hand from a Google Doc; that Doc is gone.
//
//   node scripts/cv-pdf.mjs [--out public/files/2026/07/Costa_Fotiadis_CV.pdf] [--html out.html]
//
// Headless Brave prints an A4 page laid out like the old export: name in the
// middle of the header, location and email left, profiles right, blue section
// rules, each role's dates on the right of its title. Noto Sans, a static
// font: the site's variable Inter gets embedded as Type 3 glyphs, which space
// unevenly and trip some ATS parsers. The text stays selectable.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const root = resolve(import.meta.dirname, '..');
const out = resolve(root, opt('--out', 'public/files/2026/07/Costa_Fotiadis_CV.pdf'));

const md = (s) => String(unified().use(remarkParse).use(remarkGfm).use(remarkRehype).use(rehypeStringify).processSync(s));
const inline = (s) => md(s).trim().replace(/^<p>|<\/p>$/g, '');

// The body from the name down: the download line above it is for the web page only.
const source = readFileSync(join(root, 'src/content/pages/resume.md'), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
const lines = source.slice(source.search(/^# /m)).split('\n');
const name = lines.shift().replace(/^# /, '').trim();
while (!lines[0].trim()) lines.shift();
const contacts = lines.shift().split(' · ').map(inline);
let body = md(lines.join('\n'));

// A role is `### Title — Company`, then `**dates · place**` and an optional
// italic team line: dates go right of the title, the place right of the team.
body = body.replace(
  /<h3>(.*?)<\/h3>\s*<p><strong>(.*?)<\/strong>(?:<br>\s*<em>(.*?)<\/em>)?<\/p>/g,
  (_, title, when, team) => {
    const [dates, place = ''] = when.split(' · ');
    return `<h3><span>${title}</span><span class="when">${dates}</span></h3>` +
      (team || place ? `<p class="team"><em>${team ?? ''}</em><span>${place}</span></p>` : '');
  },
);

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${name} CV</title><style>
@page { size: A4; margin: 10mm 13mm 10mm; }
:root { --blue: #1f5a96; --muted: #555; }
* { box-sizing: border-box; }
body { margin: 0; font: 8.6pt/1.36 "Noto Sans", "Liberation Sans", sans-serif; color: #1a1a1a; }
a { color: var(--blue); }
header { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; margin-bottom: 7pt; font-size: 8.2pt; line-height: 1.4; }
header .left { color: var(--muted); }
header .right { text-align: right; }
header .left span, header .right span { display: block; }
h1 { margin: 0; font-size: 19pt; font-weight: 700; }
h2 { margin: 10pt 0 4pt; padding-bottom: 2pt; border-bottom: 1px solid var(--blue); color: var(--blue); font-size: 10.5pt; font-weight: 700; break-after: avoid; }
h3 { display: flex; justify-content: space-between; gap: 12pt; margin: 7pt 0 0; font-size: 9.4pt; font-weight: 700; break-after: avoid; }
h3 .when { white-space: nowrap; }
.team { display: flex; justify-content: space-between; gap: 12pt; margin: 0 0 2pt; color: var(--muted); font-size: 8.5pt; break-after: avoid; }
.team span { font-style: italic; white-space: nowrap; }
p { margin: 3pt 0; }
ul { margin: 2pt 0 0; padding-left: 12pt; }
li { margin: 0 0 2pt; break-inside: avoid; }
strong { font-weight: 600; }
</style></head><body>
<header>
  <div class="left">${contacts.slice(0, 2).map((c) => `<span>${c}</span>`).join('')}</div>
  <h1>${name}</h1>
  <div class="right">${contacts.slice(2).map((c) => `<span>${c}</span>`).join('')}</div>
</header>
${body}
</body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'cv-pdf-'));
try {
  const page = join(dir, 'cv.html');
  writeFileSync(page, html);
  if (opt('--html')) writeFileSync(resolve(opt('--html')), html);
  execFileSync('brave', [
    '--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${join(dir, 'profile')}`,
    '--no-pdf-header-footer', '--virtual-time-budget=3000', `--print-to-pdf=${out}`, pathToFileURL(page).href,
  ], { stdio: 'ignore' });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`wrote ${out}`);
