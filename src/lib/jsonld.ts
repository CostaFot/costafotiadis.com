import type { CollectionEntry } from 'astro:content';
import { SITE, FOOTER } from './site';

// Structured data (schema.org JSON-LD) in the head of every published post
// and of the /me/ page, so search engines read the page's type, author and
// dates off the page instead of guessing them. Drafts carry none (they are
// noindex anyway).

// The author: the /me/ page plus the profiles in the footer.
export const PERSON = {
  '@type': 'Person',
  name: SITE.title,
  url: `${SITE.url}/me/`,
  sameAs: FOOTER.filter((l) => l.href.startsWith('https://')).map((l) => l.href),
};

export function blogPosting(
  entry: CollectionEntry<'posts'>,
  { url, description, image }: { url: string; description: string; image?: string },
) {
  const d = entry.data;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: d.title,
    description,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    datePublished: d.date_published.toISOString(),
    dateModified: (d.date_updated ?? d.date_published).toISOString(),
    author: PERSON,
    image: image ? [image] : undefined, // the 1200 px hero, as og:image; none without a hero
    keywords: d.tags.length ? d.tags.join(', ') : undefined,
    inLanguage: 'en',
  };
}

// The page PERSON.url points at (/me/): a ProfilePage about the author, with
// the portrait as their picture.
export const isProfilePage = (slug: string) => new URL(PERSON.url).pathname === `/${slug}/`;

export function profilePage({ url, description, image }: { url: string; description: string; image?: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url,
    mainEntity: { ...PERSON, description, image },
    inLanguage: 'en',
  };
}

// For a <script type="application/ld+json">: `<` escaped so nothing in a
// title can close the tag early.
export const ldJson = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c');
