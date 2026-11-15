// Cloudflare Workers entry point. Static files from the Vite build (dist/)
// are served by Workers Static Assets (see wrangler.jsonc); only /api/*
// requests reach this script, and they run the same shared handler the
// Node/Express server uses (server/api.js).
import { handleApiRequest } from '../server/api.js';

export default {
  async fetch(request, env) {
    const response = await handleApiRequest(request, env);
    if (response) return response;

    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'not_found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
