/* ==========================================================
   Essenplaner – Rezept-Werkzeuge
   - Markdown darstellen (Schritte, Notizen)
   - Rezepte aus Markdown/Text, JSON-LD (schema.org/Recipe) oder HTML lesen
   - Rezept als Markdown exportieren
   - Zutaten in Arbeitsschritten erkennen (für Mengenangaben im Kochmodus)
   ========================================================== */
(function (root) {
  'use strict';

  const N = root.EPNutrition || (typeof require !== 'undefined' ? require('./nutrition.js') : null);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* =========================================================
     Markdown → HTML (bewusst klein und sicher: erst escapen, dann formatieren)
     ========================================================= */
  function inline(src) {
    let h = esc(src);
    const codes = [];
    h = h.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    h = h.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, (m, pre, url) => {
      let label = url.replace(/^https?:\/\/(www\.)?/, '');
      if (label.length > 40) label = label.slice(0, 38) + '…';
      return `${pre}<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
    });
    h = h.replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/(^|[^\w])__(?=\S)(.+?)__(?!\w)/g, '$1<strong>$2</strong>');
    h = h.replace(/(^|[^*\w])\*(?=[^\s*])([^*]+?)\*(?!\*)/g, '$1<em>$2</em>');
    h = h.replace(/(^|[^\w])_(?=\S)([^_]+?)_(?!\w)/g, '$1<em>$2</em>');
    h = h.replace(/~~(?=\S)(.+?)~~/g, '<del>$1</del>');
    h = h.replace(/==(?=\S)(.+?)==/g, '<mark>$1</mark>');
    h = h.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${codes[+i]}</code>`);
    return h;
  }

  // Mehrzeiliger Text (Notizen): Überschriften, Listen, Zitate, Absätze
  function block(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    let out = '', list = null, para = [];
    const flushPara = () => { if (para.length) { out += `<p>${para.map(inline).join('<br>')}</p>`; para = []; } };
    const flushList = () => { if (list) { out += `<${list.tag}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`; list = null; } };
    lines.forEach(line => {
      const t = line.trim();
      let m;
      if (!t) { flushPara(); flushList(); return; }
      if ((m = t.match(/^(#{1,6})\s+(.*)$/))) { flushPara(); flushList(); out += `<h4 class="md-h">${inline(m[2])}</h4>`; return; }
      if (/^(-{3,}|\*{3,})$/.test(t)) { flushPara(); flushList(); out += '<hr>'; return; }
      if ((m = t.match(/^>\s?(.*)$/))) { flushPara(); flushList(); out += `<blockquote>${inline(m[1])}</blockquote>`; return; }
      if ((m = t.match(/^(?:[-•+]|\*(?=\s))\s+(.*)$/))) { flushPara(); if (!list || list.tag !== 'ul') { flushList(); list = { tag: 'ul', items: [] }; } list.items.push(m[1]); return; }
      if ((m = t.match(/^\d+[.)]\s+(.*)$/))) { flushPara(); if (!list || list.tag !== 'ol') { flushList(); list = { tag: 'ol', items: [] }; } list.items.push(m[1]); return; }
      flushList(); para.push(t);
    });
    flushPara(); flushList();
    return out;
  }

  const isStepHead = s => /^#{1,6}\s+\S/.test(s);
  const stepHeadText = s => s.replace(/^#{1,6}\s+/, '').replace(/:$/, '');

  // Schritte in Abschnitte gliedern: [{ title, steps: [{ text, n }] }]
  function stepGroups(steps) {
    const groups = [{ title: '', steps: [] }];
    let n = 0;
    (steps || []).forEach(s => {
      if (isStepHead(s)) groups.push({ title: stepHeadText(s), steps: [] });
      else groups[groups.length - 1].steps.push({ text: s, n: ++n });
    });
    return groups.filter(g => g.title || g.steps.length);
  }

  /* =========================================================
     Hilfen: HTML-Entities, Dauer, Portionen
     ========================================================= */
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', egrave: 'è', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bdquo: '„', times: '×' };
  function decode(s) {
    return String(s == null ? '' : s)
      .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d))
      .replace(/&([a-z]+\d*);/gi, (m, n) => ENT[n] != null ? ENT[n] : m);
  }
  // HTML-Fragment → Klartext (Zeilenumbrüche bleiben erhalten)
  function htmlText(s) {
    let t = String(s == null ? '' : s);
    for (let i = 0; i < 2 && /&(lt|gt|amp|#\d+);/.test(t) && !/<\w/.test(t); i++) t = decode(t); // doppelt kodiert
    t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|h\d)>/gi, '\n').replace(/<li[^>]*>/gi, '\n').replace(/<[^>]+>/g, '');
    return decode(t).replace(/ /g, ' ').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const oneLine = s => htmlText(s).replace(/\s*\n\s*/g, ' ').trim();

  // ISO-8601-Dauer „PT1H30M“ → Minuten
  function isoMinutes(d) {
    if (!d) return null;
    if (typeof d === 'number') return Math.round(d);
    const m = String(d).match(/P(?:(\d+)D)?T?(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+)S)?/i);
    if (!m || !m[0] || m[0] === 'P' || m[0] === 'PT') return textMinutes(d);
    const v = (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) + (+m[4] || 0) / 60;
    return v ? Math.round(v) : null;
  }
  // „1 Std. 20 Min.“ / „45 min“ → Minuten
  function textMinutes(s) {
    const t = String(s || '');
    const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:std|stunde|h\b|hour)/i);
    const m = t.match(/(\d+)\s*(?:min|minute)/i);
    let v = 0;
    if (h) v += parseFloat(h[1].replace(',', '.')) * 60;
    if (m) v += +m[1];
    if (!h && !m) { const n = t.match(/^\s*(\d+)\s*$/); if (n) v = +n[1]; }
    return v ? Math.round(v) : null;
  }
  function yieldServings(y) {
    const arr = Array.isArray(y) ? y : [y];
    for (const v of arr) {
      if (typeof v === 'number' && v > 0) return Math.round(v);
      const m = String(v || '').match(/\d+/);
      if (m && +m[0] > 0 && +m[0] <= 50) return +m[0];
    }
    return null;
  }

  /* =========================================================
     schema.org/Recipe (JSON-LD)
     ========================================================= */
  function isRecipe(o) {
    if (!o || typeof o !== 'object') return false;
    const t = [].concat(o['@type'] || []).map(String);
    return t.some(x => /(^|[/#:])Recipe$/i.test(x));
  }
  function findRecipeNode(data, depth) {
    depth = depth || 0;
    if (!data || typeof data !== 'object' || depth > 6) return null;
    if (Array.isArray(data)) { for (const x of data) { const r = findRecipeNode(x, depth + 1); if (r) return r; } return null; }
    if (isRecipe(data)) return data;
    for (const k of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
      if (data[k]) { const r = findRecipeNode(data[k], depth + 1); if (r) return r; }
    }
    return null;
  }
  function parseJsonLoose(txt) {
    const t = String(txt).trim().replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/^\s*\/\/.*$/mg, '');
    try { return JSON.parse(t); } catch (e) { /* weiter */ }
    try { return JSON.parse(t.replace(/[\u0000-\u001f]+/g, ' ')); } catch (e) { return null; }
  }
  function extractRecipeFromHtml(html) {
    const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = re.exec(String(html)))) {
      const data = parseJsonLoose(m[1]);
      const r = findRecipeNode(data);
      if (r) return r;
    }
    return null;
  }

  function flattenInstructions(ins) {
    const out = [];
    const pushText = t => htmlText(t).split('\n').map(s => s.replace(/^(\d+[.)]|[-•])\s+/, '').trim()).filter(Boolean).forEach(s => out.push(s));
    const walk = x => {
      if (!x) return;
      if (typeof x === 'string') return pushText(x);
      if (Array.isArray(x)) return x.forEach(walk);
      if (typeof x !== 'object') return;
      const t = [].concat(x['@type'] || []).map(String);
      if (t.some(y => /HowToSection/i.test(y)) || (x.itemListElement && !x.text)) {
        if (x.name) out.push('## ' + oneLine(x.name));
        return walk(x.itemListElement || x.steps);
      }
      if (x.text || x.description) return pushText(x.text || x.description);
      if (x.name) pushText(x.name);
    };
    walk(ins);
    return out;
  }

  function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  // Recipe-Knoten → Entwurf für den Editor
  function fromSchema(r, url) {
    const ings = [].concat(r.recipeIngredient || r.ingredients || [])
      .flatMap(x => typeof x === 'string' ? htmlText(x).split('\n') : [oneLine(x && (x.text || x.name))])
      .map(s => s.trim()).filter(Boolean);
    const steps = flattenInstructions(r.recipeInstructions || r.instructions);
    const prep = isoMinutes(r.prepTime), cook = isoMinutes(r.cookTime);
    const time = isoMinutes(r.totalTime) || ((prep || 0) + (cook || 0)) || null;
    const src = url || r.url || (r.mainEntityOfPage && (r.mainEntityOfPage['@id'] || r.mainEntityOfPage)) || '';
    const notes = [];
    const desc = htmlText(r.description || '');
    if (desc) notes.push(desc);
    if (typeof src === 'string' && /^https?:/.test(src)) notes.push(`Quelle: [${hostOf(src) || 'Link'}](${src})`);
    return {
      name: oneLine(r.name || r.headline || '') || 'Importiertes Rezept',
      servings: yieldServings(r.recipeYield || r.yield) || 2,
      time,
      ingredients: ings.map(N.parseIngredientLine).filter(Boolean),
      steps,
      notes: notes.join('\n\n')
    };
  }

  /* =========================================================
     Markdown / Freitext → Rezept
     ========================================================= */
  function classifyHeading(t) {
    const s = t.toLowerCase();
    if (/zutat|ingredient|einkauf|du brauchst|man braucht/.test(s)) return 'ing';
    if (/zubereitung|anleitung|schritt|so geht|so wird|instruction|method|direction|preparation|vorbereitung|kochen|ablauf/.test(s)) return 'steps';
    if (/notiz|tipp|hinweis|note|tip|variant|anmerkung|info/.test(s)) return 'notes';
    return null;
  }
  function parseRecipeText(text) {
    const lines = String(text || '').replace(/\r/g, '').replace(/\t/g, ' ').split('\n');
    const r = { name: '', servings: null, time: null, carb: '', protein: '', ingredients: [], steps: [], notes: [] };
    const intro = [];
    let section = 'intro';
    for (const line of lines) {
      const t = line.trim();
      let m;
      // Überschrift: # …, **…**, oder kurze Zeile mit Doppelpunkt, die nach Abschnitt klingt
      const h = t.match(/^(#{1,6})\s+(.+)$/) || (m = t.match(/^\*\*([^*]+)\*\*:?$/)) && ['', '##', m[1]] ||
        (t.length < 40 && /:$/.test(t) && classifyHeading(t) ? ['', '##', t] : null);
      if (h) {
        const title = h[2].replace(/[*_]/g, '').replace(/:$/, '').trim();
        const kw = classifyHeading(title);
        if (!r.name && h[1].length === 1 && !kw) { r.name = title; continue; }
        if (kw) { section = kw; continue; }
        if (!r.name && section === 'intro') { r.name = title; continue; }
        if (section === 'ing') r.ingredients.push('## ' + title);
        else if (section === 'steps') r.steps.push('## ' + title);
        else (section === 'notes' ? r.notes : intro).push(t);
        continue;
      }
      if (section !== 'steps') {
        const meta = t.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '');
        if ((m = meta.match(/^(portionen|personen|servings|ergibt|menge|für)\s*:?\s*(?:für\s*)?(\d+)/i))) { r.servings = +m[2]; continue; }
        if ((m = meta.match(/^(zeit|dauer|zubereitungszeit|gesamtzeit|arbeitszeit|kochzeit|time|total time)\s*:\s*(.+)$/i))) { r.time = textMinutes(m[2]); continue; }
        if ((m = meta.match(/^(kohlenhydrat\w*|kh|carb\w*)\s*:\s*(.+)$/i))) { r.carb = m[2].trim(); continue; }
        if ((m = meta.match(/^(protein\w*|eiweiß\w*)\s*:\s*(.+)$/i))) { r.protein = m[2].trim(); continue; }
      }
      if (!t) { if (section === 'notes') r.notes.push(''); continue; }
      if (section === 'ing') r.ingredients.push(t);
      else if (section === 'steps') r.steps.push(t.replace(/^(?:\d+[.)]|[-•+]|\*(?=\s))\s*/, ''));
      else if (section === 'notes') r.notes.push(line.replace(/\s+$/, ''));
      else if (!r.name) r.name = t.replace(/^#+\s*/, '');
      else intro.push(t);
    }
    // Ohne Abschnitte: Zeilen mit Mengen werden Zutaten, der Rest Zubereitung
    if (!r.ingredients.length && !r.steps.length && intro.length) {
      intro.splice(0).forEach(t => {
        const ing = N.parseIngredientLine(t);
        const looksIng = /^[-*•+]\s/.test(t) || (ing && ing.amount !== null && t.length < 70);
        if (looksIng) r.ingredients.push(t); else r.steps.push(t.replace(/^(?:\d+[.)]|[-•+])\s*/, ''));
      });
    }
    const notes = [intro.join('\n'), r.notes.join('\n').trim()].filter(Boolean).join('\n\n');
    return {
      name: r.name || 'Neues Rezept',
      servings: r.servings || 2,
      time: r.time,
      carb: r.carb, protein: r.protein,
      ingredients: r.ingredients.map(N.parseIngredientLine).filter(Boolean),
      steps: r.steps.filter(Boolean),
      notes
    };
  }

  // Beliebige Eingabe: URL-Seite (HTML), JSON(-LD) oder Markdown/Text
  function parseAny(text, url) {
    const t = String(text || '').trim();
    if (!t) return null;
    if (/application\/ld\+json/i.test(t) || /^<!doctype|^<html/i.test(t)) {
      const node = extractRecipeFromHtml(t);
      if (node) return fromSchema(node, url);
    }
    if (/^[[{]/.test(t)) {
      const data = parseJsonLoose(t);
      const node = findRecipeNode(data);
      if (node) return fromSchema(node, url);
    }
    return parseRecipeText(t);
  }

  /* =========================================================
     Rezept → Markdown
     ========================================================= */
  function toMarkdown(meal) {
    const out = [`# ${meal.name}`, ''];
    const meta = [`Portionen: ${meal.servings}`];
    if (meal.time) meta.push(`Zeit: ${meal.time} Min.`);
    if (meal.carb) meta.push(`Kohlenhydrate: ${meal.carb}`);
    if (meal.protein) meta.push(`Protein: ${meal.protein}`);
    out.push(meta.join('  \n'), '');
    if (meal.ingredients.length) {
      out.push('## Zutaten', '');
      meal.ingredients.forEach(i => out.push(i.head ? `\n### ${i.name}\n` : `- ${N.formatIngredient(i)}`));
      out.push('');
    }
    if (meal.steps.length) {
      out.push('## Zubereitung', '');
      let n = 0;
      meal.steps.forEach(s => out.push(isStepHead(s) ? `\n### ${stepHeadText(s)}\n` : `${++n}. ${s}`));
      out.push('');
    }
    if (meal.notes) out.push('## Notizen', '', meal.notes, '');
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  /* =========================================================
     Zutaten in einem Arbeitsschritt finden
     ========================================================= */
  const STOP = new Set(('frisch frische frischer frisches gehackt gehackte gehackter klein kleine kleiner kleines groß große großer grosse gross ' +
    'fein feine gewürfelt gewürfelte getrocknet getrocknete gemahlen gemahlener gerieben geriebener geriebene tk bio etwa ca oder und nach ' +
    'geschmack etwas evtl optional zum zur für fuer die der das den dem des ein eine einer mit ohne aus von in im rot rote roter gelb gelbe ' +
    'grün grüne weiß weiße weiss weisse schwarz schwarzer schwarze mittelgroß mittelgroße mittelgrosse reif reife gekocht gekochte roh rohe ' +
    'geschält geschälte halbiert gewaschen dose dosen glas stück stk pck packung zehe zehen bund scheibe scheiben prise prisen handvoll becher ' +
    'el tl g kg ml l tasse tassen x zimmerwarm kalt kalte warm warmes weich weiche flüssig flüssige natur extra nativ nativen nativem').split(' '));
  const WORD_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]+/g;
  function stem(w) {
    w = w.toLowerCase().replace(/ß/g, 'ss');
    if (w === 'eier') return 'ei';
    if (w.length > 4) w = w.replace(/(en|er|n|e|s)$/, '');
    return w;
  }
  function ingredientWords(name) {
    const words = (N.norm(name).match(WORD_RE) || []).filter(w => !STOP.has(w) && w.length >= 2);
    return words.map((w, i) => ({ stem: stem(w), raw: w.replace(/ß/g, 'ss'), main: i === words.length - 1 }));
  }
  function wordScore(sw, iw) {
    if (sw === iw) return 3;
    const [short, long] = sw.length <= iw.length ? [sw, iw] : [iw, sw];
    if (long.endsWith(short) && (short.length >= 3 || short === 'öl')) return 2; // „Reis“ ↔ „Basmatireis“
    if (long.startsWith(short) && short.length >= 5) return 1;                  // „Hähnchen“ ↔ „Hähnchenbrust“
    return 0;
  }
  function buildMatcher(ingredients) {
    const list = (ingredients || []).map((ing, idx) => ({ idx, words: ing && !ing.head ? ingredientWords(ing.name) : [] })).filter(x => x.words.length);
    return word => {
      const sw = stem(word), sr = word.toLowerCase().replace(/ß/g, 'ss');
      if (sw.length < 2) return [];
      const cap = /^[A-ZÄÖÜ]/.test(word);
      const hits = [];
      list.forEach(it => {
        let best = 0;
        it.words.forEach(w => {
          let s = Math.max(wordScore(sw, w.stem), wordScore(sr, w.raw));
          if (!s || (s < 3 && !cap)) return; // unscharfe Treffer nur bei Substantiven (Großschreibung)
          s += (w.main ? 0.5 : 0) + (cap ? 0.2 : 0);
          if (s > best) best = s;
        });
        if (best) hits.push({ idx: it.idx, score: best });
      });
      return hits;
    };
  }

  // Thermomix-Einstellungen, z. B. „5 Sek./Stufe 5“, „10 Min./100°C/Linkslauf/Stufe 1“
  const TM_RE = /\d+(?:[.,]\d+)?\s*(?:Sek\.?|Sekunden|Min\.?|Minuten)(?:\s*\/\s*(?:\d+\s*°\s*C?|Varoma))?(?:\s*\/\s*(?:Linkslauf|⟲|„?Linkslauf“?))?\s*\/\s*(?:Linkslauf\s*\/\s*)?(?:Stufe\s*\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?|Sanftrührstufe|Teigknetstufe|Knetstufe|Turbo|Stufe\s*„?\w+“?)/gi;
  const DUR_RE = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|bis)\s*(\d+(?:[.,]\d+)?))?\s*(Sekunden|Sekunde|Sek\.?|Minuten|Minute|Min\.?|Stunden|Stunde|Std\.?)(?![A-Za-zäöü])/gi;
  function durationSeconds(numStr, unit) {
    const n = parseFloat(String(numStr).replace(',', '.'));
    if (!n) return 0;
    const u = unit.toLowerCase();
    return Math.round(n * (u.startsWith('sek') ? 1 : u.startsWith('st') ? 3600 : 60));
  }
  function firstDuration(text) {
    DUR_RE.lastIndex = 0;
    const m = DUR_RE.exec(text);
    DUR_RE.lastIndex = 0;
    return m ? durationSeconds(m[1], m[3]) : 0;
  }

  // Text-Knoten in einem Element durchgehen und Treffer ersetzen (DOM, nur im Browser)
  function textNodes(rootEl, skip) {
    const out = [];
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        const c = n.parentElement && n.parentElement.closest(skip);
        return c && c !== rootEl && rootEl.contains(c) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) out.push(walker.currentNode);
    return out;
  }
  function replaceIn(node, matches) { // matches: [{ start, end, el }] sortiert
    if (!matches.length) return;
    const text = node.nodeValue, frag = document.createDocumentFragment();
    let last = 0;
    matches.forEach(m => { frag.append(text.slice(last, m.start), m.el); last = m.end; });
    frag.append(text.slice(last));
    node.replaceWith(frag);
  }
  function wrapRegex(rootEl, re, skip, make) {
    textNodes(rootEl, skip).forEach(node => {
      const ms = [];
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(node.nodeValue))) { const el = make(m); if (el) ms.push({ start: m.index, end: m.index + m[0].length, el }); }
      replaceIn(node, ms);
    });
  }

  /**
   * Schritt-Text im Element anreichern:
   *  - Thermomix-Einstellungen und Zeitangaben werden zu antippbaren Timern
   *  - erkannte Zutaten bekommen die (umgerechnete) Menge daneben
   * fmt(ing) → { amt, name }. Gibt die Indizes der erkannten Zutaten zurück.
   */
  function annotateStep(el, ingredients, fmt, opts) {
    opts = opts || {};
    const SKIP = 'a, code, .tm, .timer-link, .ing-ref';
    if (opts.timers !== false) {
      wrapRegex(el, TM_RE, SKIP, m => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'tm';
        const secs = firstDuration(m[0]);
        if (secs) b.dataset.timer = secs;
        b.textContent = m[0];
        return b;
      });
      wrapRegex(el, DUR_RE, SKIP, m => {
        const secs = durationSeconds(m[1], m[3]);
        if (!secs) return null;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'timer-link'; b.dataset.timer = secs;
        b.textContent = m[0];
        return b;
      });
    }
    // Zutaten: alle Kandidaten sammeln, dann je Zutat den besten Treffer nehmen
    const match = buildMatcher(ingredients);
    const nodes = textNodes(el, SKIP);
    const cands = [];
    nodes.forEach((node, ni) => {
      WORD_RE.lastIndex = 0;
      let m;
      while ((m = WORD_RE.exec(node.nodeValue))) {
        match(m[0]).forEach(h => cands.push({ ni, start: m.index, end: m.index + m[0].length, word: m[0], idx: h.idx, score: h.score }));
      }
    });
    cands.sort((a, b) => b.score - a.score || a.ni - b.ni || a.start - b.start);
    const usedIng = new Set(), usedPos = new Set(), chosen = [];
    cands.forEach(c => {
      const pos = c.ni + ':' + c.start;
      if (usedIng.has(c.idx) || usedPos.has(pos)) return;
      usedIng.add(c.idx); usedPos.add(pos); chosen.push(c);
    });
    const byNode = new Map();
    chosen.forEach(c => {
      const ing = ingredients[c.idx];
      const x = fmt(ing);
      const span = document.createElement('span');
      span.className = 'ing-ref';
      span.tabIndex = 0;
      span.dataset.tip = [x.amt, x.name].filter(Boolean).join(' ');
      span.dataset.ing = c.idx;
      span.append(c.word);
      if (x.amt) { const s = document.createElement('small'); s.className = 'ing-ref__amt'; s.textContent = x.amt; span.append(s); }
      if (!byNode.has(c.ni)) byNode.set(c.ni, []);
      byNode.get(c.ni).push({ start: c.start, end: c.end, el: span });
    });
    byNode.forEach((ms, ni) => replaceIn(nodes[ni], ms.sort((a, b) => a.start - b.start)));
    return chosen.map(c => c.idx).sort((a, b) => a - b);
  }

  const api = { inline, block, stepGroups, isStepHead, stepHeadText, parseAny, parseRecipeText, fromSchema, findRecipeNode, extractRecipeFromHtml, toMarkdown, buildMatcher, annotateStep, isoMinutes, textMinutes, htmlText, firstDuration, hostOf };
  root.EPRecipe = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
