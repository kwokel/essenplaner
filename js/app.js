/* ==========================================================
   Essenplaner – App / Oberfläche
   ========================================================== */
(function () {
  'use strict';

  const N = window.EPNutrition;
  const P = window.EPPlanner;
  const Sync = window.EPSync;
  const R = window.EPRecipe;

  const STORAGE_KEY = 'essenplaner_v2';
  const OLD_KEY = 'essenplaner_v1';
  const UI_KEY = 'essenplaner_ui';
  const NUM_DAYS = 21;
  const DAY_FULL = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const DAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const SLOT_LABEL = { haupt: 'Hauptmahlzeit', neben: 'Leichte Kost', beilage: 'Beilage' };
  const SLOT_SHORT = { haupt: 'Haupt', neben: 'Leicht', beilage: 'Beilage' };
  const TYPES = ['haupt', 'komponente', 'beilage', 'leicht'];
  const TYPE_LABEL = { haupt: 'Hauptgericht', komponente: 'Braucht Beilage', beilage: 'Beilage', leicht: 'Leichte Kost' };
  const TYPE_DOT = { haupt: 'H', komponente: 'H+', beilage: 'B', leicht: 'L' };
  const TYPE_MIGRATE = { beide: 'haupt', neben: 'leicht' }; // Kategorien aus Version 2
  const PLURAL = { Dose: 'Dosen', Zehe: 'Zehen', Scheibe: 'Scheiben', Tasse: 'Tassen', Prise: 'Prisen', Stange: 'Stangen', Zweig: 'Zweige' };

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  const fmtNum = n => Math.round(n).toLocaleString('de-DE');
  const icon = (id, cls) => `<svg class="${cls || 'ico'}" aria-hidden="true"><use href="#${id}"/></svg>`;

  /* =========================================================
     State
     ========================================================= */
  // Tag: haupt (+ beilage, falls das Gericht eine braucht), neben = leichte Kost,
  // fix = fixierte Plätze (bleiben beim Füllen stehen)
  function emptyDay(note) { return { haupt: null, beilage: null, neben: null, note: note || '', fix: {} }; }
  function emptyDays() { return Array.from({ length: NUM_DAYS }, () => emptyDay()); }
  const cloneDays = days => days.map(d => Object.assign({}, d, { fix: Object.assign({}, d.fix || {}) }));
  function defaultState() {
    return { version: 3, updatedAt: 0, meals: [], days: emptyDays(), shopping: {}, settings: { persons: 2 } };
  }
  function normalizeMeal(m) {
    return {
      id: m.id || uid(),
      name: String(m.name || 'Ohne Namen'),
      carb: String(m.carb || ''),
      protein: String(m.protein || ''),
      type: TYPES.includes(m.type) ? m.type : (TYPE_MIGRATE[m.type] || 'haupt'),
      servings: Math.max(1, parseInt(m.servings, 10) || 2),
      time: m.time ? parseInt(m.time, 10) || null : null,
      ingredients: Array.isArray(m.ingredients)
        ? m.ingredients.map(x => typeof x === 'string' ? N.parseIngredientLine(x) : x).filter(Boolean)
        : [],
      steps: Array.isArray(m.steps) ? m.steps.map(String).filter(s => s.trim()) : [],
      notes: String(m.notes || '')
    };
  }
  function normalizeState(s) {
    const st = defaultState();
    if (!s || typeof s !== 'object') return st;
    st.updatedAt = s.updatedAt || 0;
    if (Array.isArray(s.meals) && (s.version || 1) < 3) {
      const both = s.meals.filter(m => m && m.type === 'beide').length;
      if (both) migrationNote = both;
    }
    st.meals = Array.isArray(s.meals) ? s.meals.map(normalizeMeal) : [];
    if (Array.isArray(s.days)) {
      for (let i = 0; i < NUM_DAYS; i++) {
        const d = s.days[i] || {};
        const f = d.fix || {};
        st.days[i] = {
          haupt: d.haupt || null, beilage: d.beilage || null, neben: d.neben || null, note: d.note || '',
          fix: { haupt: !!(f.haupt && d.haupt), beilage: !!(f.beilage && d.beilage), neben: !!(f.neben && d.neben) }
        };
      }
    }
    st.shopping = s.shopping && typeof s.shopping === 'object' ? s.shopping : {};
    st.settings = Object.assign({ persons: 2 }, s.settings || {});
    return st;
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return normalizeState(JSON.parse(raw));
      const old = localStorage.getItem(OLD_KEY);
      if (old) { // Übernahme aus Version 1
        const st = normalizeState(JSON.parse(old));
        st.updatedAt = Date.now();
        return st;
      }
    } catch (e) { console.error('Laden fehlgeschlagen', e); }
    return defaultState();
  }

  let migrationNote = 0; // Anzahl Rezepte, die vorher „Haupt & Neben“ waren
  let state = loadState();
  let ui = Object.assign({ view: 'plan', week: 0, shopWeek: 0, recipeFilter: 'alle' }, (() => { try { return JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch (e) { return {}; } })());
  if (ui.recipeFilter === 'neben') ui.recipeFilter = 'leicht';
  if (!['alle', ...TYPES].includes(ui.recipeFilter)) ui.recipeFilter = 'alle';
  let undoDays = null;

  function persistLocal() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  function save() {
    state.updatedAt = Date.now();
    persistLocal();
    Sync.schedulePush();
  }
  function saveUi() { localStorage.setItem(UI_KEY, JSON.stringify(ui)); }

  const mealMap = () => new Map(state.meals.map(m => [m.id, m]));
  const getMeal = id => state.meals.find(m => m.id === id) || null;
  const usageCount = id => state.days.reduce((n, d) => n + (d.haupt === id ? 1 : 0) + (d.beilage === id ? 1 : 0) + (d.neben === id ? 1 : 0), 0);
  const PLAN_SLOTS = ['haupt', 'beilage', 'neben']; // alles, was an einem Tag gegessen wird

  /* ---------- Plätze setzen / leeren (manuell = fixiert) ---------- */
  function bestSide(i) {
    const r = P.rankCandidates(state.days, state.meals, i, 'beilage');
    return r.length ? r[0].meal.id : null;
  }
  // Gericht von Hand eintragen → wird fixiert. Braucht es eine Beilage, wird die aktuelle
  // behalten oder die am besten passende vorgeschlagen (nicht fixiert, „Füllen“ darf sie ändern).
  function setSlot(i, slot, mealId, opt) {
    opt = opt || {};
    const d = state.days[i];
    d.fix = d.fix || {};
    if (slot === 'beilage') { d.beilage = mealId; d.fix.beilage = !!mealId; if (mealId) d.fix.haupt = true; return; }
    d[slot] = mealId;
    d.fix[slot] = opt.fix !== false && !!mealId;
    if (slot !== 'haupt') return;
    const m = getMeal(mealId);
    if (!m || !P.needsSide(m)) { d.beilage = null; d.fix.beilage = false; return; }
    if (opt.beilage !== undefined) { d.beilage = opt.beilage; d.fix.beilage = !!(opt.beilage && opt.fixBeilage); }
    if (!d.beilage || !getMeal(d.beilage)) { d.beilage = bestSide(i); d.fix.beilage = false; }
  }
  function clearSlot(i, slot) {
    const d = state.days[i];
    d.fix = d.fix || {};
    if (slot === 'beilage' || slot === 'haupt') { d.beilage = null; d.fix.beilage = false; }
    if (slot !== 'beilage') { d[slot] = null; d.fix[slot] = false; }
  }
  // Gericht passt nicht mehr (Kategorie geändert / gelöscht) → aus dem Plan nehmen
  function purgeMeal(meal, removed) {
    state.days.forEach((d, i) => {
      if (d.haupt === meal.id && (removed || !P.isCompatible(meal, 'haupt'))) clearSlot(i, 'haupt');
      if (d.neben === meal.id && (removed || !P.isCompatible(meal, 'neben'))) clearSlot(i, 'neben');
      if (d.beilage === meal.id && (removed || meal.type !== 'beilage')) clearSlot(i, 'beilage');
      if (d.haupt === meal.id && !P.needsSide(meal) && d.beilage) clearSlot(i, 'beilage');
    });
  }

  // Nährwerte mit kleinem Cache
  const nutriCache = new Map();
  function nutrition(meal) {
    const sig = JSON.stringify([meal.ingredients, meal.servings]);
    const c = nutriCache.get(meal.id);
    if (c && c.sig === sig) return c.val;
    const val = N.computeNutrition(meal);
    nutriCache.set(meal.id, { sig, val });
    return val;
  }

  function fmtIng(ing, factor) {
    const f = factor || 1;
    const hasAmt = ing.amount !== null && ing.amount !== undefined;
    const amtNum = hasAmt ? ing.amount * f : null;
    let u0 = ing.unit, n0 = amtNum;
    if (hasAmt && u0 === 'g' && n0 >= 1000) { u0 = 'kg'; n0 = Math.round(n0 / 100) / 10; }
    if (hasAmt && u0 === 'ml' && n0 >= 1000) { u0 = 'l'; n0 = Math.round(n0 / 100) / 10; }
    const amt = hasAmt ? N.formatAmount(n0, u0) : '';
    const unit = u0 !== ing.unit ? u0 : ing.unit && hasAmt && amtNum > 1 && PLURAL[ing.unit] ? PLURAL[ing.unit] : ing.unit;
    return { amt: [amt, unit].filter(Boolean).join(' '), name: ing.name };
  }

  const safeFile = s => String(s || 'rezept').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-').slice(0, 60) || 'rezept';
  function downloadText(text, filename, type) {
    const blob = new Blob([text], { type: type || 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function startCook(m, portions) {
    window.EPCook.open(m, portions || m.servings, { fmtIng, esc, icon, toast });
  }

  const tagsHtml = m => `<span class="tags">${m.carb ? `<span class="tag tag--carb">${esc(m.carb)}</span>` : ''}${m.protein ? `<span class="tag tag--protein">${esc(m.protein)}</span>` : ''}</span>`;

  /* =========================================================
     Navigation
     ========================================================= */
  function setView(v, push) {
    if (!['plan', 'rezepte', 'einkauf', 'mehr'].includes(v)) v = 'plan';
    ui.view = v; saveUi();
    $('#app').dataset.view = v;
    $$('[data-nav]').forEach(b => {
      const on = b.dataset.nav === v;
      b.classList.toggle('is-active', on);
      if (on && !b.classList.contains('sync-badge')) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (push !== false && location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-nav]');
    if (b) setView(b.dataset.nav);
  });
  window.addEventListener('hashchange', () => { if (!takeBookmarkletImport()) setView(location.hash.slice(1), false); });

  /* =========================================================
     Plan
     ========================================================= */
  function renderWeekSeg(el, active, onPick) {
    el.innerHTML = [0, 1, 2].map(w => `<button role="tab" data-w="${w}" class="${w === active ? 'is-active' : ''}" aria-selected="${w === active}"><span class="hide-mobile">Woche </span><span class="show-mobile">W</span>${w + 1}</button>`).join('');
    el.onclick = e => { const b = e.target.closest('[data-w]'); if (b) onPick(+b.dataset.w); };
  }

  function renderPlan() {
    renderWeekSeg($('#weekSeg'), ui.week, w => { ui.week = w; saveUi(); renderPlan(); });
    const hl = P.computeHighlights(state.days, state.meals);
    const map = mealMap();
    const start = ui.week * 7;

    // Wochen-Zusammenfassung
    let issues = 0, kcal = 0, prot = 0, daysWithFood = 0;
    for (let i = start; i < start + 7; i++) {
      if (hl[i].severity !== 'none') issues++;
      let dk = 0, dp = 0, any = false;
      PLAN_SLOTS.forEach(s => {
        const m = state.days[i][s] ? map.get(state.days[i][s]) : null;
        if (m) { const n = nutrition(m); if (n.hasData) { dk += n.perServing.kcal; dp += n.perServing.p; any = true; } }
      });
      if (any) { kcal += dk; prot += dp; daysWithFood++; }
    }
    const filled = state.days.slice(start, start + 7).filter(d => d.haupt || d.neben).length;
    let sum = '';
    if (filled === 0) sum = `<span class="pill pill--muted">Noch leer</span>`;
    else if (issues === 0) sum = `<span class="pill pill--ok">${icon('i-check')}Keine Wiederholungen</span>`;
    else sum = `<span class="pill pill--warn">${icon('i-warn')}${issues} ${issues === 1 ? 'Tag' : 'Tage'} markiert</span>`;
    if (daysWithFood) sum += `<span class="pill pill--muted" title="Durchschnitt der geplanten Tage, je 1 Portion Hauptmahlzeit (inkl. Beilage) + leichte Kost">Ø ${fmtNum(kcal / daysWithFood)} kcal · ${fmtNum(prot / daysWithFood)} g Protein</span>`;
    $('#weekSummary').innerHTML = sum;

    // Tage
    const grid = $('#weekGrid');
    grid.innerHTML = '';
    for (let d = 0; d < 7; d++) grid.insertAdjacentHTML('beforeend', dayHtml(start + d, hl[start + d], map));
    renderDrawer();
  }

  function dayHtml(i, h, map) {
    const day = state.days[i];
    const sevClass = h.severity === 'red' ? ' day--red' : h.severity === 'yellow' ? ' day--yellow' : '';
    let chip = '';
    if (h.severity !== 'none') {
      const reasons = [...new Map(h.reasons.map(r => [r.label, r])).values()].map(r => `${r.label} (${r.len} Tage in Folge)`).join(' · ');
      chip = `<button class="streak streak--${h.severity}" data-reason="${esc(reasons)}" title="${esc(reasons)}">${icon('i-warn')}${h.severity === 'red' ? '3×+' : '2×'}</button>`;
    }
    const note = day.note
      ? `<button class="day__note has-note" data-note="${i}">${icon('i-note')}<span>${esc(day.note)}</span></button>`
      : `<button class="day__note" data-note="${i}" aria-label="Notiz hinzufügen">${icon('i-note')}<span>Notiz</span></button>`;
    return `<article class="day${sevClass}" data-day="${i}">
      <header class="day__head">
        <span class="day__name"><span class="hide-mobile">${DAY_FULL[i % 7]}</span><span class="show-mobile">${DAY_SHORT[i % 7]}</span></span>
        ${chip}
      </header>
      <div class="day__slots">${slotHtml(i, 'haupt', map)}${slotHtml(i, 'neben', map)}</div>
      ${note}
    </article>`;
  }

  function lockBtn(i, slot, on, small) {
    const t = on ? 'Fixiert – bleibt beim Füllen stehen. Tippen zum Lösen.' : 'Fixieren – beim Füllen nicht ändern';
    return `<button class="lock${on ? ' is-on' : ''}${small ? ' lock--sm' : ''}" data-lock="${i}" data-slot="${slot}" aria-pressed="${!!on}" aria-label="${esc(t)}" title="${esc(t)}">${icon(on ? 'i-lock' : 'i-unlock')}</button>`;
  }

  function slotHtml(i, slot, map) {
    const day = state.days[i];
    const fix = day.fix || {};
    const id = day[slot];
    const m = id ? map.get(id) : null;
    if (m) {
      const v = P.slotView(day, slot, map);
      let side = '';
      if (slot === 'haupt' && P.needsSide(m)) {
        const s = day.beilage ? map.get(day.beilage) : null;
        side = s
          ? `<div class="slot-side${fix.beilage ? ' is-fixed' : ''}"><button class="slot-side__btn" data-open="${s.id}" data-day="${i}" data-slot="beilage"><span class="slot-side__plus">+</span>${esc(s.name)}</button>${lockBtn(i, 'beilage', fix.beilage, true)}</div>`
          : `<button class="slot-side slot-side--empty" data-pick="${i}" data-slot="beilage">${icon('i-plus')}<span>Beilage wählen</span></button>`;
      }
      return `<div class="slot slot--filled${fix[slot] ? ' is-fixed' : ''}" data-day="${i}" data-slot="${slot}">
        <div class="slot__head"><span class="slot__label">${SLOT_SHORT[slot]}${fix[slot] ? ' · fixiert' : ''}</span>${lockBtn(i, slot, fix[slot])}</div>
        <div class="slot-card" role="button" tabindex="0" draggable="true" data-open="${m.id}" data-day="${i}" data-slot="${slot}">
          <span class="slot-card__name">${esc(m.name)}</span>${tagsHtml(v)}
        </div>
        ${side}
      </div>`;
    }
    return `<div class="slot slot--empty" data-day="${i}" data-slot="${slot}">
      <span class="slot__label">${SLOT_SHORT[slot]}</span>
      <button class="slot-add" data-pick="${i}" data-slot="${slot}">${icon('i-plus')}<span>Hinzufügen</span></button>
    </div>`;
  }

  // Klicks im Wochenraster
  $('#weekGrid').addEventListener('click', e => {
    const lock = e.target.closest('[data-lock]');
    if (lock) return toggleFix(+lock.dataset.lock, lock.dataset.slot);
    const pick = e.target.closest('[data-pick]');
    if (pick) return openPicker(+pick.dataset.pick, pick.dataset.slot);
    const open = e.target.closest('[data-open]');
    if (open) return openRecipe(open.dataset.open, { day: +open.dataset.day, slot: open.dataset.slot });
    const note = e.target.closest('[data-note]');
    if (note) return editNote(+note.dataset.note, note);
    const streak = e.target.closest('[data-reason]');
    if (streak) return toast(streak.dataset.reason);
  });

  $('#weekGrid').addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.slot-card')) { e.preventDefault(); e.target.click(); }
  });

  function toggleFix(i, slot) {
    const d = state.days[i];
    d.fix = d.fix || {};
    const on = !d.fix[slot];
    d.fix[slot] = on;
    if (slot === 'beilage' && on) d.fix.haupt = true;     // fixierte Beilage nur mit fixiertem Gericht
    if (slot === 'haupt' && !on) d.fix.beilage = false;
    save(); renderPlan();
  }

  function editNote(i, btn) {
    const ta = document.createElement('textarea');
    ta.className = 'note-edit';
    ta.value = state.days[i].note || '';
    ta.placeholder = 'Notiz für diesen Tag …';
    ta.rows = 2;
    btn.replaceWith(ta);
    ta.focus();
    ta.addEventListener('input', () => { state.days[i].note = ta.value; save(); });
    ta.addEventListener('blur', () => renderPlan());
    ta.addEventListener('keydown', ev => { if (ev.key === 'Escape' || (ev.key === 'Enter' && !ev.shiftKey)) { ev.preventDefault(); ta.blur(); } });
  }

  /* ---------- Drag & Drop (Desktop) ---------- */
  let drag = null;
  function clearDragUi() { $$('.slot.is-over').forEach(el => el.classList.remove('is-over')); $('#drawer').classList.remove('is-remove'); }

  document.addEventListener('dragstart', e => {
    const card = e.target.closest('.slot-card, .drawer-item');
    if (!card) return;
    if (card.classList.contains('slot-card')) drag = { id: card.dataset.open, fromDay: +card.dataset.day, fromSlot: card.dataset.slot };
    else drag = { id: card.dataset.id, fromDay: null, fromSlot: null };
    e.dataTransfer.setData('text/plain', drag.id);
    e.dataTransfer.effectAllowed = 'copyMove';
    card.classList.add('is-dragging');
  });
  document.addEventListener('dragend', e => {
    const card = e.target.closest && e.target.closest('.slot-card, .drawer-item');
    if (card) card.classList.remove('is-dragging');
    drag = null; clearDragUi();
  });
  $('#weekGrid').addEventListener('dragover', e => {
    const slot = e.target.closest('.slot');
    if (!slot || !drag) return;
    if (!canDrop(getMeal(drag.id), +slot.dataset.day, slot.dataset.slot)) return;
    e.preventDefault();
    $$('.slot.is-over').forEach(el => el !== slot && el.classList.remove('is-over'));
    slot.classList.add('is-over');
  });
  $('#weekGrid').addEventListener('dragleave', e => {
    const slot = e.target.closest('.slot');
    if (slot && !slot.contains(e.relatedTarget)) slot.classList.remove('is-over');
  });
  // Darf das Gericht hier abgelegt werden? Beilagen nur auf ein Gericht, das eine braucht.
  function canDrop(meal, i, s) {
    if (!meal) return false;
    if (P.isCompatible(meal, s)) return true;
    return meal.type === 'beilage' && s === 'haupt' && P.needsSide(getMeal(state.days[i].haupt));
  }
  $('#weekGrid').addEventListener('drop', e => {
    const slot = e.target.closest('.slot');
    if (!slot || !drag) return;
    e.preventDefault();
    const i = +slot.dataset.day, s = slot.dataset.slot;
    const meal = getMeal(drag.id);
    if (!canDrop(meal, i, s)) return;
    if (meal.type === 'beilage') setSlot(i, 'beilage', meal.id);
    else if (drag.fromDay !== null) {
      if (drag.fromDay === i && drag.fromSlot === s) return;
      const src = state.days[drag.fromDay], dst = state.days[i];
      const mv = { id: src[drag.fromSlot], beilage: drag.fromSlot === 'haupt' ? src.beilage : null, fb: !!(src.fix || {}).beilage };
      const tg = { id: dst[s], beilage: s === 'haupt' ? dst.beilage : null, fix: !!(dst.fix || {})[s], fb: !!(dst.fix || {}).beilage };
      clearSlot(drag.fromDay, drag.fromSlot);
      clearSlot(i, s);
      // Tauschen statt überschreiben, wenn das Ziel belegt ist und das Ziel-Gericht in den Quell-Slot passt
      if (tg.id && P.isCompatible(getMeal(tg.id), drag.fromSlot)) setSlot(drag.fromDay, drag.fromSlot, tg.id, { fix: tg.fix, beilage: tg.beilage, fixBeilage: tg.fb });
      setSlot(i, s, mv.id, { beilage: mv.beilage, fixBeilage: mv.fb });
    } else setSlot(i, s, drag.id);
    drag = null; save(); renderPlan(); renderRecipes();
  });
  $('#drawer').addEventListener('dragover', e => {
    if (!drag || drag.fromDay === null) return;
    e.preventDefault(); $('#drawer').classList.add('is-remove');
  });
  $('#drawer').addEventListener('dragleave', e => { if (!$('#drawer').contains(e.relatedTarget)) $('#drawer').classList.remove('is-remove'); });
  $('#drawer').addEventListener('drop', e => {
    if (!drag || drag.fromDay === null) return;
    e.preventDefault();
    clearSlot(drag.fromDay, drag.fromSlot);
    drag = null; save(); renderPlan(); renderRecipes();
  });

  function renderDrawer() {
    const q = ($('#drawerSearch').value || '').trim().toLowerCase();
    const list = state.meals
      .filter(m => !q || [m.name, m.carb, m.protein].join(' ').toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const el = $('#drawerList');
    if (!state.meals.length) {
      el.innerHTML = `<div class="empty-mini">Noch keine Rezepte.<button class="link" data-nav="rezepte">Zum Rezeptbuch</button></div>`;
      return;
    }
    el.innerHTML = list.length ? list.map(m => `
      <div class="drawer-item" draggable="true" data-id="${m.id}" title="${esc(TYPE_LABEL[m.type])}">
        <span class="drawer-item__name">${esc(m.name)}</span>
        <span class="drawer-item__meta">${tagsHtml(m)}<span class="type-dot type-dot--${m.type}" title="${esc(TYPE_LABEL[m.type])}">${TYPE_DOT[m.type]}</span></span>
      </div>`).join('') : `<div class="empty-mini">Keine Treffer.</div>`;
  }
  $('#drawerSearch').addEventListener('input', renderDrawer);
  $('#drawerList').addEventListener('click', e => { const it = e.target.closest('.drawer-item'); if (it) openRecipe(it.dataset.id); });

  $('#btnClearWeek').addEventListener('click', async () => {
    if (!await confirmDialog({ title: `Woche ${ui.week + 1} leeren?`, text: 'Alle Gerichte und Notizen dieser Woche werden entfernt. Die Rezepte bleiben erhalten.', ok: 'Leeren', danger: true })) return;
    undoDays = cloneDays(state.days);
    for (let i = ui.week * 7; i < ui.week * 7 + 7; i++) state.days[i] = emptyDay();
    save(); renderPlan(); renderRecipes();
    toast('Woche geleert', { label: 'Rückgängig', fn: undo });
  });

  function undo() {
    if (!undoDays) return;
    state.days = undoDays; undoDays = null;
    save(); renderPlan(); renderRecipes(); renderShop();
    toast('Rückgängig gemacht');
  }

  /* ---------- Gericht für einen Slot auswählen ---------- */
  // Hinweise für die Auswahl. view = wirksame Quellen (bei Komponente inkl. Beilage)
  function slotReasons(i, slot, meal, view) {
    const out = [];
    const map = mealMap();
    if (slot === 'haupt' || slot === 'beilage') {
      [[i - 1, 'Vortag'], [i + 1, 'Folgetag']].forEach(([j, lbl]) => {
        if (j < 0 || j >= NUM_DAYS) return;
        const o = P.slotView(state.days[j], 'haupt', map);
        if (!o) return;
        if (slot === 'haupt' && o.id === meal.id) { out.push({ t: `gleiches Gericht am ${lbl}`, bad: true }); return; }
        if (slot === 'beilage' && o.sideId === meal.id) { out.push({ t: `gleiche Beilage am ${lbl}`, bad: true }); return; }
        if (view.carb && N.sourceKey(o.carb) === N.sourceKey(view.carb)) out.push({ t: `${view.carb} wie am ${lbl}`, bad: true });
        if (slot === 'haupt' && view.protein && N.sourceKey(o.protein) === N.sourceKey(view.protein)) out.push({ t: `${view.protein} wie am ${lbl}`, bad: true });
      });
    }
    if (slot !== 'beilage') {
      const other = slot === 'haupt' ? 'neben' : 'haupt';
      if (state.days[i][other] === meal.id) out.push({ t: 'schon als ' + SLOT_SHORT[other] + ' am selben Tag', bad: true });
    }
    const uses = usageCount(meal.id) - (state.days[i][slot] === meal.id ? 1 : 0);
    if (uses) out.push({ t: `${uses}× im Plan`, bad: false });
    return out;
  }

  function openPicker(i, slot) {
    const day = state.days[i];
    const current = day[slot];
    const main = slot === 'beilage' ? getMeal(day.haupt) : null;
    const ranked = P.rankCandidates(state.days, state.meals, i, slot);
    const hint = slot === 'haupt' ? 'Hauptgerichte und Gerichte mit Beilage, sortiert nach Abwechslung.'
      : slot === 'beilage' ? `Beilagen zu „${main ? main.name : ''}“, sortiert nach Abwechslung.`
      : 'Leichte Kost, sortiert nach Abwechslung.';
    const body = document.createElement('div');
    body.innerHTML = `
      <label class="search"><svg><use href="#i-search"/></svg><input type="search" placeholder="Rezept suchen …" class="picker-search"></label>
      <p class="picker-hint">${esc(hint)} Was du hier auswählst, wird fixiert.</p>
      <div class="picker-list"></div>`;
    const listEl = $('.picker-list', body);
    const typeName = { haupt: 'Hauptgerichte oder Gerichte mit Beilage', neben: 'Rezepte mit der Kategorie „Leichte Kost“', beilage: 'Beilagen' }[slot];
    function draw() {
      const q = $('.picker-search', body).value.trim().toLowerCase();
      const rows = ranked.filter(r => !q || [r.meal.name, r.meal.carb, r.meal.protein].join(' ').toLowerCase().includes(q));
      if (!state.meals.length) { listEl.innerHTML = `<div class="empty-mini">Noch keine Rezepte vorhanden.</div>`; return; }
      if (!rows.length) { listEl.innerHTML = `<div class="empty-mini">${q ? 'Keine Treffer.' : `Noch keine ${typeName}.`}</div>`; return; }
      listEl.innerHTML = rows.map((r, idx) => {
        const view = slot === 'beilage' && main ? P.combo(main, r.meal) : P.combo(r.meal, r.side);
        const reasons = slotReasons(i, slot, r.meal, view);
        const bad = reasons.filter(x => x.bad);
        let badge = '';
        if (r.meal.id === current) badge = `<span class="badge badge--accent">aktuell</span>`;
        else if (!bad.length && idx < 3) badge = `<span class="badge badge--ok">passt gut</span>`;
        const n = nutrition(r.meal);
        return `<button class="picker-row${r.meal.id === current ? ' is-current' : ''}" data-id="${r.meal.id}" data-side="${r.side ? r.side.id : ''}">
          <span class="picker-row__main">
            <span class="picker-row__name">${esc(r.meal.name)}${r.side ? `<span class="picker-row__side-name"> + ${esc(r.side.name)}</span>` : ''}</span>
            ${tagsHtml(view)}
            ${reasons.length ? `<span class="picker-row__why">${reasons.map(x => `<span class="${x.bad ? 'why--bad' : ''}">${esc(x.t)}</span>`).join(' · ')}</span>` : ''}
          </span>
          <span class="picker-row__side">${badge}${n.hasData ? `<span class="muted-sm">${fmtNum(n.perServing.kcal)} kcal</span>` : ''}</span>
        </button>`;
      }).join('');
    }
    draw();
    $('.picker-search', body).addEventListener('input', draw);
    const foot = document.createElement('div');
    foot.className = 'sheet__foot-inner';
    foot.innerHTML = `${current ? `<button class="btn btn--ghost btn--danger" data-act="remove">${icon('i-trash')}Entfernen</button>` : '<span></span>'}
      <button class="btn btn--ghost" data-act="new">${icon('i-plus')}Neues Rezept</button>`;
    const sub = `${DAY_FULL[i % 7]}, Woche ${Math.floor(i / 7) + 1}${main ? ' · zu ' + main.name : ''}`;
    const sh = openSheet({ title: SLOT_LABEL[slot], subtitle: sub, body, foot, size: 'md' });
    listEl.addEventListener('click', e => {
      const row = e.target.closest('[data-id]');
      if (!row) return;
      setSlot(i, slot, row.dataset.id, { beilage: row.dataset.side || undefined });
      save(); sh.close(); renderPlan(); renderRecipes();
    });
    foot.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'remove') { clearSlot(i, slot); save(); sh.close(); renderPlan(); renderRecipes(); }
      if (b.dataset.act === 'new') { sh.close(); openEditor(null, { assignTo: { day: i, slot } }); }
    });
    setTimeout(() => { if (window.matchMedia('(min-width: 821px)').matches) $('.picker-search', body).focus(); }, 50);
  }

  /* ---------- Automatisch füllen ---------- */
  // Fixierte Gerichte (Schloss) bleiben stehen, alles andere im Zeitraum wird passend dazu neu geplant.
  function openFill() {
    const opt = { scope: ui.fillScope === 'all' ? 'all' : 'week', haupt: true, neben: true };
    const body = document.createElement('div');
    body.className = 'fill';
    const count = t => state.meals.filter(m => m.type === t).length;
    const hauptN = count('haupt') + count('komponente');
    const nebenN = count('leicht');
    const kompN = count('komponente'), sideN = count('beilage');
    const range = () => opt.scope === 'week' ? [...Array(7).keys()].map(d => ui.week * 7 + d) : [...Array(NUM_DAYS).keys()];
    function draw() {
      const fixed = range().reduce((n, i) => n + ['haupt', 'neben'].filter(s => opt[s] && state.days[i][s] && (state.days[i].fix || {})[s]).length, 0);
      body.innerHTML = `
        <p class="fill__intro">Hauptmahlzeit und leichte Kost bekommen jeden Tag ihren festen Platz. Gerichte, die eine Beilage brauchen, werden automatisch mit einer kombiniert. Dabei achtet der Planer darauf, dass sich Protein- und Kohlenhydratquellen an aufeinanderfolgenden Tagen möglichst nicht wiederholen.</p>
        <div class="callout">${icon('i-lock')}<span>${fixed ? `<strong>${fixed} fixierte${fixed === 1 ? 's Gericht bleibt' : ' Gerichte bleiben'}</strong> stehen, der Rest wird passend dazu neu geplant.` : 'Nichts fixiert – alles im Zeitraum wird neu geplant. Tipp: Gerichte, die du selbst einträgst, werden automatisch fixiert.'}</span></div>
        <div class="fill__group"><span class="fill__label">Zeitraum</span>
          <div class="seg seg--full" data-k="scope"><button data-v="week" class="${opt.scope === 'week' ? 'is-active' : ''}">Woche ${ui.week + 1}</button><button data-v="all" class="${opt.scope === 'all' ? 'is-active' : ''}">Alle 3 Wochen</button></div></div>
        <div class="fill__group"><span class="fill__label">Mahlzeiten</span>
          <div class="checks">
            <label class="check"><input type="checkbox" data-c="haupt" ${opt.haupt ? 'checked' : ''}><span>Hauptmahlzeit <em>(${hauptN} Rezepte · ${sideN} Beilagen)</em></span></label>
            <label class="check"><input type="checkbox" data-c="neben" ${opt.neben ? 'checked' : ''}><span>Leichte Kost <em>(${nebenN} Rezepte)</em></span></label>
          </div></div>
        ${hauptN < 4 && opt.haupt ? `<div class="callout callout--warn">${icon('i-warn')}<span>Mit ${hauptN} Rezept${hauptN === 1 ? '' : 'en'} für die Hauptmahlzeit lassen sich Wiederholungen kaum vermeiden. Mehr Rezepte = mehr Abwechslung.</span></div>` : ''}
        ${kompN && !sideN && opt.haupt ? `<div class="callout callout--warn">${icon('i-warn')}<span>Du hast ${kompN} Gericht${kompN === 1 ? '' : 'e'}, das eine Beilage braucht, aber noch keine Rezepte mit der Kategorie „Beilage“.</span></div>` : ''}
        ${!nebenN && opt.neben ? `<div class="callout callout--warn">${icon('i-warn')}<span>Noch keine Rezepte mit der Kategorie „Leichte Kost“.</span></div>` : ''}`;
    }
    draw();
    body.addEventListener('click', e => {
      const b = e.target.closest('[data-v]');
      if (b) { opt[b.parentElement.dataset.k] = b.dataset.v; ui.fillScope = opt.scope; saveUi(); draw(); }
    });
    body.addEventListener('change', e => { const c = e.target.closest('[data-c]'); if (c) { opt[c.dataset.c] = c.checked; draw(); } });
    const foot = document.createElement('div');
    foot.className = 'sheet__foot-inner';
    foot.innerHTML = `<button class="btn btn--ghost" data-act="cancel">Abbrechen</button><button class="btn btn--primary" data-act="go">${icon('i-spark')}Füllen</button>`;
    const sh = openSheet({ title: 'Plan automatisch füllen', body, foot, size: 'sm' });
    foot.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'cancel') return sh.close();
      const slots = ['haupt', 'neben'].filter(s => opt[s] && state.meals.some(m => P.isCompatible(m, s)));
      if (!slots.length) { toast('Keine passenden Rezepte vorhanden.'); return; }
      b.disabled = true; b.innerHTML = 'Plane …';
      setTimeout(() => {
        const indices = range();
        undoDays = cloneDays(state.days);
        const res = P.autofill(state.days, state.meals, { indices, slots });
        state.days = res.days.map((d, idx) => Object.assign({}, d, { note: state.days[idx].note }));
        save(); sh.close(); renderPlan(); renderRecipes(); renderShop();
        const hl = P.computeHighlights(state.days, state.meals);
        const marked = indices.filter(i => hl[i].severity !== 'none').length;
        toast(marked ? `Plan gefüllt · ${marked} Tag${marked === 1 ? '' : 'e'} ließen sich nicht ohne Wiederholung planen` : 'Plan gefüllt · keine Wiederholungen', { label: 'Rückgängig', fn: undo });
      }, 30);
    });
  }
  $('#btnFill').addEventListener('click', () => {
    if (!state.meals.length) return emptyRecipesPrompt();
    openFill();
  });

  async function emptyRecipesPrompt() {
    const ok = await confirmDialog({ title: 'Noch keine Rezepte', text: 'Zum Füllen braucht der Planer Rezepte. Sollen ein paar Beispielrezepte geladen werden? Du kannst sie jederzeit ändern oder löschen.', ok: 'Beispiele laden', cancel: 'Selbst anlegen' });
    if (ok) loadSeed(); else { setView('rezepte'); openEditor(null); }
  }

  /* =========================================================
     Rezeptbuch
     ========================================================= */
  function renderRecipes() {
    $$('#recipeFilter [data-filter]').forEach(b => { const on = b.dataset.filter === ui.recipeFilter; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on); });
    const q = ($('#recipeSearch').value || '').trim().toLowerCase();
    const grid = $('#recipeGrid');
    if (!state.meals.length) {
      grid.innerHTML = `<div class="empty">
        <svg class="empty__logo"><use href="#logo"/></svg>
        <h2>Dein Rezeptbuch ist noch leer</h2>
        <p>Lege Gerichte mit Zutaten und Arbeitsschritten an – daraus entstehen Plan, Nährwerte und Einkaufsliste.</p>
        <div class="btn-row btn-row--center"><button class="btn btn--primary" data-empty="new">${icon('i-plus')}Erstes Rezept anlegen</button><button class="btn btn--ghost" data-empty="seed">Beispielrezepte laden</button></div>
      </div>`;
      return;
    }
    const list = state.meals
      .filter(m => ui.recipeFilter === 'alle' || m.type === ui.recipeFilter)
      .filter(m => !q || [m.name, m.carb, m.protein, m.ingredients.map(x => x.name).join(' ')].join(' ').toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    if (!list.length) { grid.innerHTML = `<div class="empty-mini">Keine Rezepte gefunden.</div>`; return; }
    grid.innerHTML = list.map(m => {
      const n = nutrition(m);
      const uses = usageCount(m.id);
      const incomplete = !m.ingredients.length || !m.steps.length;
      return `<button class="recipe-card" data-id="${m.id}">
        <span class="recipe-card__top">
          <span class="type-pill type-pill--${m.type}">${TYPE_LABEL[m.type]}</span>
          ${m.time ? `<span class="muted-sm">${icon('i-clock')}${m.time} min</span>` : ''}
        </span>
        <span class="recipe-card__name">${esc(m.name)}</span>
        ${tagsHtml(m)}
        <span class="recipe-card__foot">
          ${n.hasData ? `<span><strong>${fmtNum(n.perServing.kcal)}</strong> kcal</span><span><strong>${fmtNum(n.perServing.p)}</strong> g Protein</span>` : `<span class="muted-sm">${incomplete ? 'Rezept unvollständig' : 'keine Nährwerte'}</span>`}
          ${uses ? `<span class="recipe-card__uses">${uses}× im Plan</span>` : ''}
        </span>
      </button>`;
    }).join('');
  }
  $('#recipeGrid').addEventListener('click', e => {
    const c = e.target.closest('.recipe-card');
    if (c) return openRecipe(c.dataset.id);
    const em = e.target.closest('[data-empty]');
    if (em) em.dataset.empty === 'seed' ? loadSeed() : openEditor(null);
  });
  $('#recipeSearch').addEventListener('input', renderRecipes);
  $('#recipeFilter').addEventListener('click', e => { const b = e.target.closest('[data-filter]'); if (b) { ui.recipeFilter = b.dataset.filter; saveUi(); renderRecipes(); } });
  $('#btnNewRecipe').addEventListener('click', () => openEditor(null));

  /* ---------- Rezept-Ansicht ---------- */
  function nutriHtml(n) {
    if (!n.hasData) {
      return `<div class="nutri nutri--empty"><span class="nutri__title">Nährwerte</span><p>Trage Zutaten mit Mengen ein (z. B. „200 g Reis“), dann schätzt die App die Nährwerte pro Portion.</p></div>`;
    }
    const ps = n.perServing;
    const kP = ps.p * 4, kC = ps.c * 4, kF = ps.f * 9, kT = kP + kC + kF || 1;
    const pct = v => Math.round(v / kT * 100);
    const cov = n.considered ? `${n.counted} von ${n.considered} Zutaten erkannt` : '';
    return `<div class="nutri">
      <div class="nutri__head"><span class="nutri__title">Pro Portion</span><span class="badge">Schätzung</span></div>
      <div class="nutri__kcal"><strong>${fmtNum(ps.kcal)}</strong> kcal</div>
      <div class="macro-bar" aria-hidden="true"><span class="mb-p" style="width:${pct(kP)}%"></span><span class="mb-c" style="width:${pct(kC)}%"></span><span class="mb-f" style="width:${pct(kF)}%"></span></div>
      <dl class="nutri__grid">
        <div><dt><i class="sw sw-p"></i>Protein</dt><dd>${fmtNum(ps.p)} g</dd></div>
        <div><dt><i class="sw sw-c"></i>Kohlenhydrate</dt><dd>${fmtNum(ps.c)} g</dd></div>
        <div><dt><i class="sw sw-f"></i>Fett</dt><dd>${fmtNum(ps.f)} g</dd></div>
        <div><dt><i class="sw"></i>Ballaststoffe</dt><dd>${fmtNum(ps.fib)} g</dd></div>
      </dl>
      <p class="nutri__cov${n.coverage < 0.75 ? ' is-low' : ''}">${cov}${n.unmatched.length ? `<br>Nicht berücksichtigt: ${esc(n.unmatched.join(', '))}` : ''}</p>
    </div>`;
  }

  function openRecipe(id, ctx) {
    const m = getMeal(id);
    if (!m) return;
    let portions = m.servings;
    const sideInPlan = ctx && ctx.slot === 'haupt' && P.needsSide(m) ? getMeal(state.days[ctx.day].beilage) : null;
    const body = document.createElement('div');
    body.className = 'recipe';
    const n = nutrition(m);
    function ingList() {
      const f = portions / m.servings;
      if (!m.ingredients.length) return `<p class="muted-block">Noch keine Zutaten hinterlegt.</p>`;
      return `<ul class="ing-list">${m.ingredients.map(ing => {
        if (ing.head) return `<li class="ing-head">${esc(ing.name)}</li>`;
        const x = fmtIng(ing, f); return `<li><span class="ing-amt">${esc(x.amt)}</span><span>${esc(x.name)}</span></li>`;
      }).join('')}</ul>`;
    }
    function drawSteps() {
      const box = $('.steps-wrap', body);
      if (!m.steps.length) { box.innerHTML = `<p class="muted-block">Noch keine Arbeitsschritte hinterlegt.</p>`; return; }
      const f = portions / m.servings;
      box.innerHTML = R.stepGroups(m.steps).map(g => `${g.title ? `<h4 class="steps__head">${esc(g.title)}</h4>` : ''}<ol class="steps" start="${g.steps.length ? g.steps[0].n : 1}" style="counter-reset: s ${g.steps.length ? g.steps[0].n - 1 : 0}">${g.steps.map(st => `<li><div class="step-text">${R.inline(st.text)}</div></li>`).join('')}</ol>`).join('');
      $$('.step-text', box).forEach(el => R.annotateStep(el, m.ingredients, ing => fmtIng(ing, f), { timers: false }));
    }
    body.innerHTML = `
      <div class="recipe__meta">
        ${tagsHtml(m)}
        <span class="type-pill type-pill--${m.type}">${TYPE_LABEL[m.type]}</span>
        ${m.time ? `<span class="muted-sm">${icon('i-clock')}${m.time} min</span>` : ''}
        ${usageCount(m.id) ? `<span class="muted-sm">${usageCount(m.id)}× im Plan</span>` : ''}
        ${sideInPlan ? `<button type="button" class="link" data-act-r="side">+ Beilage: ${esc(sideInPlan.name)}</button>` : ''}
      </div>
      <div class="recipe__cols">
        <section class="recipe__ing">
          <div class="sec-head"><h3>Zutaten</h3>
            <div class="stepper stepper--sm"><button type="button" data-p="-1" aria-label="Weniger Portionen">−</button><span><strong class="pv">${portions}</strong> Port.</span><button type="button" data-p="1" aria-label="Mehr Portionen">+</button></div>
          </div>
          <div class="ing-wrap">${ingList()}</div>
        </section>
        <aside>${nutriHtml(n)}</aside>
      </div>
      <section class="recipe__steps">
        <div class="sec-head"><h3>Zubereitung</h3>${m.steps.length ? `<button type="button" class="btn btn--ghost btn--sm" data-act-r="cook">${icon('i-cook')}Jetzt kochen</button>` : ''}</div>
        <div class="steps-wrap"></div>
      </section>
      ${m.notes ? `<section class="recipe__notes"><h3>Notizen</h3><div class="md">${R.block(m.notes)}</div></section>` : ''}
      <p class="recipe__tools"><button type="button" class="link" data-act-r="md">${icon('i-copy')}Als Markdown kopieren</button></p>`;
    drawSteps();
    body.addEventListener('click', async e => {
      const ref = e.target.closest('.ing-ref');
      if (ref) return toast(ref.dataset.tip);
      const r = e.target.closest('[data-act-r]');
      if (r && r.dataset.actR === 'cook') return startCook(m, portions);
      if (r && r.dataset.actR === 'side') { sh.close(); return openRecipe(sideInPlan.id, { day: ctx.day, slot: 'beilage' }); }
      if (r && r.dataset.actR === 'md') {
        const md = R.toMarkdown(m);
        try { await navigator.clipboard.writeText(md); toast('Rezept als Markdown kopiert'); }
        catch (err) { downloadText(md, safeFile(m.name) + '.md', 'text/markdown'); toast('Markdown-Datei heruntergeladen'); }
        return;
      }
      const b = e.target.closest('[data-p]');
      if (!b) return;
      portions = Math.max(1, Math.min(20, portions + +b.dataset.p));
      $('.pv', body).textContent = portions;
      $('.ing-wrap', body).innerHTML = ingList();
      drawSteps();
    });
    const foot = document.createElement('div');
    foot.className = 'sheet__foot-inner';
    const right = `<div class="btn-row"><button class="btn btn--ghost btn--icon-only" data-act="edit" aria-label="Bearbeiten" title="Bearbeiten">${icon('i-edit')}<span class="hide-mobile">Bearbeiten</span></button><button class="btn btn--primary" data-act="cook">${icon('i-cook')}Kochen</button></div>`;
    foot.innerHTML = ctx
      ? `<div class="btn-row"><button class="btn btn--ghost btn--danger" data-act="remove">${icon('i-trash')}<span>Aus Plan</span></button><button class="btn btn--ghost" data-act="swap">${icon('i-swap')}<span>Tauschen</span></button></div>${right}`
      : `<span></span>${right}`;
    const subtitle = ctx ? `${DAY_FULL[ctx.day % 7]}, Woche ${Math.floor(ctx.day / 7) + 1} · ${SLOT_LABEL[ctx.slot]}` : '';
    const sh = openSheet({ title: m.name, subtitle, body, foot, size: 'lg' });
    foot.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'edit') { sh.close(); openEditor(m.id, { reopen: ctx || true }); }
      if (a === 'cook') startCook(m, portions);
      if (a === 'swap') { sh.close(); openPicker(ctx.day, ctx.slot); }
      if (a === 'remove') { clearSlot(ctx.day, ctx.slot); save(); sh.close(); renderPlan(); renderRecipes(); toast('Aus dem Plan entfernt'); }
    });
  }

  /* ---------- Import & Websuche ---------- */
  const SEARCH_SITES = [
    { label: 'Chefkoch', url: q => `https://www.chefkoch.de/rs/s0/${encodeURIComponent(q)}/Rezepte.html` },
    { label: 'Cookidoo', url: q => `https://cookidoo.de/search/de-DE?query=${encodeURIComponent(q)}` },
    { label: 'Google', url: q => `https://www.google.com/search?q=${encodeURIComponent(q + ' Rezept')}` }
  ];
  const isLocal = () => location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  async function fetchRecipe(url) {
    // Ohne Server geht nur der direkte Abruf – den erlauben die wenigsten Seiten (CORS).
    // Für alle anderen gibt es das Lesezeichen „→ Essenplaner“ (siehe bookmarkletCode).
    try {
      const res = await fetch(url);
      const node = R.extractRecipeFromHtml(await res.text());
      if (node) return R.fromSchema(node, url);
      throw Object.assign(new Error('Auf dieser Seite wurde kein Rezept gefunden.'), { final: true });
    } catch (e) {
      if (e.final) throw e;
      throw new Error('Diese Seite lässt sich nicht direkt laden. Öffne das Rezept und tippe dort auf das Lesezeichen „→ Essenplaner“ – oder kopiere den Rezepttext unten hinein.');
    }
  }

  // Lesezeichen-Code: läuft auf der Rezeptseite, liest das schema.org-Rezept und öffnet damit den Essenplaner.
  // Die Daten stehen hinter dem #, werden also an keinen Server geschickt.
  const appUrl = () => location.href.split('#')[0].split('?')[0];
  function bookmarkletCode() {
    const src = `(()=>{const A=${JSON.stringify(appUrl())};` +
      `const f=(d,n)=>{if(!d||typeof d!='object'||n>6)return null;if(Array.isArray(d)){for(const x of d){const r=f(x,n+1);if(r)return r}return null}` +
      `if([].concat(d['@type']||[]).some(t=>/Recipe$/i.test(String(t))))return d;` +
      `for(const k of['@graph','mainEntity','mainEntityOfPage','itemListElement','item'])if(d[k]){const r=f(d[k],n+1);if(r)return r}return null};` +
      `let r=null;for(const s of document.querySelectorAll('script[type*="ld+json"]')){try{r=f(JSON.parse(s.textContent),0)}catch(e){}if(r)break}` +
      `if(!r){alert('Auf dieser Seite wurde kein Rezept gefunden. Tipp: Rezepttext kopieren und im Essenplaner einfügen.');return}` +
      `const o={};['@type','name','headline','description','recipeYield','yield','totalTime','prepTime','cookTime','recipeIngredient','ingredients','recipeInstructions','instructions','recipeCategory','recipeCuisine','keywords'].forEach(k=>{if(r[k]!=null)o[k]=r[k]});` +
      `const b=btoa(unescape(encodeURIComponent(JSON.stringify({recipe:o,url:location.href})))).replace(/[+]/g,'-').replace(/[/]/g,'_').replace(/=+$/,'');` +
      `location.href=A+'\\x23import='+b})()`;
    return 'javascript:' + src;
  }

  // Vom Lesezeichen übergebenes Rezept (#import=…) übernehmen
  function takeBookmarkletImport() {
    const m = location.hash.match(/^#import=([\w-]+)$/);
    if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search + '#rezepte');
    setView('rezepte', false);
    try {
      const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      const j = JSON.parse(decodeURIComponent(escape(atob(b64))));
      openDraft(R.fromSchema(j.recipe, j.url));
    } catch (e) { toast('Das Rezept vom Lesezeichen ließ sich nicht lesen.'); }
    return true;
  }

  // Mehrere Rezepte in einer Markdown-Datei (durch --- getrennt, jedes mit „# Name“)
  function splitRecipes(text) {
    const parts = String(text).split(/\n\s*-{3,}\s*\n/);
    return parts.length > 1 && parts.every(p => /^\s*#\s+\S/m.test(p)) ? parts : [text];
  }

  function draftToMeal(d) {
    const src = N.deriveSources(d.ingredients);
    return normalizeMeal(Object.assign({}, d, {
      id: uid(),
      carb: d.carb || (src.carb ? src.carb.label : ''),
      protein: d.protein || (src.protein ? src.protein.label : '')
    }));
  }

  function openDraft(d, sh) {
    if (!d || (!d.ingredients.length && !d.steps.length)) { toast('Darin wurde kein Rezept erkannt.'); return false; }
    if (sh) sh.close(true);
    openEditor(null, { draft: d });
    if (state.meals.some(x => x.name.toLowerCase() === d.name.toLowerCase())) setTimeout(() => toast(`„${d.name}“ gibt es schon im Rezeptbuch.`), 400);
    return true;
  }

  async function importTexts(texts, sh) {
    const drafts = [];
    for (const t of texts) {
      if (/^\s*\{/.test(t)) {
        try { const j = JSON.parse(t); if (Array.isArray(j.meals) && Array.isArray(j.days)) { toast('Das ist eine Essenplaner-Sicherung – bitte unter Mehr → Daten → Import einlesen.'); return; } } catch (e) { /* kein JSON */ }
      }
      splitRecipes(t).forEach(part => { const d = R.parseAny(part); if (d && (d.ingredients.length || d.steps.length)) drafts.push(d); });
    }
    if (!drafts.length) return toast('Darin wurde kein Rezept erkannt.');
    if (drafts.length === 1) return openDraft(drafts[0], sh);
    if (!await confirmDialog({ title: `${drafts.length} Rezepte importieren?`, text: drafts.map(d => d.name).join(', '), ok: 'Importieren' })) return;
    const meals = drafts.map(draftToMeal);
    state.meals.push(...meals);
    save(); if (sh) sh.close(true); renderAll();
    const noSrc = meals.filter(x => !x.carb || !x.protein).length;
    toast(`${meals.length} Rezepte importiert${noSrc ? ` · bei ${noSrc} fehlt eine Quelle` : ''}`);
  }

  function openImport(pre) {
    pre = pre || {};
    const body = document.createElement('div');
    body.className = 'imp';
    body.innerHTML = `
      <section class="imp__sec">
        <h3 class="imp__h">${icon('i-link')}Von einer Rezeptseite</h3>
        <p class="imp__lead">Mit dem Lesezeichen „→ Essenplaner“ holst du ein Rezept direkt von der Seite, auf der du gerade bist – Chefkoch, Cookidoo, Lecker und die meisten anderen.</p>
        <div class="imp__bm">
          <a class="btn btn--primary imp__bm-drag" data-bm href="#" title="In die Lesezeichenleiste ziehen">${icon('i-import')}→ Essenplaner</a>
          <button type="button" class="btn btn--ghost imp__bm-copy" data-act-i="bmcopy">${icon('i-note')}<span>Lesezeichen-Code kopieren</span></button>
        </div>
        <details class="imp__how">
          <summary>So richtest du das Lesezeichen ein</summary>
          <div class="imp__how-body">
            <p class="imp__how-dev"><strong>Am Computer</strong></p>
            <ol><li>Den grünen Knopf „→ Essenplaner“ in die Lesezeichenleiste ziehen.</li><li>Auf einer Rezeptseite das Lesezeichen anklicken.</li></ol>
            <p class="imp__how-dev"><strong>Am iPhone (Safari)</strong></p>
            <ol><li>„Lesezeichen-Code kopieren“ tippen.</li><li>Irgendeine Seite als Lesezeichen sichern (Teilen → Lesezeichen hinzufügen).</li><li>Lesezeichen bearbeiten, Name „→ Essenplaner“, Adresse durch den kopierten Code ersetzen.</li><li>Auf einer Rezeptseite: Adressleiste antippen, „Essenplaner“ tippen und das Lesezeichen wählen.</li></ol>
          </div>
        </details>
        <form class="imp__row imp__row--url" data-f="url">
          <label class="search search--sm"><svg aria-hidden="true"><use href="#i-link"/></svg><input type="url" name="url" aria-label="Link zum Rezept" placeholder="Oder Link einfügen …" inputmode="url" autocomplete="off" value="${esc(pre.url || '')}"></label>
          ${navigator.clipboard && navigator.clipboard.readText ? `<button type="button" class="btn btn--ghost btn--sm" data-act-i="paste">Einfügen</button>` : ''}
          <button type="submit" class="btn btn--ghost btn--sm">Laden</button>
        </form>
        <p class="imp__msg" role="status" aria-live="polite"></p>
        <p class="imp__hint">Ein eingefügter Link klappt nur bei wenigen Seiten – das Lesezeichen funktioniert fast überall.</p>
      </section>
      <section class="imp__sec">
        <h3 class="imp__h">${icon('i-search')}Rezept im Web suchen</h3>
        <form class="imp__row" data-f="search">
          <label class="search"><svg aria-hidden="true"><use href="#i-search"/></svg><input type="search" name="q" aria-label="Rezept im Web suchen" placeholder="z. B. Linsencurry" autocomplete="off"></label>
        </form>
        <div class="imp__sites">${SEARCH_SITES.map((x, i) => `<button type="button" class="btn btn--ghost btn--sm" data-site="${i}">${esc(x.label)} ${icon('i-ext')}</button>`).join('')}</div>
        <div class="imp__own"></div>
        <p class="imp__hint">Die Suche öffnet sich in einem neuen Tab. Rezept aussuchen und dort das Lesezeichen „→ Essenplaner“ antippen.</p>
      </section>
      <section class="imp__sec">
        <h3 class="imp__h">${icon('i-note')}Text, Markdown oder Datei</h3>
        <textarea class="imp__text" rows="6" aria-label="Rezepttext" placeholder="Rezept einfügen, z. B.&#10;&#10;# Linsencurry&#10;Portionen: 2&#10;## Zutaten&#10;- 150 g rote Linsen&#10;## Zubereitung&#10;1. Zwiebel in den Topf geben …"></textarea>
        <div class="btn-row">
          <button type="button" class="btn btn--ghost" data-act-i="text">Text übernehmen</button>
          <button type="button" class="btn btn--ghost" data-act-i="file">Datei wählen …</button>
          <input type="file" hidden multiple accept=".md,.markdown,.txt,.json,.html,.htm,text/markdown,text/plain,application/json,text/html">
        </div>
        <p class="imp__hint">Erkannt werden Markdown (Überschriften „Zutaten“ / „Zubereitung“), einfacher Text und JSON-LD. Mehrere Rezepte in einer .md-Datei mit <code>---</code> trennen.</p>
      </section>`;
    const sh = openSheet({ title: 'Rezept importieren', body, size: 'md' });
    const bm = $('[data-bm]', body);
    bm.href = bookmarkletCode();
    bm.addEventListener('click', e => { e.preventDefault(); toast('Diesen Knopf in die Lesezeichenleiste ziehen – Anleitung darunter.'); const d = $('.imp__how', body); d.open = true; });
    const urlInput = $('[name="url"]', body), msg = $('.imp__msg', body);

    async function loadUrl() {
      let url = urlInput.value.trim();
      const found = url.match(/https?:\/\/\S+/);
      if (found) url = found[0];
      else if (/^[\w-]+(\.[\w-]+)+\//.test(url)) url = 'https://' + url;
      if (!/^https?:\/\//.test(url)) { msg.className = 'imp__msg is-err'; msg.textContent = 'Bitte einen vollständigen Link einfügen (https://…).'; urlInput.focus(); return; }
      urlInput.value = url;
      const btn = $('[data-f="url"] [type="submit"]', body);
      btn.disabled = true; btn.textContent = 'Lade …';
      msg.className = 'imp__msg'; msg.textContent = '';
      try {
        const d = await fetchRecipe(url);
        if (!openDraft(d, sh)) { msg.className = 'imp__msg is-err'; msg.textContent = 'Auf der Seite stehen keine Zutaten oder Schritte.'; }
      } catch (err) {
        msg.className = 'imp__msg is-err'; msg.textContent = err.message;
      } finally { btn.disabled = false; btn.textContent = 'Laden'; }
    }

    function drawOwn() {
      const q = $('[name="q"]', body).value.trim().toLowerCase();
      const hits = q.length < 2 ? [] : state.meals.filter(m => [m.name, m.ingredients.map(x => x.name).join(' ')].join(' ').toLowerCase().includes(q)).slice(0, 5);
      $('.imp__own', body).innerHTML = hits.length ? `<span class="imp__own-label">Schon im Rezeptbuch:</span>${hits.map(m => `<button type="button" class="link" data-own="${m.id}">${esc(m.name)}</button>`).join(' · ')}` : '';
    }

    body.addEventListener('submit', e => {
      e.preventDefault();
      if (e.target.dataset.f === 'url') loadUrl();
      if (e.target.dataset.f === 'search') $('[data-site="0"]', body).click();
    });
    $('[name="q"]', body).addEventListener('input', drawOwn);
    body.addEventListener('click', async e => {
      const site = e.target.closest('[data-site]');
      if (site) {
        const q = $('[name="q"]', body).value.trim();
        if (!q) { toast('Erst einen Suchbegriff eingeben.'); $('[name="q"]', body).focus(); return; }
        window.open(SEARCH_SITES[+site.dataset.site].url(q), '_blank', 'noopener');
        return;
      }
      const own = e.target.closest('[data-own]');
      if (own) { sh.close(true); openRecipe(own.dataset.own); return; }
      const b = e.target.closest('[data-act-i]');
      if (!b) return;
      if (b.dataset.actI === 'bmcopy') {
        try { await navigator.clipboard.writeText(bookmarkletCode()); toast('Lesezeichen-Code kopiert.'); }
        catch (err) { $('.imp__text', body).value = bookmarkletCode(); toast('Kopieren ging nicht – der Code steht jetzt unten im Textfeld.'); }
        return;
      }
      if (b.dataset.actI === 'paste') {
        try { const t = await navigator.clipboard.readText(); if (t) { urlInput.value = t.trim(); if (/https?:\/\//.test(t)) loadUrl(); } }
        catch (err) { toast('Kein Zugriff auf die Zwischenablage – bitte lange tippen und „Einsetzen“.'); urlInput.focus(); }
      }
      if (b.dataset.actI === 'text') {
        const t = $('.imp__text', body).value;
        if (!t.trim()) { toast('Erst einen Rezepttext einfügen.'); return; }
        const link = t.trim().match(/^https?:\/\/\S+$/);
        if (link) { urlInput.value = link[0]; return loadUrl(); }
        importTexts([t], sh);
      }
      if (b.dataset.actI === 'file') $('input[type="file"]', body).click();
    });
    $('input[type="file"]', body).addEventListener('change', async e => {
      const files = [...e.target.files];
      e.target.value = '';
      if (!files.length) return;
      const texts = await Promise.all(files.map(f => f.text()));
      importTexts(texts, sh);
    });
    if (pre.url && pre.auto) loadUrl();

  }
  $('#btnImportRecipe').addEventListener('click', () => openImport());

  /* ---------- Rezept-Editor ---------- */
  function openEditor(id, opts) {
    opts = opts || {};
    const m = id ? getMeal(id) : (opts.draft ? normalizeMeal(Object.assign({}, opts.draft, { id: 'draft' })) : null);
    const isNew = !id;
    const slotType = { haupt: 'haupt', neben: 'leicht', beilage: 'beilage' };
    const curType = m ? m.type : (opts.assignTo && slotType[opts.assignTo.slot]) || 'haupt';
    const carbs = [...new Set(state.meals.map(x => x.carb).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
    const prots = [...new Set(state.meals.map(x => x.protein).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
    const body = document.createElement('form');
    body.className = 'editor';
    body.noValidate = true;
    body.innerHTML = `
      <label class="field"><span>Name</span><input name="name" required placeholder="z. B. Hähnchen-Reis-Bowl" value="${esc(m ? m.name : '')}"></label>
      <div class="field-row">
        <label class="field"><span>Hauptkohlenhydratquelle</span><input name="carb" list="dlCarb" placeholder="wird aus Zutaten erkannt" value="${esc(m ? m.carb : '')}"><span class="src-hint" data-hint="carb"></span></label>
        <label class="field"><span>Proteinquelle</span><input name="protein" list="dlProt" placeholder="wird aus Zutaten erkannt" value="${esc(m ? m.protein : '')}"><span class="src-hint" data-hint="protein"></span></label>
      </div>
      <datalist id="dlCarb">${carbs.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <datalist id="dlProt">${prots.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <div class="field-row field-row--3">
        <label class="field"><span>Kategorie</span>
          <select name="type">
            ${TYPES.map(t => `<option value="${t}" ${curType === t ? 'selected' : ''}>${TYPE_LABEL[t]}</option>`).join('')}
          </select><span class="src-hint type-hint"></span></label>
        <label class="field"><span>Portionen</span><input name="servings" type="number" min="1" max="20" inputmode="numeric" value="${m ? m.servings : 2}"></label>
        <label class="field"><span>Zeit (Min.)</span><input name="time" type="number" min="0" max="999" inputmode="numeric" placeholder="–" value="${m && m.time ? m.time : ''}"></label>
      </div>
      <label class="field"><span>Zutaten <em>eine pro Zeile, Mengen roh/ungekocht · Abschnitt mit „## Für die Soße“</em></span>
        <textarea name="ingredients" rows="8" placeholder="200 g Basmatireis&#10;300 g Hähnchenbrust&#10;1 Brokkoli&#10;2 EL Sojasauce&#10;Salz, Pfeffer">${esc(m ? m.ingredients.map(x => N.formatIngredient(x)).join('\n') : '')}</textarea></label>
      <div class="live-nutri" aria-live="polite"></div>
      <label class="field"><span>Zubereitung <em>ein Schritt pro Zeile · Markdown: **fett**, *kursiv*, „## Abschnitt“</em></span>
        <textarea name="steps" rows="6" placeholder="Reis nach Packungsanleitung kochen.&#10;Hähnchen in Streifen schneiden und anbraten.">${esc(m ? m.steps.join('\n') : '')}</textarea></label>
      <label class="field"><span>Notizen <em>optional, mit Markdown</em></span><textarea name="notes" rows="3" placeholder="Variationen, Tipps, [Quelle](https://…) …">${esc(m ? m.notes : '')}</textarea></label>`;
    const F = body.elements;
    const live = $('.live-nutri', body);
    // Hauptquellen aus Zutaten ableiten: leere Felder werden automatisch befüllt,
    // bei eigener abweichender Eingabe erscheint nur ein Vorschlag.
    const auto = { carb: !F.carb.value.trim(), protein: !F.protein.value.trim() };
    let derived = { carb: null, protein: null };
    function preferExisting(label, field) {
      const hit = state.meals.find(x => x[field] && N.sourceKey(x[field]) === N.sourceKey(label));
      return hit ? hit[field] : label;
    }
    function updSources(ings) {
      const d = N.deriveSources(ings);
      ['carb', 'protein'].forEach(fld => {
        derived[fld] = d[fld] ? preferExisting(d[fld].label, fld) : null;
        const input = F[fld], hint = $(`[data-hint="${fld}"]`, body);
        if (auto[fld]) {
          input.value = derived[fld] || '';
          input.classList.toggle('is-auto', !!derived[fld]);
          hint.innerHTML = derived[fld] ? `${icon('i-spark')}aus Zutaten erkannt` : '';
        } else if (derived[fld] && N.sourceKey(derived[fld]) !== N.sourceKey(input.value)) {
          hint.innerHTML = `${icon('i-spark')}Laut Zutaten eher <button type="button" class="link" data-apply="${fld}">${esc(derived[fld])}</button>`;
        } else hint.innerHTML = '';
      });
    }
    ['carb', 'protein'].forEach(fld => F[fld].addEventListener('input', () => {
      auto[fld] = !F[fld].value.trim();
      F[fld].classList.remove('is-auto');
      updSources(F.ingredients.value.split('\n').map(N.parseIngredientLine).filter(Boolean));
    }));
    body.addEventListener('click', e => {
      const b = e.target.closest('[data-apply]');
      if (!b) return;
      const fld = b.dataset.apply;
      F[fld].value = derived[fld]; auto[fld] = true;
      updSources(F.ingredients.value.split('\n').map(N.parseIngredientLine).filter(Boolean));
    });

    function updLive() {
      const ings = F.ingredients.value.split('\n').map(N.parseIngredientLine).filter(Boolean);
      updSources(ings);
      const servings = Math.max(1, parseInt(F.servings.value, 10) || 1);
      if (!ings.length) { live.innerHTML = ''; return; }
      const n = N.computeNutrition({ ingredients: ings, servings });
      live.innerHTML = n.hasData
        ? `<span class="live-nutri__k">≈ ${fmtNum(n.perServing.kcal)} kcal</span><span>${fmtNum(n.perServing.p)} g P</span><span>${fmtNum(n.perServing.c)} g KH</span><span>${fmtNum(n.perServing.f)} g F</span><span class="muted-sm">pro Portion · ${n.counted}/${n.considered} erkannt</span>${n.unmatched.length ? `<span class="live-nutri__miss">Nicht erkannt: ${esc(n.unmatched.join(', '))}</span>` : ''}`
        : `<span class="muted-sm">Noch keine Nährwerte erkennbar – Mengen angeben, z. B. „150 g Reis“.</span>${n.unmatched.length ? `<span class="live-nutri__miss">Nicht erkannt: ${esc(n.unmatched.join(', '))}</span>` : ''}`;
    }
    const TYPE_HINT = {
      haupt: 'Vollständige Mahlzeit',
      komponente: 'Wird im Plan mit einer Beilage kombiniert',
      beilage: 'Wird zu Gerichten kombiniert, die eine Beilage brauchen',
      leicht: 'Für den Platz „Leicht“'
    };
    function updType() { $('.type-hint', body).textContent = TYPE_HINT[F.type.value] || ''; }
    F.type.addEventListener('change', updType);
    updType();
    F.ingredients.addEventListener('input', updLive);
    F.servings.addEventListener('input', updLive);
    updLive();

    const foot = document.createElement('div');
    foot.className = 'sheet__foot-inner';
    foot.innerHTML = `${!isNew ? `<button type="button" class="btn btn--ghost btn--danger" data-act="del">${icon('i-trash')}<span>Löschen</span></button>` : '<span></span>'}
      <div class="btn-row"><button type="button" class="btn btn--ghost" data-act="cancel">Abbrechen</button><button type="button" class="btn btn--primary" data-act="save">Speichern</button></div>`;
    const sh = openSheet({ title: !isNew ? 'Rezept bearbeiten' : opts.draft ? 'Importiertes Rezept prüfen' : 'Neues Rezept', body, foot, size: 'lg', dirtyGuard: opts.draft ? 'always' : true });
    setTimeout(() => { if (!m && window.matchMedia('(min-width: 821px)').matches) F.name.focus(); }, 50);

    function doSave() {
      const f = body.elements;
      // Pflichtfelder je Kategorie: Beilage liefert die Kohlenhydrate, ein Gericht mit Beilage das Protein
      const REQ = { haupt: ['name', 'carb', 'protein'], komponente: ['name', 'protein'], beilage: ['name', 'carb'], leicht: ['name'] };
      const req = REQ[f.type.value] || ['name'];
      let bad = null;
      ['name', 'carb', 'protein'].forEach(k => { const el = f[k]; const miss = req.includes(k) && !el.value.trim(); el.classList.toggle('is-invalid', miss); if (miss && !bad) bad = el; });
      if (bad) { bad.focus(); toast(bad.name === 'name' ? 'Bitte einen Namen eingeben.' : 'Quelle nicht erkannt – bitte von Hand eintragen oder Zutaten mit Mengen ergänzen.'); return; }
      const meal = normalizeMeal({
        id: !isNew ? m.id : uid(),
        name: f.name.value.trim(), carb: f.carb.value.trim(), protein: f.protein.value.trim(),
        type: f.type.value, servings: f.servings.value, time: f.time.value,
        ingredients: f.ingredients.value.split('\n').map(N.parseIngredientLine).filter(Boolean),
        steps: f.steps.value.split('\n').map(s => s.trim().replace(/^(?:\d+[.)]|[-•+]|\*(?=\s))\s*/, '')).filter(Boolean),
        notes: f.notes.value.trim()
      });
      if (!isNew) {
        state.meals[state.meals.findIndex(x => x.id === m.id)] = meal;
        purgeMeal(meal, false); // passt das Gericht nicht mehr in einen Platz? dann entfernen
      } else state.meals.push(meal);
      const at = opts.assignTo;
      if (at && (at.slot === 'beilage' ? meal.type === 'beilage' : P.isCompatible(meal, at.slot))) setSlot(at.day, at.slot, meal.id);
      save(); sh.close(true); renderAll();
      if (opts.reopen) openRecipe(meal.id, opts.reopen === true ? null : opts.reopen);
      else toast(!isNew ? 'Rezept gespeichert' : 'Rezept angelegt', isNew ? { label: 'Öffnen', fn: () => openRecipe(meal.id) } : null);
    }
    foot.addEventListener('click', async e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'cancel') return sh.close();
      if (b.dataset.act === 'save') return doSave();
      if (b.dataset.act === 'del') {
        const uses = usageCount(m.id);
        if (!await confirmDialog({ title: 'Rezept löschen?', text: `„${m.name}“ wird gelöscht${uses ? ` und an ${uses} Stelle${uses === 1 ? '' : 'n'} aus dem Plan entfernt` : ''}.`, ok: 'Löschen', danger: true })) return;
        state.meals = state.meals.filter(x => x.id !== m.id);
        purgeMeal(m, true);
        save(); sh.close(true); renderAll(); toast('Rezept gelöscht');
      }
    });
    body.addEventListener('submit', e => { e.preventDefault(); doSave(); });
  }

  /* =========================================================
     Einkaufsliste
     ========================================================= */
  function shoppingItems(w) {
    const persons = state.settings.persons || 2;
    const items = new Map();
    const missing = new Set();
    for (let i = w * 7; i < w * 7 + 7; i++) {
      PLAN_SLOTS.forEach(s => {
        const m = getMeal(state.days[i][s]);
        if (!m) return;
        if (!m.ingredients.length) { missing.add(m.name); return; }
        const f = persons / m.servings;
        m.ingredients.forEach(ing => {
          if (ing.head) return;
          const key = N.norm(ing.name).replace(/(en|n|e|s)$/, '') + '|' + (ing.amount == null ? '-' : ing.unit);
          let it = items.get(key);
          if (!it) { it = { key, name: ing.name, unit: ing.unit, amount: ing.amount == null ? null : 0, cat: N.categoryFor(ing.name), from: new Set() }; items.set(key, it); }
          if (ing.amount != null) it.amount += ing.amount * f;
          it.from.add(m.name);
        });
      });
    }
    return { items: [...items.values()], missing: [...missing] };
  }

  function renderShop() {
    renderWeekSeg($('#shopWeekSeg'), ui.shopWeek, w => { ui.shopWeek = w; saveUi(); renderShop(); });
    $('#personsVal').textContent = state.settings.persons || 2;
    const { items, missing } = shoppingItems(ui.shopWeek);
    const checked = state.shopping['w' + ui.shopWeek] || {};
    const el = $('#shopList');
    if (!items.length && !missing.length) {
      el.innerHTML = `<div class="empty"><svg class="empty__ico"><use href="#i-cart"/></svg><h2>Noch nichts einzukaufen</h2><p>Plane Gerichte für Woche ${ui.shopWeek + 1} – die Zutaten landen automatisch hier.</p><div class="btn-row btn-row--center"><button class="btn btn--ghost" data-nav="plan">Zum Plan</button></div></div>`;
      return;
    }
    const open = items.filter(i => !checked[i.key]).length;
    let html = `<p class="shop__count">${open} von ${items.length} offen${Object.keys(checked).length ? ` · <button class="link" id="shopReset">Häkchen zurücksetzen</button>` : ''}</p>`;
    if (missing.length) html += `<div class="callout">${icon('i-note')}<span>Ohne Zutatenliste: ${esc(missing.join(', '))}</span></div>`;
    Object.keys(N.CATS).forEach(cat => {
      const list = items.filter(i => i.cat === cat).sort((a, b) => (!!checked[a.key] - !!checked[b.key]) || a.name.localeCompare(b.name, 'de'));
      if (!list.length) return;
      html += `<section class="shop__group"><h3>${N.CATS[cat]}</h3><ul>${list.map(it => {
        const x = fmtIng({ amount: it.amount, unit: it.unit, name: it.name }, 1);
        return `<li class="${checked[it.key] ? 'is-done' : ''}"><label><input type="checkbox" data-key="${esc(it.key)}" ${checked[it.key] ? 'checked' : ''}><span class="shop__amt">${esc(x.amt)}</span><span class="shop__name">${esc(it.name)}<small>${esc([...it.from].join(', '))}</small></span></label></li>`;
      }).join('')}</ul></section>`;
    });
    el.innerHTML = html;
  }
  $('#shopList').addEventListener('change', e => {
    const cb = e.target.closest('[data-key]');
    if (!cb) return;
    const k = 'w' + ui.shopWeek;
    state.shopping[k] = state.shopping[k] || {};
    if (cb.checked) state.shopping[k][cb.dataset.key] = true; else delete state.shopping[k][cb.dataset.key];
    save(); renderShop();
  });
  $('#shopList').addEventListener('click', e => {
    if (e.target.id === 'shopReset') { state.shopping['w' + ui.shopWeek] = {}; save(); renderShop(); }
  });
  $('#personsStepper').addEventListener('click', e => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    state.settings.persons = Math.max(1, Math.min(12, (state.settings.persons || 2) + +b.dataset.step));
    save(); renderShop();
  });
  $('#btnCopyList').addEventListener('click', async () => {
    const { items } = shoppingItems(ui.shopWeek);
    const checked = state.shopping['w' + ui.shopWeek] || {};
    let txt = `Einkauf Woche ${ui.shopWeek + 1}\n`;
    Object.keys(N.CATS).forEach(cat => {
      const list = items.filter(i => i.cat === cat && !checked[i.key]);
      if (!list.length) return;
      txt += `\n${N.CATS[cat]}\n` + list.map(it => { const x = fmtIng(it, 1); return `• ${[x.amt, it.name].filter(Boolean).join(' ')}`; }).join('\n') + '\n';
    });
    try {
      if (navigator.share && window.matchMedia('(max-width: 820px)').matches) await navigator.share({ title: 'Einkaufsliste', text: txt });
      else { await navigator.clipboard.writeText(txt); toast('Einkaufsliste kopiert'); }
    } catch (e) { if (e && e.name !== 'AbortError') toast('Kopieren nicht möglich'); }
  });

  /* =========================================================
     Einstellungen, Konto, Daten
     ========================================================= */
  const STATUS_TEXT = { off: 'Nur lokal', signedout: 'Nicht angemeldet', syncing: 'Synchronisiere …', synced: 'Synchronisiert', offline: 'Offline', error: 'Sync-Fehler' };

  function renderSyncBadge(status) {
    const b = $('#syncBadge');
    b.className = 'sync-badge sync-badge--' + status;
    b.innerHTML = `${icon('i-cloud')}<span aria-hidden="true">${STATUS_TEXT[status] || ''}</span>`;
    b.title = STATUS_TEXT[status] || '';
    b.setAttribute('aria-label', 'Synchronisierung: ' + (STATUS_TEXT[status] || 'unbekannt'));
  }

  function renderAccount() {
    const card = $('#accountCard');
    const status = Sync.status;
    if (!Sync.isConfigured()) {
      card.innerHTML = `<h2 class="card__title">Konto &amp; Synchronisierung</h2>
        <p class="card__text">Die Cloud-Synchronisierung ist noch nicht eingerichtet. Trage die Supabase-URL und den anon-Key in <code>js/config.js</code> ein und führe <code>supabase/schema.sql</code> einmal aus – die Anleitung steht in der README. Bis dahin wird alles nur auf diesem Gerät gespeichert.</p>`;
      return;
    }
    const u = Sync.user;
    if (!u) {
      card.innerHTML = `<h2 class="card__title">Konto &amp; Synchronisierung</h2>
        <p class="card__text">Melde dich an, um deinen Plan zwischen Handy und Laptop zu synchronisieren.</p>
        <form class="auth" id="authForm">
          <label class="field"><span>E-Mail</span><input name="email" type="email" autocomplete="email" required></label>
          <label class="field"><span>Passwort</span><input name="password" type="password" autocomplete="current-password" minlength="6" required></label>
          <div class="btn-row"><button class="btn btn--primary" data-auth="in">Anmelden</button><button class="btn btn--ghost" data-auth="up">Konto erstellen</button></div>
          <p class="auth__msg" id="authMsg"></p>
        </form>`;
      const form = $('#authForm');
      form.addEventListener('click', async e => {
        const b = e.target.closest('[data-auth]');
        if (!b) return;
        e.preventDefault();
        const msg = $('#authMsg');
        const email = form.email.value.trim(), pw = form.password.value;
        if (!email || pw.length < 6) { msg.textContent = 'Bitte E-Mail und ein Passwort mit mind. 6 Zeichen eingeben.'; return; }
        b.disabled = true; msg.textContent = '';
        try {
          if (b.dataset.auth === 'in') await Sync.signIn(email, pw);
          else {
            const r = await Sync.signUp(email, pw);
            msg.textContent = r.needsConfirmation ? 'Fast geschafft: Bitte bestätige die E-Mail, die Supabase dir geschickt hat, und melde dich dann an.' : 'Konto erstellt.';
          }
        } catch (err) {
          msg.textContent = /invalid login/i.test(err.message) ? 'E-Mail oder Passwort falsch.' : /not confirmed/i.test(err.message) ? 'Bitte zuerst die Bestätigungs-E-Mail anklicken.' : err.message;
        } finally { b.disabled = false; }
      });
      return;
    }
    card.innerHTML = `<h2 class="card__title">Konto &amp; Synchronisierung</h2>
      <p class="card__text">Angemeldet als <strong>${esc(u.email)}</strong></p>
      <p class="sync-line sync-line--${status}">${icon('i-cloud')}${STATUS_TEXT[status]}${status === 'error' && Sync._msg ? ` – ${esc(Sync._msg)}` : ''}</p>
      <div class="btn-row"><button class="btn btn--ghost" id="btnSyncNow">Jetzt synchronisieren</button><button class="btn btn--ghost" id="btnSignOut">Abmelden</button></div>`;
    $('#btnSyncNow').onclick = () => Sync.reconcile();
    $('#btnSignOut').onclick = async () => {
      if (!await confirmDialog({ title: 'Abmelden?', text: 'Der aktuelle Stand bleibt auf diesem Gerät erhalten.', ok: 'Abmelden' })) return;
      Sync.signOut();
    };
  }

  function loadSeed() {
    const existing = new Set(state.meals.map(m => m.name.toLowerCase()));
    const add = (window.EPSeed || []).filter(r => !existing.has(r.name.toLowerCase())).map(r => normalizeMeal(Object.assign({}, r, { id: uid() })));
    state.meals.push(...add);
    save(); renderAll();
    toast(add.length ? `${add.length} Beispielrezepte geladen` : 'Beispielrezepte sind schon vorhanden');
  }

  $('#btnSeed').addEventListener('click', loadSeed);
  $('#btnExport').addEventListener('click', () => {
    downloadText(JSON.stringify(state, null, 2), `essenplaner-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
  });
  $('#btnExportMd').addEventListener('click', () => {
    if (!state.meals.length) return toast('Noch keine Rezepte vorhanden.');
    const md = [...state.meals].sort((a, b) => a.name.localeCompare(b.name, 'de')).map(R.toMarkdown).join('\n---\n\n');
    downloadText(md, `rezeptbuch-${new Date().toISOString().slice(0, 10)}.md`, 'text/markdown');
  });
  $('#btnImport').addEventListener('click', () => $('#fileImport').click());
  $('#fileImport').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = async () => {
      try {
        const data = JSON.parse(r.result);
        if (!Array.isArray(data.meals) || !Array.isArray(data.days)) throw new Error('Format');
        if (!await confirmDialog({ title: 'Datei importieren?', text: 'Der aktuelle Stand wird durch die Datei ersetzt.', ok: 'Importieren' })) return;
        state = normalizeState(data);
        save(); renderAll(); toast('Import erfolgreich');
      } catch (err) { toast('Die Datei ist keine gültige Essenplaner-Sicherung.'); }
    };
    r.readAsText(file);
    e.target.value = '';
  });
  $('#btnClearPlan').addEventListener('click', async () => {
    if (!await confirmDialog({ title: 'Ganzen Plan leeren?', text: 'Alle 3 Wochen inkl. Notizen werden geleert. Rezepte bleiben erhalten.', ok: 'Plan leeren', danger: true })) return;
    undoDays = cloneDays(state.days);
    state.days = emptyDays(); save(); renderAll();
    toast('Plan geleert', { label: 'Rückgängig', fn: undo });
  });
  $('#btnReset').addEventListener('click', async () => {
    if (!await confirmDialog({ title: 'Alles zurücksetzen?', text: 'Alle Rezepte, der Plan und die Einkaufsliste werden gelöscht – auch in der Cloud, falls du angemeldet bist. Tipp: vorher exportieren.', ok: 'Alles löschen', danger: true })) return;
    const persons = state.settings.persons;
    state = defaultState(); state.settings.persons = persons;
    save(); renderAll();
  });

  /* =========================================================
     Sheets, Dialoge, Toast
     ========================================================= */
  const layers = [];
  function openSheet({ title, subtitle, body, foot, size, dirtyGuard }) {
    const opener = document.activeElement;
    const layer = document.createElement('div');
    layer.className = 'layer';
    layer.innerHTML = `<div class="layer__overlay"></div>
      <div class="sheet sheet--${size || 'md'}" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1">
        <div class="sheet__grip" aria-hidden="true"></div>
        <header class="sheet__head"><div class="sheet__titles"><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>
          <button class="icon-btn sheet__close" aria-label="Schließen">${icon('i-close')}</button></header>
        <div class="sheet__body"></div>
        ${foot ? '<footer class="sheet__foot"></footer>' : ''}
      </div>`;
    $('.sheet__body', layer).append(body);
    if (foot) $('.sheet__foot', layer).append(foot);
    $('#layers').append(layer);
    document.body.classList.add('has-layer');
    const initial = dirtyGuard ? snapshotForm(body) : null;
    const api = {
      el: layer,
      close: async force => {
        if (!force && dirtyGuard && (dirtyGuard === 'always' || snapshotForm(body) !== initial)) {
          if (!await confirmDialog({ title: 'Änderungen verwerfen?', text: 'Du hast ungespeicherte Änderungen.', ok: 'Verwerfen', danger: true })) return;
        }
        const idx = layers.indexOf(api);
        if (idx >= 0) layers.splice(idx, 1);
        layer.classList.add('is-leaving');
        setTimeout(() => layer.remove(), 160);
        if (!layers.length) document.body.classList.remove('has-layer');
        // Fokus zurück zum Auslöser (oder zum obersten noch offenen Dialog)
        const back = opener && opener.isConnected && opener !== document.body ? opener : (layers.length ? $('.sheet', layers[layers.length - 1].el) : null);
        if (back) back.focus({ preventScroll: true });
      }
    };
    layers.push(api);
    requestAnimationFrame(() => {
      layer.classList.add('is-open');
      // Fokus in den Dialog holen, sofern der Inhalt ihn nicht schon selbst gesetzt hat
      if (!layer.contains(document.activeElement)) $('.sheet', layer).focus({ preventScroll: true });
    });
    $('.layer__overlay', layer).addEventListener('click', () => api.close());
    $('.sheet__close', layer).addEventListener('click', () => api.close());
    return api;
  }
  function snapshotForm(el) { return $$('input, textarea, select', el).map(x => x.type === 'checkbox' ? x.checked : x.value).join('\u0001'); }
  document.addEventListener('keydown', e => {
    if (!layers.length) return;
    const top = layers[layers.length - 1].el;
    if (e.key === 'Escape') { layers[layers.length - 1].close(); return; }
    if (e.key !== 'Tab') return;
    // Tab-Taste im obersten Dialog halten
    const f = $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', top)
      .filter(el => el.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1];
    if (!top.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && (document.activeElement === first || document.activeElement === $('.sheet', top))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  function confirmDialog({ title, text, ok, cancel, danger }) {
    return new Promise(resolve => {
      const body = document.createElement('p');
      body.className = 'confirm__text';
      body.textContent = text || '';
      const foot = document.createElement('div');
      foot.className = 'sheet__foot-inner sheet__foot-inner--end confirm__foot';
      foot.innerHTML = `<button class="btn btn--ghost" data-r="0">${esc(cancel || 'Abbrechen')}</button><button class="btn ${danger ? 'btn--danger-solid' : 'btn--primary'}" data-r="1">${esc(ok || 'OK')}</button>`;
      let done = false;
      const sh = openSheet({ title, body, foot, size: 'xs' });
      const finish = v => { if (done) return; done = true; resolve(v); };
      foot.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { finish(b.dataset.r === '1'); sh.close(); } });
      const origClose = sh.close;
      sh.close = f => { finish(false); return origClose(f); };
      setTimeout(() => $('[data-r="1"]', foot).focus(), 30);
    });
  }

  let toastTimer = null;
  function toast(msg, action) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="toast__btn">${esc(action.label)}</button>` : ''}`;
    if (action) $('.toast__btn', t).onclick = () => { t.classList.remove('is-on'); action.fn(); };
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), action ? 7000 : 3200);
  }

  /* =========================================================
     Start
     ========================================================= */
  function renderAll() { renderPlan(); renderRecipes(); renderShop(); renderAccount(); }

  setView(location.hash ? location.hash.slice(1) : ui.view, false);
  renderAll();
  takeBookmarkletImport();

  // Über „Teilen“ (Android) oder ?url=… geöffnet → Import starten
  (function handleShared() {
    const q = new URLSearchParams(location.search);
    const shared = q.get('url') || ((q.get('text') || '').match(/https?:\/\/\S+/) || [])[0] || '';
    if (!shared && !q.has('import')) return;
    history.replaceState(null, '', location.pathname + '#rezepte');
    setView('rezepte', false);
    openImport({ url: shared, auto: !!shared });
  })();

  Sync.onStatus((status, msg) => { Sync._msg = msg; renderSyncBadge(status); renderAccount(); });
  Sync.init({
    getLocal: () => state,
    applyRemote: data => {
      state = normalizeState(data);
      persistLocal();
      if (!layers.length) renderAll(); else { renderPlan(); renderRecipes(); renderShop(); }
      showMigrationNote();
    },
    askConflict: ({ localTime, remoteTime }) => new Promise(resolve => {
      const f = t => new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
      confirmDialog({
        title: 'Zwei unterschiedliche Stände',
        text: `Auf diesem Gerät (zuletzt geändert ${f(localTime)}) und in der Cloud (${f(remoteTime)}) gibt es verschiedene Pläne. Welcher soll gelten? Der andere wird überschrieben.`,
        ok: 'Cloud-Stand übernehmen', cancel: 'Diesen Gerätestand behalten'
      }).then(useRemote => resolve(useRemote ? 'remote' : 'local'));
    })
  });

  // v1-Daten nach erfolgreicher Übernahme sichern
  if (!localStorage.getItem(STORAGE_KEY)) persistLocal();

  // Umstellung auf die neuen Kategorien (v3): einmal Bescheid geben
  function showMigrationNote() {
    if (!migrationNote) return;
    const n = migrationNote;
    migrationNote = 0;
    persistLocal();
    toast(`Neue Kategorien: ${n} Rezept${n === 1 ? ' war' : 'e waren'} „Haupt & Neben“ und ${n === 1 ? 'ist' : 'sind'} jetzt Hauptgericht${n === 1 ? '' : 'e'}. Bitte kurz prüfen.`, {
      label: 'Ansehen', fn: () => { ui.recipeFilter = 'haupt'; saveUi(); setView('rezepte'); renderRecipes(); }
    });
  }
  showMigrationNote();
})();
