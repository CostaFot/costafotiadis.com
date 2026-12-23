import type { APIRoute } from 'astro';
import { deskData } from '../lib/desk';
import { statsMarkdown } from '../lib/markdown';

export const GET: APIRoute = async () => {
  const { installs } = await deskData();
  return new Response(statsMarkdown(installs), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
