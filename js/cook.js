/* ==========================================================
   Essenplaner – Kochmodus
   1. Zutaten bereitstellen (Checkliste) → sobald alles abgehakt ist, geht es los
   2. Schritt für Schritt, Mengen stehen direkt an der Zutat
   3. Zeitangaben / Thermomix-Einstellungen antippen = Timer
   ========================================================== */
(function (root) {
  'use strict';

  const R = root.EPRecipe;
  const $ = (sel, el) => (el || document).querySelector(sel);

  function open(meal, startPortions, deps) {
    const { fmtIng, esc, icon, toast } = deps;
    let portions = startPortions || meal.servings;
    let idx = 0;                     // 0 = Zutaten, 1..n = Schritte
    const checked = new Set();
    const groups = R.stepGroups(meal.steps);
    const steps = [];                // flach: { text, n, section }
    groups.forEach(g => g.steps.forEach(s => steps.push({ text: s.text, n: s.n, section: g.title })));
    const ings = meal.ingredients;
    const realIdx = ings.map((x, i) => x.head ? -1 : i).filter(i => i >= 0);
    const factor = () => portions / meal.servings;
    const fmt = ing => fmtIng(ing, factor());

    const el = document.createElement('div');
    el.className = 'cook';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Kochmodus: ' + meal.name);
    el.innerHTML = `
      <header class="cook__head">
        <button class="icon-btn cook__close" data-act="close" aria-label="Kochmodus beenden">${icon('i-close')}</button>
        <div class="cook__titles"><span class="cook__name">${esc(meal.name)}</span><span class="cook__sub"></span></div>
        <div class="stepper stepper--sm cook__portions"><button type="button" data-p="-1" aria-label="Weniger Portionen">−</button><span><strong class="pv"></strong> Port.</span><button type="button" data-p="1" aria-label="Mehr Portionen">+</button></div>
      </header>
      <div class="cook__progress" aria-hidden="true"><span></span></div>
      <div class="cook__timers" aria-live="polite"></div>
      <main class="cook__body"></main>
      <footer class="cook__foot">
        <button class="btn btn--ghost cook__prev" data-act="prev"></button>
        <button class="btn btn--primary cook__next" data-act="next"></button>
      </footer>`;
    document.body.append(el);
    document.body.classList.add('has-cook');
    requestAnimationFrame(() => el.classList.add('is-open'));

    const body = $('.cook__body', el);
    const total = steps.length;

    /* ---------- Zeichnen ---------- */
    function draw(dir) {
      $('.pv', el).textContent = portions;
      $('.cook__progress span', el).style.width = (total ? idx / total * 100 : 0) + '%';
      $('.cook__sub', el).textContent = idx === 0 ? 'Zutaten bereitstellen' : `Schritt ${idx} von ${total}`;
      const prev = $('.cook__prev', el), next = $('.cook__next', el);
      if (idx === 0) {
        const all = realIdx.length > 0 && realIdx.every(i => checked.has(i));
        body.innerHTML = ingScreen();
        prev.innerHTML = realIdx.length ? (all ? 'Alle abwählen' : 'Alle abhaken') : '';
        prev.hidden = !realIdx.length;
        next.innerHTML = total ? `Zur Zubereitung ${icon('i-arrow')}` : 'Fertig';
        next.classList.toggle('btn--primary', all || !realIdx.length);
        next.classList.toggle('btn--ghost', !(all || !realIdx.length));
      } else {
        body.innerHTML = '';
        body.append(stepScreen(steps[idx - 1]));
        prev.hidden = false;
        prev.innerHTML = `${icon('i-arrow', 'ico ico--flip')}Zurück`;
        next.innerHTML = idx === total ? `${icon('i-check')}Fertig` : `Weiter ${icon('i-arrow')}`;
        next.classList.add('btn--primary'); next.classList.remove('btn--ghost');
      }
      if (dir) { body.classList.remove('slide-l', 'slide-r'); void body.offsetWidth; body.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); }
      body.scrollTop = 0;
    }

    function ingScreen() {
      if (!ings.length) return `<div class="cook__empty"><h2>Keine Zutaten hinterlegt</h2><p>Direkt weiter zur Zubereitung.</p></div>`;
      const done = realIdx.filter(i => checked.has(i)).length;
      return `<div class="cook__intro"><h2>Zutaten bereitstellen</h2><p>Abhaken, was bereitsteht – danach geht's automatisch los. <span class="cook__count">${done} von ${realIdx.length}</span></p></div>
        <ul class="cook-ings">${ings.map((ing, i) => {
          if (ing.head) return `<li class="cook-ings__head">${esc(ing.name)}</li>`;
          const x = fmt(ing);
          return `<li><label class="cook-check${checked.has(i) ? ' is-done' : ''}"><input type="checkbox" data-i="${i}" ${checked.has(i) ? 'checked' : ''}><span class="cook-check__box">${icon('i-check')}</span><span class="cook-check__amt">${esc(x.amt)}</span><span class="cook-check__name">${esc(x.name)}</span></label></li>`;
        }).join('')}</ul>`;
    }

    function stepScreen(st) {
      const wrap = document.createElement('div');
      wrap.className = 'cook-step';
      wrap.innerHTML = `${st.section ? `<p class="cook-step__section">${esc(st.section)}</p>` : ''}
        <div class="cook-step__num">${st.n}</div>
        <div class="cook-step__text">${R.inline(st.text)}</div>
        <div class="cook-step__uses"></div>`;
      const used = R.annotateStep($('.cook-step__text', wrap), ings, fmt);
      if (used.length) {
        $('.cook-step__uses', wrap).innerHTML = `<span class="cook-step__uses-label">In diesem Schritt</span>` +
          used.map(i => { const x = fmt(ings[i]); return `<span class="use-chip">${x.amt ? `<strong>${esc(x.amt)}</strong> ` : ''}${esc(x.name)}</span>`; }).join('');
      }
      return wrap;
    }

    function go(to) {
      const max = total;
      if (to > max) return finish();
      to = Math.max(0, to);
      if (to === idx) return;
      const dir = to > idx ? 1 : -1;
      idx = to; draw(dir);
    }
    function finish() {
      close();
      toast('Guten Appetit!');
    }

    /* ---------- Timer ---------- */
    const timers = [];
    let tick = null, audio = null;
    function fmtTime(s) {
      s = Math.max(0, Math.ceil(s));
      const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
      return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
    }
    function addTimer(secs, label) {
      try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { /* ohne Ton */ }
      timers.push({ id: Math.random().toString(36).slice(2), label, end: Date.now() + secs * 1000, secs, done: false });
      if (!tick) tick = setInterval(drawTimers, 500);
      drawTimers();
      toast(`Timer gestartet: ${fmtTime(secs)}`);
    }
    function beep() {
      if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
      if (!audio) return;
      try {
        [0, 0.35, 0.7].forEach(t => {
          const o = audio.createOscillator(), g = audio.createGain();
          o.frequency.value = 880; o.type = 'sine';
          g.gain.setValueAtTime(0.0001, audio.currentTime + t);
          g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.28);
          o.connect(g).connect(audio.destination);
          o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.3);
        });
      } catch (e) { /* egal */ }
    }
    function drawTimers() {
      const box = $('.cook__timers', el);
      const now = Date.now();
      timers.forEach(t => { if (!t.done && t.end <= now) { t.done = true; beep(); toast(`Timer fertig: ${t.label}`); } });
      box.innerHTML = timers.map(t => `<div class="timer${t.done ? ' is-done' : ''}" data-tid="${t.id}">
        ${icon('i-clock')}<strong>${t.done ? 'Fertig!' : fmtTime((t.end - now) / 1000)}</strong><span>${esc(t.label)}</span>
        <button class="timer__x" data-tx="${t.id}" aria-label="Timer entfernen">${icon('i-close')}</button></div>`).join('');
      box.hidden = !timers.length;
      if (!timers.length && tick) { clearInterval(tick); tick = null; }
    }

    /* ---------- Bildschirm anlassen ---------- */
    let lock = null;
    async function keepAwake() {
      try { if ('wakeLock' in navigator && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { /* nicht unterstützt */ }
    }
    const onVis = () => { if (document.visibilityState === 'visible' && !lock) keepAwake(); };
    document.addEventListener('visibilitychange', onVis);
    keepAwake();

    /* ---------- Bedienung ---------- */
    el.addEventListener('click', e => {
      const p = e.target.closest('[data-p]');
      if (p) { portions = Math.max(1, Math.min(20, portions + +p.dataset.p)); draw(); return; }
      const tx = e.target.closest('[data-tx]');
      if (tx) { timers.splice(timers.findIndex(t => t.id === tx.dataset.tx), 1); drawTimers(); return; }
      const tm = e.target.closest('[data-timer]');
      if (tm) { addTimer(+tm.dataset.timer, idx ? `Schritt ${steps[idx - 1].n}` : meal.name); return; }
      const ref = e.target.closest('.ing-ref');
      if (ref) { toast(ref.dataset.tip); return; }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'close') return close();
      if (a.dataset.act === 'next') return go(idx + 1);
      if (a.dataset.act === 'prev') {
        if (idx > 0) return go(idx - 1);
        const all = realIdx.every(i => checked.has(i));
        realIdx.forEach(i => all ? checked.delete(i) : checked.add(i));
        draw();
        if (!all && total) setTimeout(() => { if (idx === 0) go(1); }, 500);
      }
    });
    el.addEventListener('change', e => {
      const cb = e.target.closest('[data-i]');
      if (!cb) return;
      const i = +cb.dataset.i;
      if (cb.checked) checked.add(i); else checked.delete(i);
      const scroll = body.scrollTop;
      draw(); body.scrollTop = scroll;
      if (cb.checked && realIdx.every(j => checked.has(j)) && total) {
        setTimeout(() => { if (idx === 0 && realIdx.every(j => checked.has(j))) go(1); }, 550);
      }
    });
    el.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('ing-ref')) { e.preventDefault(); toast(e.target.dataset.tip); }
    });
    const onKey = e => {
      if (e.target.matches && e.target.matches('input[type="checkbox"]') && e.key === ' ') return;
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(idx + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(idx - 1); }
    };
    document.addEventListener('keydown', onKey, true);

    // Wischen
    let sx = null, sy = null;
    body.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
    body.addEventListener('touchend', e => {
      if (sx === null) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 50) go(idx + (dx < 0 ? 1 : -1));
    }, { passive: true });

    function close() {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('visibilitychange', onVis);
      if (tick) clearInterval(tick);
      try { if (lock) lock.release(); } catch (e) { /* egal */ }
      lock = null;
      el.classList.remove('is-open');
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 180);
      document.body.classList.remove('has-cook');
    }

    draw();
    setTimeout(() => $('.cook__next', el).focus({ preventScroll: true }), 60);
    return { close };
  }

  root.EPCook = { open };
})(window);
