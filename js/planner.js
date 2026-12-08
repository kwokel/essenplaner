/* ==========================================================
   Planungslogik: Wiederholungs-Markierung, Abwechslungs-Score
   und automatisches Befüllen. Reine Funktionen (auch in Node testbar).

   Rezept-Kategorien (meal.type):
     haupt       Hauptgericht – vollständige Mahlzeit
     komponente  Braucht Beilage (z. B. Hähnchenschnitzel) – wird mit einer Beilage kombiniert
     beilage     Beilage – nur in Kombination mit einer „komponente“
     leicht      Leichte Kost

   Plätze pro Tag (fest verteilt):
     haupt  → vollständige Mahlzeit: Hauptgericht ODER Komponente + Beilage (day.beilage)
     neben  → leichte Kost

   Fixierte Plätze (day.fix = { haupt, beilage, neben }) bleiben beim Füllen stehen,
   der Rest wird um sie herum neu geplant.
   ========================================================== */
(function (root) {
  'use strict';

  const NUM_DAYS = 21;
  const SLOTS = ['haupt', 'neben'];
  const TYPES = ['haupt', 'komponente', 'beilage', 'leicht'];
  const k = s => (root.EPNutrition ? root.EPNutrition.sourceKey(s) : String(s || '').trim().toLowerCase());

  function isCompatible(meal, slot) {
    if (!meal) return false;
    const t = meal.type;
    if (slot === 'haupt') return t === 'haupt' || t === 'komponente';
    if (slot === 'neben') return t === 'leicht';
    if (slot === 'beilage') return t === 'beilage';
    return false;
  }
  const needsSide = meal => !!meal && meal.type === 'komponente';

  function byId(meals) {
    const m = new Map();
    (meals || []).forEach(x => m.set(x.id, x));
    return m;
  }
  const fixOf = d => (d && d.fix) || {};

  /* ---------- „Ansicht“ eines Platzes: Gericht (+ Beilage) mit wirksamen Quellen ---------- */
  function combo(main, side) {
    if (!main) return null;
    const s = needsSide(main) ? side : null;
    return {
      id: main.id,
      sideId: s ? s.id : null,
      carb: (s && s.carb) || main.carb || '',
      protein: main.protein || (s && s.protein) || ''
    };
  }
  function slotView(d, slot, map) {
    if (!d || !d[slot]) return null;
    const m = map.get(d[slot]);
    if (!m) return null;
    return slot === 'haupt' ? combo(m, d.beilage ? map.get(d.beilage) : null) : combo(m, null);
  }

  /* ---------- Markierung (vollständige Mahlzeit) ---------- */
  function computeHighlights(days, meals) {
    const map = byId(meals);
    const res = days.map(() => ({ severity: 'none', reasons: [] }));
    const seq = field => days.map(d => {
      const v = slotView(d, 'haupt', map);
      return v && v[field] ? { key: k(v[field]), label: v[field].trim() } : null;
    });
    [['carb', 'Kohlenhydrat'], ['protein', 'Protein']].forEach(([field, label]) => {
      const s = seq(field);
      let i = 0;
      while (i < s.length) {
        if (!s[i]) { i++; continue; }
        let j = i;
        while (j + 1 < s.length && s[j + 1] && s[j + 1].key === s[i].key) j++;
        const len = j - i + 1;
        if (len >= 2) {
          const sev = len >= 3 ? 'red' : 'yellow';
          for (let x = i; x <= j; x++) {
            if (sev === 'red' || res[x].severity === 'none') res[x].severity = sev;
            res[x].reasons.push({ label: `${label}: ${s[i].label}`, len });
          }
        }
        i = j + 1;
      }
    });
    return res;
  }

  /* ---------- Strafpunkte zwischen zwei eingeplanten Plätzen ---------- */
  // a, b = Ansichten (slotView); dist = Abstand in Tagen (0 = gleicher Tag, anderer Platz)
  // Protein wiegt etwas mehr als Kohlenhydrat.
  function pairPenalty(a, slotA, b, slotB, dist) {
    if (!a || !b) return 0;
    const sameMeal = a.id === b.id;
    const sameSide = !!a.sideId && a.sideId === b.sideId;
    const sameCarb = k(a.carb) && k(a.carb) === k(b.carb);
    const sameProt = k(a.protein) && k(a.protein) === k(b.protein);
    let p = 0;
    if (dist === 0) {
      if (sameMeal) p += 60;
      if (sameProt) p += 4;
      if (sameCarb) p += 3;
      return p;
    }
    if (slotA === 'haupt' && slotB === 'haupt') {
      const w = dist === 1 ? 1 : dist === 2 ? 0.35 : dist === 3 ? 0.12 : 0;
      p += w * ((sameCarb ? 10 : 0) + (sameProt ? 12 : 0));
      if (sameMeal) p += dist <= 1 ? 40 : dist <= 3 ? 16 : dist <= 6 ? 7 : dist <= 10 ? 3 : 1.2;
      if (sameSide) p += dist <= 1 ? 6 : dist <= 3 ? 2.5 : dist <= 6 ? 1 : 0.3;
    } else if (slotA === 'neben' && slotB === 'neben') {
      const w = dist === 1 ? 1 : dist === 2 ? 0.3 : 0;
      p += w * ((sameCarb ? 2 : 0) + (sameProt ? 2.5 : 0));
      if (sameMeal) p += dist <= 1 ? 18 : dist <= 3 ? 7 : dist <= 6 ? 3 : 0.8;
    } else {
      if (sameMeal) p += dist <= 1 ? 10 : dist <= 3 ? 4 : dist <= 6 ? 1.5 : 0.4;
      if (dist === 1 && sameProt) p += 1;
    }
    return p;
  }

  // Strafpunkte, wenn `view` in (i, slot) läge – gegen alle anderen Plätze
  function penaltyAt(days, map, i, slot, view, onlyBefore) {
    let p = 0;
    for (let j = 0; j < days.length; j++) {
      const dist = Math.abs(i - j);
      if (onlyBefore && j > i) break;
      for (const s of SLOTS) {
        if (j === i && s === slot) continue;
        if (onlyBefore && j === i && !(slot === 'neben' && s === 'haupt')) continue;
        const other = slotView(days[j], s, map);
        if (other) p += pairPenalty(view, slot, other, s, dist);
      }
    }
    return p;
  }

  function planScore(days, meals, mapIn) {
    const map = mapIn || byId(meals);
    let total = 0;
    days.forEach((d, i) => SLOTS.forEach(s => {
      const v = slotView(d, s, map);
      if (v) total += penaltyAt(days, map, i, s, v, true);
    }));
    return total;
  }

  /* ---------- Optionen für einen Platz ---------- */
  // Liefert [{ main, side }] – für Komponenten jede mögliche Beilage
  function optionsFor(slot, meals, day, map) {
    const fix = fixOf(day);
    if (slot === 'neben') return meals.filter(m => isCompatible(m, 'neben')).map(m => ({ main: m, side: null }));
    const sides = meals.filter(m => m.type === 'beilage');
    const fixedSide = fix.beilage && day.beilage ? map.get(day.beilage) : null;
    const sideList = fixedSide ? [fixedSide] : sides;
    // fixiertes Gericht: nur noch die Beilage ist offen
    if (fix.haupt && day.haupt && map.get(day.haupt)) {
      const m = map.get(day.haupt);
      if (!needsSide(m) || !sideList.length) return [{ main: m, side: null }];
      return sideList.map(s => ({ main: m, side: s }));
    }
    const out = [];
    meals.forEach(m => {
      if (m.type === 'haupt') out.push({ main: m, side: null });
      else if (m.type === 'komponente') {
        if (sideList.length) sideList.forEach(s => out.push({ main: m, side: s }));
        else out.push({ main: m, side: null });
      }
    });
    return out;
  }

  /* ---------- Vorschläge für die Auswahl (sortiert nach Abwechslung) ---------- */
  // slot: 'haupt' | 'neben' | 'beilage'
  // Für 'haupt' bekommt jede Komponente die am besten passende Beilage mit (bzw. die aktuelle).
  function rankCandidates(days, meals, i, slot) {
    const map = byId(meals);
    const day = days[i] || {};
    if (slot === 'beilage') {
      const main = map.get(day.haupt);
      return meals.filter(m => m.type === 'beilage')
        .map(s => ({ meal: s, side: null, penalty: main ? penaltyAt(days, map, i, 'haupt', combo(main, s), false) : 0 }))
        .sort((a, b) => a.penalty - b.penalty || a.meal.name.localeCompare(b.meal.name, 'de'));
    }
    const sides = meals.filter(m => m.type === 'beilage');
    const curSide = day.beilage ? map.get(day.beilage) : null;
    return meals.filter(m => isCompatible(m, slot)).map(m => {
      if (slot === 'haupt' && needsSide(m)) {
        const list = curSide ? [curSide] : sides;
        let best = null, bestP = Infinity;
        list.forEach(s => { const p = penaltyAt(days, map, i, slot, combo(m, s), false); if (p < bestP) { bestP = p; best = s; } });
        if (!best) bestP = penaltyAt(days, map, i, slot, combo(m, null), false);
        return { meal: m, side: best, penalty: bestP };
      }
      return { meal: m, side: null, penalty: penaltyAt(days, map, i, slot, combo(m, null), false) };
    }).sort((a, b) => a.penalty - b.penalty || a.meal.name.localeCompare(b.meal.name, 'de'));
  }

  /* ---------- Automatisch befüllen ---------- */
  // Fixierte Plätze in `indices` bleiben stehen, alle anderen werden neu geplant.
  // Tage außerhalb von `indices` bleiben unverändert und zählen als Umfeld mit.
  // opts: { indices: [0..20], slots: ['haupt','neben'], iterations, timeBudgetMs, seed }
  function autofill(days, meals, opts) {
    const o = Object.assign({ indices: [...Array(NUM_DAYS).keys()], slots: SLOTS.slice(), iterations: 220, timeBudgetMs: 400 }, opts || {});
    const map = byId(meals);
    const base = days.map(d => Object.assign({}, d, { fix: Object.assign({}, fixOf(d)) }));
    // eingeplante Gerichte, die es nicht mehr gibt, zählen als leer
    base.forEach(d => ['haupt', 'beilage', 'neben'].forEach(s => { if (d[s] && !map.has(d[s])) { d[s] = null; d.fix[s] = false; } }));
    o.indices.forEach(i => {
      const d = base[i];
      o.slots.forEach(s => {
        if (!(d.fix[s] && d[s])) { d[s] = null; d.fix[s] = false; }
        if (s === 'haupt') {
          // Beilage bleibt nur, wenn sie selbst fixiert ist und zum (fixierten) Gericht gehört
          const main = d.haupt ? map.get(d.haupt) : null;
          if (!(main && needsSide(main) && d.fix.beilage && d.beilage)) { d.beilage = null; d.fix.beilage = false; }
        }
      });
    });

    // offene Plätze: [i, slot]
    const order = o.indices.slice().sort((a, b) => a - b);
    const open = [];
    order.forEach(i => o.slots.forEach(s => {
      const d = base[i];
      if (s === 'haupt') {
        const main = d.haupt ? map.get(d.haupt) : null;
        if (!main || (needsSide(main) && !d.beilage)) open.push([i, s]);
      } else if (!d[s]) open.push([i, s]);
    }));
    const optCache = new Map();
    const opts_ = (trial, i, s) => {
      const key = i + s;
      if (!optCache.has(key)) optCache.set(key, optionsFor(s, meals, base[i], map));
      return optCache.get(key);
    };
    const apply = (d, s, op) => {
      d[s] = op.main.id;
      if (s === 'haupt') d.beilage = op.side ? op.side.id : null;
    };

    let rand = mulberry32(o.seed != null ? o.seed : (Date.now() & 0xffffffff));
    let best = null, bestScore = Infinity;
    const t0 = Date.now();

    for (let it = 0; it < o.iterations; it++) {
      if (it > 20 && Date.now() - t0 > o.timeBudgetMs) break;
      const trial = base.map(d => Object.assign({}, d));
      const noise = 1 + (it % 4) * 1.5; // unterschiedliche Zufallsstärken probieren
      for (const [i, s] of open) {
        const list = opts_(trial, i, s);
        if (!list.length) continue;
        let pick = null, pickScore = Infinity;
        for (const op of list) {
          const sc = penaltyAt(trial, map, i, s, combo(op.main, op.side), false) + rand() * noise;
          if (sc < pickScore) { pickScore = sc; pick = op; }
        }
        if (pick) apply(trial[i], s, pick);
      }
      const score = planScore(trial, meals, map);
      if (score < bestScore) { bestScore = score; best = trial; }
    }
    if (!best) best = base;

    // Feinschliff: einzelne Plätze tauschen, solange es besser wird
    let improved = true, rounds = 0;
    while (improved && rounds < 4) {
      improved = false; rounds++;
      for (const [i, s] of open) {
        const list = opts_(best, i, s);
        if (list.length < 2 || !best[i][s]) continue;
        const d = best[i];
        const keep = { h: d[s], b: d.beilage };
        let bestOp = null, bestVal = planScore(best, meals, map);
        for (const op of list) {
          if (op.main.id === keep.h && (s !== 'haupt' || (op.side ? op.side.id : null) === keep.b)) continue;
          apply(d, s, op);
          const v = planScore(best, meals, map);
          if (v < bestVal - 0.01) { bestVal = v; bestOp = op; }
        }
        d[s] = keep.h; if (s === 'haupt') d.beilage = keep.b;
        if (bestOp) { apply(d, s, bestOp); improved = true; }
      }
    }
    return { days: best, score: planScore(best, meals, map) };
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const api = { NUM_DAYS, SLOTS, TYPES, isCompatible, needsSide, combo, slotView, computeHighlights, pairPenalty, penaltyAt, planScore, rankCandidates, autofill };
  root.EPPlanner = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
