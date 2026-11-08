/* ==========================================================
   Supabase-Zugangsdaten
   ----------------------------------------------------------
   1. Supabase-Projekt öffnen › Project Settings › API Keys
   2. „Project URL“ und den „Publishable key“ (sb_publishable_…)
      hier eintragen – bei älteren Projekten geht auch der „anon“-Key
   3. supabase/schema.sql einmal im SQL-Editor ausführen

   Dieser Schlüssel darf öffentlich im Frontend stehen – die Daten
   sind über Row Level Security pro Nutzer geschützt.
   Bleiben beide Felder leer, läuft die App rein lokal.
   ========================================================== */
window.EP_CONFIG = {
  SUPABASE_URL: 'https://adqllkueyfilsaqbqtxe.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_5Bo5M5uRwpo9BIrGC4NNhw_m2Vfn2Dy'
};
