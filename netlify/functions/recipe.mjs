// Netlify-Funktion: lädt eine Rezeptseite und gibt das schema.org/Recipe (JSON-LD) zurück.
// Nötig, weil der Browser fremde Seiten wegen CORS nicht direkt lesen darf.
// Aufruf: /.netlify/functions/recipe?url=https://…

const BLOCKED_HOST = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?f[cd]|.*\.local$|.*\.internal$|.*\.localhost$)/i;
const MAX_BYTES = 4_000_000;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': status === 200 ? 'public, max-age=3600' : 'no-store' }
});

function isRecipe(o) {
  if (!o || typeof o !== 'object') return false;
  return [].concat(o['@type'] || []).map(String).some(t => /(^|[/#:])Recipe$/i.test(t));
}
function findRecipe(data, depth = 0) {
  if (!data || typeof data !== 'object' || depth > 6) return null;
  if (Array.isArray(data)) { for (const x of data) { const r = findRecipe(x, depth + 1); if (r) return r; } return null; }
  if (isRecipe(data)) return data;
  for (const k of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    if (data[k]) { const r = findRecipe(data[k], depth + 1); if (r) return r; }
  }
  return null;
}
function parseLoose(txt) {
  const t = String(txt).trim().replace(/^<!\[CDATA\[|\]\]>$/g, '');
  try { return JSON.parse(t); } catch { /* weiter */ }
  try { return JSON.parse(t.replace(/[\u0000-\u001f]+/g, ' ')); } catch { return null; }
}
function extract(html) {
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const r = findRecipe(parseLoose(m[1]));
    if (r) return r;
  }
  return null;
}
// Nur die Felder zurückgeben, die die App braucht
function slim(r) {
  const keep = ['@type', 'name', 'headline', 'description', 'recipeYield', 'yield', 'totalTime', 'prepTime', 'cookTime',
    'recipeIngredient', 'ingredients', 'recipeInstructions', 'instructions', 'recipeCategory', 'recipeCuisine', 'keywords', 'url'];
  const out = {};
  keep.forEach(k => { if (r[k] != null) out[k] = r[k]; });
  return out;
}

export default async (req) => {
  const raw = new URL(req.url).searchParams.get('url') || '';
  let target;
  try { target = new URL(raw); } catch { return json({ error: 'Ungültiger Link.' }, 400); }
  if (!/^https?:$/.test(target.protocol) || BLOCKED_HOST.test(target.hostname) || /^\d+$/.test(target.hostname)) {
    return json({ error: 'Dieser Link ist nicht erlaubt.' }, 400);
  }

  let res;
  try {
    res = await fetch(target, {
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'de-DE,de;q=0.9,en;q=0.7'
      }
    });
  } catch (e) {
    return json({ error: 'Die Seite ist nicht erreichbar.' }, 502);
  }
  if (res.url && BLOCKED_HOST.test(new URL(res.url).hostname)) return json({ error: 'Dieser Link ist nicht erlaubt.' }, 400);
  if (!res.ok) return json({ error: `Die Seite antwortet mit Fehler ${res.status}.` }, 502);

  const html = (await res.text()).slice(0, MAX_BYTES);
  const recipe = extract(html);
  if (!recipe) {
    return json({ error: 'Auf dieser Seite wurde kein Rezept gefunden. Tipp: Rezepttext kopieren und unter „Text“ einfügen.' }, 422);
  }
  return json({ recipe: slim(recipe), url: res.url || target.href });
};
