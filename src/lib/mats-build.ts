// The mats on the table as of the build, for /guestbook/ and /guestbook.md.
// Fails soft like the beer counts: no network, an empty table, and the page's
// script fills it in the browser. settled=1 leaves out the last day's mats: they go up
// unread, and what a build bakes in stays until the next one. CLAPS_API points a local build at a mock.
import { SITE } from './site';
import { PAGE, type Mat } from './mats';

const api = process.env.CLAPS_API || SITE.clapsApi;

export interface Table { mats: Mat[]; total: number; agents: number }
let cache: Promise<Table> | undefined;
export function matsOnTheTable(): Promise<Table> {
  cache ??= (async () => {
    try {
      const res = await fetch(`${api}/mats?limit=${PAGE}&settled=1`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as Table;
    } catch (e) {
      console.warn(`[mats] no beer mats (${e instanceof Error ? e.message : e}); the guestbook is built empty`);
      return { mats: [], total: 0, agents: 0 };
    }
  })();
  return cache;
}
