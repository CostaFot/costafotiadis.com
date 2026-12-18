import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import thingsTags from './data/things-tags.json';

// Frontmatter keys are the ones scripts/convert.js emits from the Ghost export.
// `slug` is the Ghost URL path and must stay stable; the glob loader uses it
// as the entry id.
const shared = ({ image }: { image: () => z.ZodTypeAny }) => ({
  title: z.string(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  date_published: z.coerce.date(),
  date_updated: z.coerce.date().optional(),
  feature_image: image().optional(),
  original_url: z.string().url().optional(),
});

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  schema: (ctx) =>
    z.object({
      ...shared(ctx),
      tags: z.array(z.string()).default([]),
      excerpt: z.string().optional(),
      // Ghost's per-post meta description; used for <meta name="description"> only.
      description: z.string().optional(),
      // Send this post to the newsletter. scripts/newsletter.mjs mails a post
      // the first time a push turns this on; the site itself ignores it.
      email: z.boolean().default(false),
      // false keeps the post out of /tag/popular/, the 🍺 chip count and
      // `## Most beers` whatever its beer count; the beer button on the post
      // is unaffected. Set on the Medium stories seeded with their clappers.
      popular: z.boolean().default(true),
      // A post being written. It renders at /<slug>/ (noindex, with a note,
      // no Markdown twin) so it can be read, and stays out of everything that
      // lists posts: the homepage, tag pages, RSS, the sitemap, /index.md,
      // /llms.txt, search, the Pangram check and the newsletter. Publishing
      // is deleting the line. scripts/new-post.mjs writes it.
      draft: z.boolean().default(false),
      // The line the toast opens with when a reader has found every meme gag
      // on the post (src/components/gags/), e.g. "Acceptance unlocked". Left
      // out, the toast just says all of them were found.
      eggs_done: z.string().optional(),
    }),
});

// A window on the /projects/ desktop (src/components/Projects.astro). A
// project without an image gets a terminal in its window instead.
const project = ({ image }: { image: () => z.ZodTypeAny }) =>
  z.object({
    title: z.string(),
    blurb: z.string().optional(), // backticks and [text](href) links are rendered
    // The page's Markdown body is this window: a terminal showing it through
    // glow. One window at most.
    body: z.boolean().optional(),
    image: image().optional(),
    // A short muted loop under public/projects/, played in place of the image,
    // which becomes its poster.
    video: z.string().regex(/^\/projects\/[\w.-]+\.(mp4|webm)$/).optional(),
    alt: z.string().default(''),
    // What stays in view when the window crops the image (CSS object-position).
    focus: z.string().optional(),
    // Live numbers in a terminal in place of the image (src/lib/desk.ts);
    // the image stands in when the build could not get them.
    live: z.enum(['stats', 'graveyard']).optional(),
    links: z.array(z.object({ label: z.string(), href: z.string() })).default([]),
  });

// A row on the /elsewhere/ page: a newsletter issue that linked a post, a talk,
// a podcast. `post` names the post it featured (the build checks the slug
// exists, see src/lib/elsewhere.ts) and the row takes its title; a row with
// no post (a talk) needs a `title` of its own.
const appearance = ({ image }: { image: () => z.ZodTypeAny }) =>
  z
    .object({
      where: z.string(), // "Android Weekly #624", "Google I/O 2026"
      href: z.string().url(),
      date: z.coerce.date(),
      post: z.string().regex(/^[a-z0-9-]+$/).optional(),
      title: z.string().optional(),
      note: z.string().optional(), // backticks and [text](href) links are rendered
      image: image().optional(), // a slide, a screenshot; shown above the row
      alt: z.string().default(''),
    })
    .refine((a) => a.post || a.title, 'an appearance needs a post slug or a title');

