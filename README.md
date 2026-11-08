# Essenplaner

3-Wochen-Essensplan, Rezeptbuch und Einkaufsliste als reine Frontend-App (HTML/CSS/JS, kein Build-Schritt). Läuft lokal, auf Netlify und als „App“ auf dem Handy-Homescreen. Optional mit Supabase-Sync zwischen Geräten.

## Funktionen

- **Plan**: 3 Wochen × 7 Tage, je Haupt- und Nebenmahlzeit, Notiz pro Tag. Eine Woche wird auf einmal gezeigt (Umschalter W1–W3).
  - Desktop: Rezepte per Drag & Drop aus der Seitenleiste ziehen; zwischen Tagen verschieben (belegte Plätze werden getauscht); zurück in die Leiste ziehen = entfernen.
  - Überall: Auf „Hinzufügen“ tippen → Auswahl, **sortiert nach Abwechslung** inkl. Hinweisen wie „Reis wie am Vortag“.
  - Gelb = gleiche Kohlenhydrat- oder Proteinquelle (Hauptmahlzeit) an 2 Tagen in Folge, Rot = 3+ Tage.
- **Plan füllen** (✦): Füllt eine Woche oder alle 3 Wochen, wahlweise nur Lücken oder komplett neu. Ein Optimierer probiert viele Varianten durch und nimmt die mit den wenigsten Wiederholungen (Quellen an Folgetagen, gleiche Gerichte kurz hintereinander, Haupt = Neben am selben Tag). Mit „Rückgängig“.
- **Rezeptbuch**: Zutaten (eine pro Zeile, z. B. `200 g Reis`), Arbeitsschritte, Portionen, Zeit, Notizen. In der Rezeptansicht lassen sich die Portionen umrechnen.
- **Quellen automatisch**: Kohlenhydrat- und Proteinquelle werden aus den Zutaten erkannt (die Zutat mit den meisten Gramm Kohlenhydraten bzw. Protein). Leere Felder füllt die App selbst. Bei eigener, abweichender Eingabe erscheint nur ein Vorschlag. Varianten wie „Basmatireis“ und „Reis“ oder „Hähnchenbrust“ und „Hähnchen“ zählen bei der Gelb/Rot-Markierung und beim Füllen als dieselbe Quelle.
- **Nährwerte (Schätzung)**: kcal, Protein, Kohlenhydrate, Fett, Ballaststoffe pro Portion aus einer eingebauten Tabelle mit rund 150 Lebensmittelgruppen (über 500 Bezeichnungen) (`js/nutrition.js`). Die App zeigt an, wie viele Zutaten erkannt wurden. Mengen am besten roh/ungekocht angeben. Einheiten: g, kg, ml, l, EL, TL, Stück, Zehe, Dose, Packung, Becher, Scheibe, Bund, Handvoll, Prise … Bei Dosen/Packungen kann man das Gewicht in Klammern angeben: `1 Dose Kichererbsen (240 g)`.
- **Einkaufsliste** pro Woche, nach Abteilungen sortiert, auf die Personenzahl umgerechnet, abhakbar, mit Kopieren/Teilen.
- **Mobil**: Tab-Leiste unten (Plan · Rezepte · Einkauf · Mehr), Dialoge als Bottom-Sheets. Über „Zum Home-Bildschirm“ wie eine App installierbar.
- Export/Import als JSON. Daten aus der alten Version (v1) werden beim ersten Öffnen automatisch übernommen.

## Lokal nutzen

`index.html` doppelklicken – fertig. Für den Supabase-Login lieber einen kleinen Server nutzen:

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## Supabase einrichten (Sync Handy ↔ Laptop)

1. Auf [supabase.com](https://supabase.com) ein Projekt anlegen (oder ein bestehendes nehmen).
2. **SQL Editor → New query** → Inhalt von `supabase/schema.sql` einfügen → **Run**. Das legt die Tabelle `planner_state` mit Row Level Security an (jeder sieht nur seine eigenen Daten) und aktiviert den Live-Abgleich.
3. **Project Settings → API Keys**: Den „Publishable key“ (`sb_publishable_…`) und die Project URL (Project Settings → Data API bzw. „Connect“) in `js/config.js` eintragen. Bei älteren Projekten funktioniert auch der „anon“-Key. Dieser Schlüssel ist fürs Frontend gedacht und darf öffentlich sein – den „Secret key“ bzw. „service_role“ dagegen niemals eintragen.
4. **Authentication → URL Configuration**: Als „Site URL“ die Netlify-Adresse eintragen (z. B. `https://dein-planer.netlify.app`), damit der Bestätigungslink aus der Registrierungs-Mail dorthin führt.
5. In der App unter **Mehr → Konto** ein Konto erstellen, Mail bestätigen, anmelden. Auf dem zweiten Gerät mit denselben Daten anmelden.

So funktioniert der Sync: Alles wird immer zuerst lokal gespeichert (funktioniert also auch offline) und ca. 1 Sekunde nach jeder Änderung in Supabase gespiegelt. Andere angemeldete Geräte bekommen die Änderung live. Wurden auf beiden Seiten unabhängig voneinander Änderungen gemacht (z. B. beim ersten Login), fragt die App, welcher Stand gelten soll.

Tipp: Wer die Registrierung für Fremde sperren will, kann unter **Authentication → Providers → Email** nach dem Anlegen des eigenen Kontos „Allow new users to sign up“ ausschalten.

## Auf Netlify deployen

**Drag & Drop:** Auf [app.netlify.com](https://app.netlify.com) einloggen → „Add new site → Deploy manually“ → den ganzen Projektordner hineinziehen.

**Über Git:** Ordner in ein GitHub-Repo pushen → in Netlify „Import an existing project“ → Build-Befehl leer lassen, Publish-Verzeichnis `.` (steht schon in `netlify.toml`).

## Dateien

```
index.html               Gerüst, Icons, Navigation
styles.css               Design (Desktop + mobile Breakpoint ≤ 820 px)
manifest.webmanifest     Homescreen-App
assets/                  Logo, App-Icons
js/config.js             Supabase-Zugangsdaten
js/app.js                Oberfläche
js/planner.js            Markierung, Abwechslungs-Score, Auto-Füllen
js/nutrition.js          Nährwerttabelle, Zutaten-Parser
js/seed.js               17 Beispielrezepte
js/sync.js               Supabase-Sync
supabase/schema.sql      Tabelle + Rechte
```

## Datenmodell

```json
{
  "version": 2,
  "updatedAt": 1730930000000,
  "meals": [{
    "id": "abc123", "name": "Hähnchen-Bowl", "carb": "Reis", "protein": "Hähnchen",
    "type": "beide", "servings": 2, "time": 30,
    "ingredients": [{ "amount": 150, "unit": "g", "name": "Basmatireis" }],
    "steps": ["Reis kochen.", "…"], "notes": ""
  }],
  "days": [{ "haupt": "abc123", "neben": null, "note": "" }],
  "shopping": { "w0": { "basmatirei|g": true } },
  "settings": { "persons": 2 }
}
```

`days` hat immer 21 Einträge – der Plan ist eine wiederverwendbare 3-Wochen-Rotation, nicht an Kalenderdaten gebunden.
