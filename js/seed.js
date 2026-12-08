/* Beispielrezepte – werden nur auf Wunsch geladen (Einstellungen › Daten) */
(function (root) {
  'use strict';
  const SEED = [
    {
      name: 'Hähnchen-Reis-Bowl mit Brokkoli', carb: 'Reis', protein: 'Hähnchen', type: 'haupt', servings: 2, time: 30,
      ingredients: ['150 g Basmatireis', '300 g Hähnchenbrust', '1 Brokkoli', '1 Paprika', '2 EL Sojasauce', '1 EL Sesamöl', '1 TL Honig', '1 Knoblauchzehe', '1 EL Sesam'],
      steps: ['Reis nach Packungsanleitung kochen.', 'Brokkoli in Röschen teilen und 4 Minuten dämpfen.', 'Hähnchen in Streifen schneiden und im Sesamöl rundum goldbraun braten.', 'Paprika und Knoblauch kurz mitbraten, mit Sojasauce und Honig ablöschen.', 'Alles auf Reis anrichten und mit Sesam bestreuen.']
    },
    {
      name: 'Spaghetti Bolognese', carb: 'Nudeln', protein: 'Rinderhack', type: 'haupt', servings: 3, time: 45,
      ingredients: ['250 g Spaghetti', '300 g Rinderhack', '1 Zwiebel', '2 Karotten', '1 Knoblauchzehe', '1 Dose gehackte Tomaten', '2 EL Tomatenmark', '1 EL Olivenöl', '30 g Parmesan', 'Salz, Pfeffer, Oregano'],
      steps: ['Zwiebel, Karotten und Knoblauch fein würfeln.', 'Hack im Öl krümelig anbraten, Gemüse dazugeben und 5 Minuten mitbraten.', 'Tomatenmark kurz anrösten, Tomaten zugeben und 25 Minuten köcheln lassen.', 'Spaghetti al dente kochen.', 'Mit Salz, Pfeffer und Oregano abschmecken, mit Parmesan servieren.']
    },
    {
      name: 'Rotes Linsen-Dal', carb: 'Reis', protein: 'Linsen', type: 'haupt', servings: 3, time: 35,
      ingredients: ['200 g rote Linsen', '150 g Basmatireis', '1 Dose Kokosmilch', '1 Dose gehackte Tomaten', '1 Zwiebel', '2 Knoblauchzehen', '1 Stück Ingwer (20 g)', '2 TL Currypulver', '1 TL Kurkuma', '1 EL Rapsöl', '100 g Babyspinat'],
      steps: ['Zwiebel, Knoblauch und Ingwer fein hacken und im Öl glasig dünsten.', 'Gewürze 1 Minute mitrösten.', 'Linsen, Tomaten, Kokosmilch und 300 ml Wasser zugeben und 20 Minuten köcheln.', 'Reis parallel kochen.', 'Spinat unterheben, bis er zusammenfällt. Mit Reis servieren.']
    },
    {
      name: 'Ofenlachs mit Kartoffeln & grünen Bohnen', carb: 'Kartoffeln', protein: 'Lachs', type: 'haupt', servings: 2, time: 40,
      ingredients: ['600 g Kartoffeln', '250 g Lachsfilet', '300 g grüne Bohnen', '2 EL Olivenöl', '1 Zitrone', '1 TL Rosmarin', 'Salz, Pfeffer'],
      steps: ['Ofen auf 200 °C vorheizen.', 'Kartoffeln vierteln, mit 1 EL Öl, Rosmarin und Salz mischen und 20 Minuten backen.', 'Lachs und Bohnen aufs Blech legen, mit restlichem Öl beträufeln.', 'Weitere 12–15 Minuten backen.', 'Mit Zitrone beträufeln und servieren.']
    },
    {
      name: 'Süßkartoffel-Chili sin Carne', carb: 'Süßkartoffel', protein: 'Kidneybohnen', type: 'haupt', servings: 4, time: 45,
      ingredients: ['2 Süßkartoffeln', '2 Dosen Kidneybohnen', '1 Dose Mais', '1 Dose gehackte Tomaten', '1 Zwiebel', '1 Paprika', '2 Knoblauchzehen', '1 EL Tomatenmark', '2 TL Kreuzkümmel', '1 TL Chilipulver', '1 EL Olivenöl', '150 g saure Sahne'],
      steps: ['Süßkartoffeln schälen und in 1-cm-Würfel schneiden.', 'Zwiebel, Paprika und Knoblauch im Öl anbraten, Tomatenmark und Gewürze kurz mitrösten.', 'Süßkartoffeln, Tomaten und 200 ml Wasser zugeben, 20 Minuten köcheln.', 'Bohnen und Mais abspülen, zugeben und 10 Minuten weiterköcheln.', 'Mit einem Klecks saurer Sahne servieren.']
    },
    {
      name: 'Tofu-Gemüse-Curry', carb: 'Reis', protein: 'Tofu', type: 'haupt', servings: 3, time: 35,
      ingredients: ['400 g Tofu', '150 g Jasminreis', '1 Dose Kokosmilch light', '2 EL rote Currypaste', '1 Zucchini', '1 Paprika', '150 g Zuckerschoten', '1 EL Sojasauce', '1 Limette', '1 EL Kokosöl', '1 Bund Koriander'],
      steps: ['Tofu trocken tupfen, würfeln und im Kokosöl knusprig braten. Herausnehmen.', 'Currypaste im Bratfett kurz anrösten, Kokosmilch zugießen.', 'Gemüse in Stücke schneiden und 8 Minuten darin garen.', 'Tofu zurück in die Pfanne, mit Sojasauce und Limettensaft abschmecken.', 'Mit Reis und Koriander servieren.']
    },
    {
      name: 'Couscous-Salat mit Feta', carb: 'Couscous', protein: 'Feta', type: 'leicht', servings: 2, time: 15,
      ingredients: ['150 g Couscous', '150 g Feta', '1 Gurke', '200 g Kirschtomaten', '1 rote Zwiebel', '1 Bund Petersilie', '2 EL Olivenöl', '1 Zitrone', 'Salz, Pfeffer'],
      steps: ['Couscous mit 180 ml kochendem Wasser übergießen und 5 Minuten quellen lassen.', 'Gurke, Tomaten und Zwiebel klein schneiden, Petersilie hacken.', 'Alles mit Öl und Zitronensaft vermengen.', 'Feta darüberbröseln und abschmecken.']
    },
    {
      name: 'Shakshuka mit Brot', carb: 'Brot', protein: 'Eier', type: 'leicht', servings: 2, time: 25,
      ingredients: ['4 Eier', '1 Dose gehackte Tomaten', '1 Paprika', '1 Zwiebel', '1 Knoblauchzehe', '1 TL Kreuzkümmel', '1 TL Paprikapulver', '1 EL Olivenöl', '4 Scheiben Brot', '50 g Feta'],
      steps: ['Zwiebel, Paprika und Knoblauch im Öl weich dünsten.', 'Gewürze und Tomaten zugeben, 10 Minuten einköcheln lassen.', 'Vier Mulden formen, Eier hineingleiten lassen.', 'Zugedeckt 6–8 Minuten stocken lassen.', 'Mit Feta bestreuen und mit Brot servieren.']
    },
    {
      name: 'Quinoa-Bowl mit Kichererbsen', carb: 'Quinoa', protein: 'Kichererbsen', type: 'haupt', servings: 2, time: 30,
      ingredients: ['120 g Quinoa', '1 Dose Kichererbsen', '1 Avocado', '1 Karotte', '2 Handvoll Rucola', '2 EL Tahin', '1 Zitrone', '1 EL Olivenöl', '1 TL Paprikapulver'],
      steps: ['Quinoa gründlich waschen und 15 Minuten in der doppelten Menge Wasser garen.', 'Kichererbsen abspülen, mit Öl und Paprikapulver in der Pfanne knusprig rösten.', 'Karotte raspeln, Avocado in Scheiben schneiden.', 'Tahin mit Zitronensaft und etwas Wasser zu einem Dressing rühren.', 'Alles in Schalen anrichten und Dressing darübergeben.']
    },
    {
      name: 'Putengeschnetzeltes mit Bulgur', carb: 'Bulgur', protein: 'Pute', type: 'haupt', servings: 2, time: 30,
      ingredients: ['300 g Putenbrust', '120 g Bulgur', '250 g Champignons', '1 Zwiebel', '150 ml Kochsahne', '150 ml Gemüsebrühe', '1 EL Rapsöl', '1 TL Senf', 'Schnittlauch'],
      steps: ['Bulgur mit der doppelten Menge Wasser aufkochen und 10 Minuten quellen lassen.', 'Pute in Streifen schneiden und im Öl scharf anbraten, herausnehmen.', 'Zwiebel und Pilze im Bratfett anbraten.', 'Mit Brühe und Kochsahne ablöschen, Senf einrühren und kurz einköcheln.', 'Fleisch zurückgeben, mit Schnittlauch und Bulgur servieren.']
    },
    {
      name: 'Gnocchi-Pfanne mit Spinat & Mozzarella', carb: 'Gnocchi', protein: 'Mozzarella', type: 'haupt', servings: 2, time: 20,
      ingredients: ['1 Packung Gnocchi (500 g)', '200 g Kirschtomaten', '100 g Babyspinat', '1 Mozzarella', '1 Knoblauchzehe', '1 EL Olivenöl', '1 EL Pesto'],
      steps: ['Gnocchi im Öl 6–8 Minuten goldbraun braten.', 'Knoblauch und halbierte Tomaten zugeben und 3 Minuten mitbraten.', 'Spinat unterheben, bis er zusammenfällt, Pesto einrühren.', 'Mozzarella zerzupfen, darauf verteilen und zugedeckt kurz schmelzen lassen.']
    },
    {
      name: 'Thunfisch-Wraps', carb: 'Tortilla', protein: 'Thunfisch', type: 'leicht', servings: 2, time: 10,
      ingredients: ['4 Tortillas', '1 Dose Thunfisch', '150 g Naturjoghurt', '1 Dose Mais', '2 Handvoll Salat', '1 Tomate', '1 TL Senf', 'Salz, Pfeffer'],
      steps: ['Thunfisch abtropfen lassen und mit Joghurt und Senf verrühren.', 'Mais abtropfen lassen, Tomate würfeln.', 'Tortillas mit Salat, Thunfischcreme, Mais und Tomate belegen und aufrollen.']
    },
    {
      name: 'Kartoffel-Frittata', carb: 'Kartoffeln', protein: 'Eier', type: 'leicht', servings: 2, time: 30,
      ingredients: ['400 g Kartoffeln', '5 Eier', '1 Zwiebel', '1 Paprika', '40 g geriebener Käse', '1 EL Olivenöl', 'Salz, Pfeffer'],
      steps: ['Kartoffeln in dünne Scheiben schneiden und im Öl 10 Minuten braten.', 'Zwiebel und Paprika zugeben und 3 Minuten mitbraten.', 'Eier verquirlen, würzen und darübergießen.', 'Mit Käse bestreuen und zugedeckt bei niedriger Hitze 10 Minuten stocken lassen.']
    },
    {
      name: 'Overnight Oats mit Skyr & Beeren', carb: 'Haferflocken', protein: 'Skyr', type: 'leicht', servings: 1, time: 5,
      ingredients: ['50 g Haferflocken', '150 g Skyr', '100 ml Milch', '80 g Beeren', '1 TL Honig', '1 EL Chiasamen'],
      steps: ['Haferflocken, Chiasamen, Skyr und Milch in einem Glas verrühren.', 'Über Nacht in den Kühlschrank stellen.', 'Morgens mit Beeren und Honig toppen.']
    },
    {
      name: 'Vollkornbrot mit Hüttenkäse & Gemüse', carb: 'Brot', protein: 'Hüttenkäse', type: 'leicht', servings: 1, time: 5,
      ingredients: ['2 Scheiben Vollkornbrot', '150 g Hüttenkäse', '½ Gurke', '1 Tomate', 'Schnittlauch', 'Salz, Pfeffer'],
      steps: ['Brot mit Hüttenkäse bestreichen.', 'Mit Gurken- und Tomatenscheiben belegen.', 'Mit Schnittlauch, Salz und Pfeffer würzen.']
    },
    {
      name: 'Bananen-Erdnussbutter-Toast', carb: 'Toast', protein: 'Erdnussbutter', type: 'leicht', servings: 1, time: 5,
      ingredients: ['2 Scheiben Vollkorntoast', '1 EL Erdnussbutter', '1 Banane', '1 Prise Zimt'],
      steps: ['Toast rösten.', 'Mit Erdnussbutter bestreichen.', 'Banane in Scheiben darauflegen und mit Zimt bestreuen.']
    },
    {
      name: 'Griechischer Joghurt mit Granola', carb: 'Granola', protein: 'Joghurt', type: 'leicht', servings: 1, time: 3,
      ingredients: ['200 g griechischer Joghurt', '40 g Granola', '1 Apfel', '1 TL Honig'],
      steps: ['Joghurt in eine Schale geben.', 'Apfel würfeln und mit Granola darüberstreuen.', 'Mit Honig beträufeln.']
    },
    {
      name: 'Hähnchenschnitzel', carb: '', protein: 'Hähnchen', type: 'komponente', servings: 2, time: 25,
      ingredients: ['2 Hähnchenbrustfilets (300 g)', '1 Ei', '40 g Mehl', '60 g Paniermehl', '3 EL Rapsöl', '1 Zitrone', 'Salz, Pfeffer'],
      steps: ['Filets flach klopfen, salzen und pfeffern.', 'Nacheinander in Mehl, verquirltem Ei und Paniermehl wenden.', 'Im heißen Öl von jeder Seite 3–4 Minuten goldbraun braten.', 'Mit Zitronenspalten servieren.']
    },
    {
      name: 'Frikadellen', carb: '', protein: 'Rinderhack', type: 'komponente', servings: 3, time: 30,
      ingredients: ['400 g Rinderhack', '1 Brötchen vom Vortag', '1 Ei', '1 Zwiebel', '1 TL Senf', '1 EL Rapsöl', 'Salz, Pfeffer, Paprikapulver'],
      steps: ['Brötchen einweichen und gut ausdrücken, Zwiebel fein würfeln.', 'Hack mit Brötchen, Ei, Zwiebel, Senf und Gewürzen verkneten.', '6 Frikadellen formen und im Öl von jeder Seite 5 Minuten braten.']
    },
    {
      name: 'Ofenkartoffeln', carb: 'Kartoffeln', protein: '', type: 'beilage', servings: 2, time: 35,
      ingredients: ['600 g Kartoffeln', '1 EL Olivenöl', '1 TL Paprikapulver', '1 TL Rosmarin', 'Salz'],
      steps: ['Ofen auf 220 °C vorheizen.', 'Kartoffeln in Spalten schneiden, mit Öl und Gewürzen mischen.', 'Auf dem Blech 30 Minuten goldbraun backen, einmal wenden.']
    },
    {
      name: 'Kräuter-Reis', carb: 'Reis', protein: '', type: 'beilage', servings: 2, time: 20,
      ingredients: ['150 g Basmatireis', '1 TL Butter', '1 Bund Petersilie', 'Salz'],
      steps: ['Reis nach Packungsanleitung kochen.', 'Petersilie hacken und mit der Butter unter den Reis heben.']
    },
    {
      name: 'Gurken-Nudelsalat', carb: 'Nudeln', protein: '', type: 'beilage', servings: 2, time: 20,
      ingredients: ['150 g Nudeln', '1 Gurke', '100 g Joghurt', '1 EL Essig', '1 Bund Dill', 'Salz, Pfeffer'],
      steps: ['Nudeln kochen, abschrecken.', 'Gurke würfeln, Dill hacken.', 'Mit Joghurt und Essig vermengen und abschmecken.']
    }
  ];
  root.EPSeed = SEED;
  if (typeof module !== 'undefined' && module.exports) module.exports = SEED;
})(typeof window !== 'undefined' ? window : globalThis);
