# Essenplaner

3-Wochen-Essensplan, Rezeptbuch und Einkaufsliste als reine Frontend-App (HTML/CSS/JS, kein Build-Schritt). Läuft lokal, auf GitHub Pages und als „App“ auf dem Handy-Homescreen. Optional mit Supabase-Sync zwischen Geräten.

## Funktionen

- **Plan**: 3 Wochen × 7 Tage, je eine Hauptmahlzeit (vollständig) und eine leichte Kost, Notiz pro Tag. Eine Woche wird auf einmal gezeigt (Umschalter W1–W3).
  - Desktop: Rezepte per Drag & Drop aus der Seitenleiste ziehen; zwischen Tagen verschieben (belegte Plätze werden getauscht); zurück in die Leiste ziehen = entfernen.
  - Überall: Auf „Hinzufügen“ tippen → Auswahl, **sortiert nach Abwechslung** inkl. Hinweisen wie „Reis wie am Vortag“.
  - Gelb = gleiche Kohlenhydrat- oder Proteinquelle (Hauptmahlzeit) an 2 Tagen in Folge, Rot = 3+ Tage.
- **Rezept-Kategorien**: *Hauptgericht* (vollständige Mahlzeit), *Braucht Beilage* (z. B. Hähnchenschnitzel), *Beilage* und *Leichte Kost*. Auf dem Platz „Haupt“ steht ein Hauptgericht oder ein Gericht + Beilage, auf „Leicht“ immer leichte Kost. Bei Gerichten mit Beilage kommt die Kohlenhydratquelle aus der Beilage.
- **Fixieren** (Schloss): Gerichte, die du selbst einträgst, werden automatisch fixiert; das Schloss löst bzw. setzt die Fixierung. Bei „Plan füllen“ bleiben fixierte Gerichte stehen, der Rest wird passend dazu neu geplant. So lässt sich eine Woche Schritt für Schritt aufbauen.
- **Plan füllen** (✦): Plant eine Woche oder alle 3 Wochen um die fixierten Gerichte herum neu und kombiniert Gerichte, die eine Beilage brauchen, mit einer passenden Beilage. Ein Optimierer probiert viele Varianten durch und nimmt die mit den wenigsten Wiederholungen (Protein- vor Kohlenhydratquelle an Folgetagen, gleiche Gerichte und Beilagen kurz hintereinander). Mit „Rückgängig“.
- **Rezeptbuch**: Zutaten (eine pro Zeile, z. B. `200 g Reis`), Arbeitsschritte, Portionen, Zeit, Notizen. In der Rezeptansicht lassen sich die Portionen umrechnen.
  - **Markdown**: Schritte und Notizen können `**fett**`, `*kursiv*`, Links und Listen enthalten. `## Für die Soße` gliedert Zutaten bzw. Schritte in Abschnitte. Jedes Rezept lässt sich „Als Markdown kopieren“, das ganze Rezeptbuch unter Mehr → Daten als `.md` exportieren.
  - In der Rezeptansicht steht die (umgerechnete) Menge direkt an jeder Zutat, die in einem Schritt vorkommt.
- **Rezept importieren** (Rezeptbuch → Importieren):
  - *Link*: Die App liest die schema.org-Rezeptdaten der Seite (Chefkoch, Cookidoo, Lecker, Kitchen Stories u. v. m.). Weil Browser fremde Seiten nicht direkt laden dürfen, läuft das über das Lesezeichen „→ Essenplaner“ (Einrichtung im Import-Dialog): Es liest das Rezept direkt auf der Rezeptseite und öffnet damit die App. Die Daten stehen hinter dem `#` im Link und gehen an keinen Server.
  - *Suche*: Suchbegriff eingeben → Chefkoch, Cookidoo oder Google öffnen sich in einem neuen Tab; Link kopieren und oben einfügen. Treffer aus dem eigenen Rezeptbuch werden direkt angezeigt.
  - *Text / Datei*: Markdown, einfacher Text, HTML-Quelltext oder JSON-LD einfügen bzw. `.md`/`.txt`/`.json`/`.html` wählen. Mehrere Rezepte in einer `.md`-Datei mit `---` trennen.
  - Ein importiertes Rezept öffnet sich zuerst im Editor zum Prüfen. Auf Android kann man Links über „Teilen → Essenplaner“ schicken (installierte App).