const pages = defineCollection({
  loader: glob({ base: './src/content/pages', pattern: '**/*.md' }),
  schema: (ctx) =>
    z.object({
      ...shared(ctx),
      // The page's <meta name="description"> and share-card text; the site's tagline without it.
      description: z.string().optional(),
      // Rendered as a small circle above the body (the /me/ page).
      portrait: ctx.image().optional(),
      // The /projects/ desktop: one workspace per group, one window per project.
      // The page body is not rendered on its own there; a `body: true` window shows it.
      groups: z
        .array(z.object({ name: z.string(), note: z.string().optional(), projects: z.array(project(ctx)) }))
        .optional(),
      // Appearance groups rendered after the body, one rail stamp per group (the /elsewhere/ page).
      elsewhere: z
        .array(z.object({ name: z.string(), note: z.string().optional(), items: z.array(appearance(ctx)) }))
        .optional(),
    }),
});

// The things feed (/things/): one JSON per entry, written by scripts/things/capture.js
// through the /things skill. A port of the validator the old CostaFot/things repo had:
// unknown keys, a wrong type combination, an unknown tag or a missing image all fail
// the build, so a bad entry never renders wrong. `date` stays a string: it is the
// writer's wall clock with its offset, and the page groups by its literal date part.
const THING_ID = /^\d{8}_\d{6}(_\d+)?$/;
const ISO_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;
const isoDate = z.string().regex(ISO_OFFSET, 'ISO date with an explicit offset (no Z)').refine((d) => !Number.isNaN(Date.parse(d)), 'date does not parse');
const things = defineCollection({
  loader: glob({ base: './src/content/things', pattern: '*.json' }),
  schema: ({ image }) =>
    z
      .object({
        schema: z.literal(1),
        id: z.string().regex(THING_ID, 'id must be YYYYMMDD_HHMMSS'),
        date: isoDate,
        type: z.enum(['idea', 'note', 'link', 'photo', 'video']),
        source: z.enum(['claude', 'telegram']),
        text: z.string(),
        text_raw: z.string().optional(),
        url: z.string().url().optional(),
        title: z.string().optional(),
        preview: z.object({ src: image(), origin: z.string() }).optional(),
        image: image().optional(),
        // Videos live on the Railway volume, not in git: media/<id>.<ext>, served at /media/.
        video: z.string().regex(/^media\/\d{8}_\d{6}(_\d+)?\.(mp4|webm|mov)$/).optional(),
        poster: z.string().regex(/^media\/\d{8}_\d{6}(_\d+)?\.jpg$/).optional(),
        tags: z.array(z.string().refine((t) => t in thingsTags, (t) => ({ message: `unknown tag "${t}" (add it to src/data/things-tags.json)` }))).default([]),
        claude: z.object({ summary: z.string().trim().min(1), model: z.string(), at: isoDate }).optional(),
        // The Linear issue an idea also opened (capture.js does it). Kept in the entry only; nothing on the site renders it (Linear is private, 2026-09-16).
        issue: z.object({ id: z.string().regex(/^[A-Z][A-Z0-9]*-\d+$/, 'a Linear identifier like COS-12'), url: z.string().url() }).optional(),
        migrated: z.literal(true).optional(),
        date_precision: z.literal('day').optional(),
      })
      .strict()
      .superRefine((e, ctx) => {
        const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
        if ((e.type === 'idea' || e.type === 'note') && !e.text.trim()) fail('text must not be empty');
        if (e.text_raw !== undefined && e.text_raw === e.text) fail('text_raw must differ from text');
        if (e.issue !== undefined && e.type !== 'idea') fail('issue only allowed on idea');
        if (e.type === 'link') {
          if (!e.url) fail('link needs url');
          if (!e.title?.trim()) fail('link needs title');
        } else if (e.url !== undefined || e.title !== undefined || e.preview !== undefined) fail('url/title/preview only allowed on link');
        if (e.type === 'photo') {
          if (!e.image) fail('photo needs image');
        } else if (e.image !== undefined) fail('image only allowed on photo');
        if (e.type === 'video') {
          if (!e.video?.startsWith(`media/${e.id}.`)) fail(`video path must be media/${e.id}.<ext>`);
          if (e.poster !== undefined && e.poster !== `media/${e.id}.jpg`) fail(`poster must be media/${e.id}.jpg`);
        } else if (e.video !== undefined || e.poster !== undefined) fail('video/poster only allowed on video');
      }),
});

export const collections = { posts, pages, things };
