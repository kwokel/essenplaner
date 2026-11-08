/* ==========================================================
   Supabase-Synchronisierung (optional)
   Lokal (localStorage) ist immer die erste Ablage; ist ein
   Nutzer angemeldet, wird der Stand zusätzlich in Supabase
   gespiegelt und live zwischen Geräten abgeglichen.
   ========================================================== */
(function (root) {
  'use strict';

  const META_KEY = 'essenplaner_sync_meta';
  let client = null, user = null, channel = null, pushTimer = null;
  let h = {};           // Handler aus der App: getLocal, applyRemote, askConflict
  let status = 'off';   // off | signedout | syncing | synced | offline | error
  let message = '';
  const listeners = [];

  function setStatus(s, msg) {
    status = s; message = msg || '';
    listeners.forEach(fn => { try { fn(status, message, user); } catch (e) { /* noop */ } });
  }
  function meta() { try { return JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch (e) { return {}; } }
  function setMeta(m) { localStorage.setItem(META_KEY, JSON.stringify(m)); }

  function isConfigured() {
    const c = root.EP_CONFIG || {};
    return !!(c.SUPABASE_URL && c.SUPABASE_ANON_KEY);
  }

  // „https://xyz.supabase.co/rest/v1/“ -> „https://xyz.supabase.co“
  function cleanUrl(u) {
    return String(u || '').trim().replace(/\/(rest|auth)\/v1\/?.*$/i, '').replace(/\/+$/, '');
  }

  // Liefert einen verständlichen Fehlertext, wenn die Zugangsdaten nicht passen können
  function configError() {
    if (!isConfigured()) return '';
    const c = root.EP_CONFIG;
    const url = cleanUrl(c.SUPABASE_URL), key = String(c.SUPABASE_ANON_KEY).trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return 'Die SUPABASE_URL sieht nicht richtig aus. Sie muss die Form https://<projekt>.supabase.co haben.';
    if (/^sb_secret_/i.test(key)) return 'In config.js steht der geheime „Secret key“. Der darf nie ins Frontend! Bitte in Supabase sofort neu erzeugen (rotieren) und stattdessen den „Publishable key“ eintragen.';
    if (!/^sb_publishable_/i.test(key) && !/^eyJ/.test(key)) return 'Der eingetragene Schlüssel ist kein Supabase-API-Key. Benötigt wird der „Publishable key“ (beginnt mit sb_publishable_) bzw. bei älteren Projekten der „anon“-Key (beginnt mit eyJ).';
    return '';
  }

  async function init(handlers) {
    h = handlers || {};
    if (!isConfigured()) { setStatus('off'); return; }
    if (configError()) { setStatus('error', configError()); return; }
    if (!root.supabase || !root.supabase.createClient) {
      setStatus('error', 'Supabase-Bibliothek konnte nicht geladen werden (offline?).');
      return;
    }
    const c = root.EP_CONFIG;
    client = root.supabase.createClient(cleanUrl(c.SUPABASE_URL), String(c.SUPABASE_ANON_KEY).trim(), {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const { data } = await client.auth.getSession();
    user = data && data.session ? data.session.user : null;

    client.auth.onAuthStateChange((_evt, session) => {
      const prev = user;
      user = session ? session.user : null;
      if (user && (!prev || prev.id !== user.id)) afterLogin();
      if (!user && prev) { unsubscribe(); setStatus('signedout'); }
    });

    if (user) await afterLogin(); else setStatus('signedout');

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && user) reconcile();
    });
    root.addEventListener('online', () => { if (user) reconcile(); });
    root.addEventListener('offline', () => { if (user) setStatus('offline'); });
  }

  async function afterLogin() {
    const m = meta();
    if (m.userId && m.userId !== user.id) setMeta({ userId: user.id, lastSynced: 0 });
    else if (!m.userId) setMeta({ userId: user.id, lastSynced: 0 });
    await reconcile();
    subscribe();
  }

  async function fetchRemote() {
    const { data, error } = await client
      .from('planner_state').select('data, updated_at')
      .eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return data;
  }

  function isEmpty(s) {
    return !s || ((!s.meals || !s.meals.length) && (!s.days || !s.days.some(d => d.haupt || d.neben || d.note)));
  }

  let reconciling = false;
  async function reconcile() {
    if (!client || !user || reconciling) return;
    if (!navigator.onLine) { setStatus('offline'); return; }
    reconciling = true;
    setStatus('syncing');
    try {
      const remote = await fetchRemote();
      const local = h.getLocal();
      const lastSynced = meta().lastSynced || 0;
      if (!remote) { await pushNow(local); return; }
      const rT = Date.parse(remote.updated_at) || 0;
      const lT = local.updatedAt || 0;
      if (rT === lT) { setMeta({ userId: user.id, lastSynced: rT }); setStatus('synced'); return; }

      const localChanged = lT > lastSynced;
      const remoteChanged = rT > lastSynced;
      let take = rT > lT ? 'remote' : 'local';
      if (isEmpty(local)) take = 'remote';
      else if (isEmpty(remote.data)) take = 'local';
      else if (localChanged && remoteChanged) {
        take = h.askConflict ? await h.askConflict({ localTime: lT, remoteTime: rT }) : take;
      }
      if (take === 'remote') {
        setMeta({ userId: user.id, lastSynced: rT });
        h.applyRemote(remote.data);
        setStatus('synced');
      } else {
        await pushNow(local);
      }
    } catch (e) {
      console.error(e);
      setStatus('error', e.message || String(e));
    } finally {
      reconciling = false;
    }
  }

  async function pushNow(state) {
    if (!client || !user) return;
    if (!navigator.onLine) { setStatus('offline'); return; }
    setStatus('syncing');
    const ts = state.updatedAt || Date.now();
    const { error } = await client.from('planner_state').upsert({
      user_id: user.id, data: state, updated_at: new Date(ts).toISOString()
    });
    if (error) { setStatus('error', error.message); return; }
    setMeta({ userId: user.id, lastSynced: ts });
    setStatus('synced');
  }

  function schedulePush() {
    if (!client || !user) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => pushNow(h.getLocal()), 1200);
  }

  function subscribe() {
    unsubscribe();
    channel = client.channel('planner-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planner_state', filter: 'user_id=eq.' + user.id }, payload => {
        const row = payload.new;
        if (!row || !row.data) return;
        const rT = Date.parse(row.updated_at) || 0;
        if (rT > (h.getLocal().updatedAt || 0)) {
          setMeta({ userId: user.id, lastSynced: rT });
          h.applyRemote(row.data);
          setStatus('synced');
        }
      })
      .subscribe();
  }
  function unsubscribe() {
    if (channel && client) { client.removeChannel(channel); channel = null; }
  }

  async function signIn(email, password) {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }
  async function signUp(email, password) {
    const redirect = /^https?:/.test(location.protocol) ? location.origin + location.pathname : undefined;
    const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: redirect } });
    if (error) throw error;
    return { needsConfirmation: !data.session };
  }
  async function signOut() {
    unsubscribe();
    await client.auth.signOut();
    setMeta({});
    setStatus('signedout');
  }

  root.EPSync = {
    init, isConfigured, configError, schedulePush, reconcile, signIn, signUp, signOut,
    onStatus: fn => { listeners.push(fn); fn(status, message, user); },
    get user() { return user; },
    get status() { return status; }
  };
})(window);
