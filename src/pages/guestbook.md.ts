import type { APIRoute } from 'astro';
import { matsOnTheTable } from '../lib/mats-build';
import { guestbookMarkdown } from '../lib/markdown';

export const GET: APIRoute = async () => {
  return new Response(guestbookMarkdown(await matsOnTheTable()), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
