/* ==========================================================
   Supabase-Zugangsdaten
   ----------------------------------------------------------
   1. Supabase-Projekt öffnen › Project Settings › API
   2. „Project URL“ und den „anon public“-Key hier eintragen
   3. supabase/schema.sql einmal im SQL-Editor ausführen

   Der anon-Key darf öffentlich im Frontend stehen – die Daten
   sind über Row Level Security pro Nutzer geschützt.
   Bleiben beide Felder leer, läuft die App rein lokal.
   ========================================================== */
window.EP_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: ''
};
