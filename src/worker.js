// Cloudflare Worker: liefert die statischen Dateien aus und stellt /api/recipe bereit.
// Die Rezept-Logik ist dieselbe wie in der Netlify-Funktion (Rezept-JSON-LD laden, CORS umgehen).
import recipe from '../netlify/functions/recipe.mjs';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/recipe') {
      if (request.method !== 'GET') return new Response('Method Not Allowed', { status: 405 });
      return recipe(request);
    }
    return env.ASSETS.fetch(request);
  }
};
