// Cloudflare-Pages-Funktion: /api/recipe?url=https://…
// Nutzt dieselbe Logik wie die Netlify-Funktion (Rezept-JSON-LD laden, CORS umgehen).
import handler from '../../netlify/functions/recipe.mjs';

export const onRequestGet = ({ request }) => handler(request);
