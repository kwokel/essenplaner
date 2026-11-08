/* ==========================================================
   Planungslogik: Wiederholungs-Markierung, Abwechslungs-Score
   und automatisches Befüllen. Reine Funktionen (auch in Node testbar).
   ========================================================== */
(function (root) {
  'use strict';

  const NUM_DAYS = 21;
  const SLOTS = ['haupt', 'neben'];
  const k = s => (root.EPNutrition ? root.EPNutrition.sourceKey(s) : String(s || '').trim().toLowerCase());

  function isCompatible(meal, slot) {
    if (!meal) return false;
    const t = meal.type || 'beide';
    return t === 'beide' || t === slot;
  }

  function byId(meals) {
    const m = new Map();
    (meals || []).forEach(x => m.set(x.id, x));
    return m;
  }

  /* ---------- Markierung (nur Hauptmahlzeit, wie gehabt) ---------- */
  function computeHighlights(days, meals) {
    const map = byId(meals);
    const res = days.map(() => ({ severity: 'none', reasons: [] }));
    const seq = field => days.map(d => {
      const m = d.haupt ? map.get(d.haupt) : null;
      return m && m[field] ? { key: k(m[field]), label: m[field].trim() } : null;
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

  /* ---------- Strafpunkte zwischen zwei eingeplanten Gerichten ---------- */
  // dist = Abstand in Tagen (0 = gleicher Tag, anderer Slot)
  function pairPenalty(a, slotA, b, slotB, dist) {
    if (!a || !b) return 0;
    const sameMeal = a.id === b.id;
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
      p += w * ((sameCarb ? 10 : 0) + (sameProt ? 10 : 0));
      if (sameMeal) p += dist <= 1 ? 40 : dist <= 3 ? 16 : dist <= 6 ? 7 : dist <= 10 ? 3 : 1.2;
    } else if (slotA === 'neben' && slotB === 'neben') {
      const w = dist === 1 ? 1 : dist === 2 ? 0.3 : 0;
      p += w * ((sameCarb ? 2 : 0) + (sameProt ? 2 : 0));
      if (sameMeal) p += dist <= 1 ? 18 : dist <= 3 ? 7 : dist <= 6 ? 3 : 0.8;
    } else {
      if (sameMeal) p += dist <= 1 ? 10 : dist <= 3 ? 4 : dist <= 6 ? 1.5 : 0.4;
      if (dist === 1 && sameProt) p += 1;
    }
    return p;
  }

  // Strafpunkte, wenn `meal` in (i, slot) läge – gegen alle anderen Slots
  function penaltyAt(days, map, i, slot, meal, onlyBefore) {
    let p = 0;
    for (let j = 0; j < days.length; j++) {
      const dist = Math.abs(i - j);
      if (onlyBefore && j > i) break;
      for (const s of SLOTS) {
        if (j === i && s === slot) continue;
        if (onlyBefore && j === i && !(slot === 'neben' && s === 'haupt')) continue;
        const id = days[j][s];
        if (!id) continue;
        const other = map.get(id);
        if (!other) continue;
        p += pairPenalty(meal, slot, other, s, dist);
      }
    }
    return p;
  }

  function planScore(days, meals) {
    const map = byId(meals);
    let total = 0;
    days.forEach((d, i) => SLOTS.forEach(s => {
      const m = d[s] ? map.get(d[s]) : null;
      if (m) total += penaltyAt(days, map, i, s, m, true);
    }));
    return total;
  }

  /* ---------- Vorschläge für einen Slot (sortiert nach Abwechslung) ---------- */
  function rankCandidates(days, meals, i, slot) {
    const map = byId(meals);
    return meals
      .filter(m => isCompatible(m, slot))
      .map(m => ({ meal: m, penalty: penaltyAt(days, map, i, slot, m, false) }))
      .sort((a, b) => a.penalty - b.penalty || a.meal.name.localeCompare(b.meal.name, 'de'));
  }

  /* ---------- Automatisch befüllen ---------- */
  // opts: { indices: [0..20], slots: ['haupt','neben'], overwrite: bool, iterations, seed }
  function autofill(days, meals, opts) {
    const o = Object.assign({ indices: [...Array(NUM_DAYS).keys()], slots: SLOTS.slice(), overwrite: false, iterations: 220, timeBudgetMs: 400 }, opts || {});
    const map = byId(meals);
    const base = days.map(d => Object.assign({}, d));
    if (o.overwrite) o.indices.forEach(i => o.slots.forEach(s => { base[i][s] = null; }));
    // eingeplante Gerichte, die es nicht mehr gibt, zählen als leer
    base.forEach(d => SLOTS.forEach(s => { if (d[s] && !map.has(d[s])) d[s] = null; }));

    const cands = {};
    SLOTS.forEach(s => { cands[s] = meals.filter(m => isCompatible(m, s)); });

    let rand = mulberry32(o.seed != null ? o.seed : (Date.now() & 0xffffffff));
    let best = null, bestScore = Infinity;
    const t0 = Date.now();
    const order = o.indices.slice().sort((a, b) => a - b);

    for (let it = 0; it < o.iterations; it++) {
      if (it > 20 && Date.now() - t0 > o.timeBudgetMs) break;
      const trial = base.map(d => Object.assign({}, d));
      const noise = 1 + (it % 4) * 1.5; // unterschiedliche Zufallsstärken probieren
      for (const i of order) {
        for (const s of o.slots) {
          if (trial[i][s]) continue;
          const list = cands[s];
          if (!list.length) continue;
          let pick = null, pickScore = Infinity;
          for (const m of list) {
            const sc = penaltyAt(trial, map, i, s, m, false) + rand() * noise;
            if (sc < pickScore) { pickScore = sc; pick = m; }
          }
          if (pick) trial[i][s] = pick.id;
        }
      }
      const score = planScore(trial, meals);
      if (score < bestScore) { bestScore = score; best = trial; }
    }
    if (!best) best = base;

    // Feinschliff: einzelne Slots tauschen, solange es besser wird
    let improved = true, rounds = 0;
    while (improved && rounds < 4) {
      improved = false; rounds++;
      for (const i of order) for (const s of o.slots) {
        if (!best[i][s] || !cands[s].length) continue;
        const current = planScore(best, meals);
        const keep = best[i][s];
        let bestId = keep, bestVal = current;
        for (const m of cands[s]) {
          if (m.id === keep) continue;
          best[i][s] = m.id;
          const v = planScore(best, meals);
          if (v < bestVal - 0.01) { bestVal = v; bestId = m.id; }
        }
        best[i][s] = bestId;
        if (bestId !== keep) improved = true;
      }
    }
    return { days: best, score: planScore(best, meals) };
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const api = { NUM_DAYS, SLOTS, isCompatible, computeHighlights, pairPenalty, penaltyAt, planScore, rankCandidates, autofill };
  root.EPPlanner = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