- **Kochmodus** („Kochen“ in der Rezeptansicht): Zuerst die Zutatenliste zum Abhaken; sind alle abgehakt, geht es automatisch zur Zubereitung. Dann Schritt für Schritt (Wischen, Pfeiltasten oder Buttons), Zutaten im Text bekommen die Menge passend zur Portionszahl daneben (antippen = ganze Zutat). Zeitangaben und Thermomix-Einstellungen wie `5 Sek./Stufe 5` sind antippbar und starten einen Timer. Der Bildschirm bleibt an, solange der Kochmodus offen ist.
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
3. **Project Settings → API**: „Project URL“ und den „anon public“-Key in `js/config.js` eintragen. Der anon-Key ist für das Frontend gedacht und darf öffentlich sein.
4. **Authentication → URL Configuration**: Als „Site URL“ die Adresse der App eintragen (z. B. `https://kwokel.github.io/essenplaner/`), damit der Bestätigungslink aus der Registrierungs-Mail dorthin führt.
5. In der App unter **Mehr → Konto** ein Konto erstellen, Mail bestätigen, anmelden. Auf dem zweiten Gerät mit denselben Daten anmelden.

So funktioniert der Sync: Alles wird immer zuerst lokal gespeichert (funktioniert also auch offline) und ca. 1 Sekunde nach jeder Änderung in Supabase gespiegelt. Andere angemeldete Geräte bekommen die Änderung live. Wurden auf beiden Seiten unabhängig voneinander Änderungen gemacht (z. B. beim ersten Login), fragt die App, welcher Stand gelten soll.

Tipp: Wer die Registrierung für Fremde sperren will, kann unter **Authentication → Providers → Email** nach dem Anlegen des eigenen Kontos „Allow new users to sign up“ ausschalten.

## Auf GitHub Pages veröffentlichen

Im Repo unter **Settings → Pages** als Quelle „Deploy from a branch“, Branch `main`, Ordner `/ (root)` wählen. Nach jedem Push ist die neue Version nach etwa einer Minute unter `https://kwokel.github.io/essenplaner/` online. Kein Build-Schritt nötig; die leere Datei `.nojekyll` sorgt dafür, dass GitHub die Dateien unverändert ausliefert.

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
js/recipe-tools.js       Markdown, Import-Parser (Markdown/Text/JSON-LD), Zutaten in Schritten erkennen
js/cook.js               Kochmodus inkl. Timer
js/seed.js               17 Beispielrezepte
js/sync.js               Supabase-Sync
supabase/schema.sql      Tabelle + Rechte
```

## Datenmodell

```json
{
  "version": 3,
  "updatedAt": 1730930000000,
  "meals": [{
    "id": "abc123", "name": "Hähnchen-Bowl", "carb": "Reis", "protein": "Hähnchen",
    "type": "haupt", "servings": 2, "time": 30,
    "ingredients": [{ "amount": 150, "unit": "g", "name": "Basmatireis" }, { "amount": null, "unit": "", "name": "Für die Soße", "head": true }],
    "steps": ["Reis kochen.", "## Soße", "…"], "notes": ""
  }],
  "days": [{ "haupt": "abc123", "beilage": null, "neben": null, "note": "", "fix": { "haupt": true, "beilage": false, "neben": false } }],
  "shopping": { "w0": { "basmatirei|g": true } },
  "settings": { "persons": 2 }
}
```

`type`: `haupt` (Hauptgericht), `komponente` (braucht Beilage), `beilage`, `leicht` (leichte Kost). Ältere Stände (`beide`/`neben`) werden beim Laden automatisch umgestellt: `beide` → `haupt`, `neben` → `leicht`.

`days` hat immer 21 Einträge – der Plan ist eine wiederverwendbare 3-Wochen-Rotation, nicht an Kalenderdaten gebunden.
