/* ==========================================================
   Nährwert-Schätzung – lokale Mini-Datenbank (Werte je 100 g,
   roh/ungekocht bzw. abgetropft bei Konserven; gerundete
   Durchschnittswerte, angelehnt an gängige Nährwerttabellen).
   Liefert bewusst nur eine SCHÄTZUNG.
   ========================================================== */
(function (root) {
  'use strict';

  // Einkaufs-Kategorien (auch für die Einkaufsliste genutzt)
  const CATS = {
    gemuese: 'Obst & Gemüse',
    fleisch: 'Fleisch & Fisch',
    kuehl: 'Kühlregal: Milch, Eier, Tofu',
    trocken: 'Reis, Nudeln & Getreide',
    konserve: 'Konserven & Hülsenfrüchte',
    brot: 'Brot & Backwaren',
    vorrat: 'Öle, Saucen & Gewürze',
    nuesse: 'Nüsse & Samen',
    sonstiges: 'Sonstiges'
  };

  // F(keys, kategorie, kcal, protein, kohlenhydrate, fett, ballaststoffe, extras)
  // extras: pc = g pro Stück, can = g pro Dose (abgetropft), el = g pro EL,
  //         dens = g pro ml, slice = g pro Scheibe, pack = g pro Packung,
  //         cup = g pro Becher, bund = g pro Bund
  const FOODS = [];
  function F(keys, cat, kcal, p, c, f, fib, x) {
    FOODS.push(Object.assign({ keys: keys.split(','), cat, kcal, p, c, f, fib }, x || {}));
  }

  /* --- Getreide, Beilagen --- */
  F('reis,basmatireis,basmati,jasminreis,langkornreis,risottoreis,milchreis,sushireis', 'trocken', 350, 7, 78, 0.6, 1.3, { el: 15 });
  F('vollkornreis,naturreis', 'trocken', 350, 7.5, 73, 2.7, 3.5, { el: 15 });
  F('nudel,nudeln,pasta,spaghetti,penne,fusilli,makkaroni,maccheroni,tagliatelle,lasagne,lasagneplatten,farfalle,rigatoni,linguine,orzo,tortellini', 'trocken', 355, 12.5, 71, 1.5, 3);
  F('vollkornnudel,vollkornnudeln,vollkornpasta,vollkornspaghetti', 'trocken', 340, 13.5, 64, 2.5, 8);
  F('linsennudel,linsennudeln,kichererbsennudeln,proteinnudeln', 'trocken', 340, 25, 50, 2, 9);
  F('reisnudel,reisnudeln,glasnudel,glasnudeln', 'trocken', 355, 5, 82, 0.5, 1.5);
  F('mienudel,mie-nudel,mie-nudeln,mienudeln,ramen,udon,eiernudeln,mie', 'trocken', 370, 11, 70, 4, 3);
  F('spätzle', 'kuehl', 270, 9, 50, 3, 2);
  F('gnocchi', 'kuehl', 150, 3.5, 33, 0.3, 1.5, { pack: 500 });
  F('kartoffel,kartoffeln,drillinge,frühkartoffeln', 'gemuese', 77, 2, 17, 0.1, 2.2, { pc: 150 });
  F('süsskartoffel,süsskartoffeln', 'gemuese', 86, 1.6, 20, 0.1, 3, { pc: 300 });
  F('quinoa', 'trocken', 368, 14, 64, 6, 7, { el: 15 });
  F('couscous', 'trocken', 360, 12.5, 72, 1.1, 5, { el: 15 });
  F('bulgur', 'trocken', 342, 12, 68, 1.3, 12, { el: 15 });
  F('hirse', 'trocken', 378, 11, 73, 4.2, 8.5);
  F('polenta,maisgriess', 'trocken', 360, 8.5, 77, 1.2, 4);
  F('haferflocken,porridge,hafer', 'trocken', 370, 13.5, 59, 7, 10, { el: 8 });
  F('granola,müsli,muesli', 'trocken', 420, 9, 62, 14, 7, { el: 10 });
  F('mehl,weizenmehl,dinkelmehl,vollkornmehl', 'trocken', 340, 10, 71, 1, 4, { el: 10 });
  F('paniermehl,semmelbrösel', 'trocken', 350, 10, 72, 2, 4, { el: 8 });
  F('kartoffelstärke,maisstärke,speisestärke,stärke', 'trocken', 350, 0.3, 85, 0.1, 0.5, { el: 10 });

  /* --- Brot --- */
  F('brot,fladenbrot,baguette,ciabatta,mischbrot,sauerteigbrot', 'brot', 250, 9, 48, 2.5, 4, { slice: 50, pc: 250 });
  F('vollkornbrot,roggenbrot,pumpernickel', 'brot', 220, 7, 40, 1.5, 7.5, { slice: 50 });
  F('brötchen,semmel,laugenbrötchen,vollkornbrötchen', 'brot', 270, 9, 52, 2, 3, { pc: 60 });
  F('toast,toastbrot,sandwichbrot', 'brot', 260, 8, 48, 3.5, 3, { slice: 25 });
  F('tortilla,tortillas,wrap,wraps,tortillafladen', 'brot', 300, 8, 50, 7, 3, { pc: 60 });
  F('pita,pitabrot,naan', 'brot', 275, 9, 55, 1.5, 2.5, { pc: 80 });
  F('knäckebrot', 'brot', 350, 10, 66, 1.5, 15, { slice: 10 });

  /* --- Hülsenfrüchte --- */
  F('linsen,rote linsen,berglinsen,belugalinsen,tellerlinsen', 'trocken', 330, 24, 50, 1.5, 11, { el: 15 });
  F('kichererbsen', 'konserve', 120, 7, 15, 2.5, 5.5, { can: 240 });
  F('kidneybohnen,kidney,bohnen,chilibohnen,borlottibohnen', 'konserve', 100, 7, 14, 0.5, 6, { can: 250 });
  F('weisse bohnen,cannellini,butterbohnen', 'konserve', 95, 6.5, 13, 0.5, 6, { can: 250 });
  F('schwarze bohnen', 'konserve', 110, 7, 15, 0.5, 7, { can: 250 });
  F('edamame,sojabohnen', 'kuehl', 120, 11, 7, 5, 5);
  F('erbsen,tk-erbsen', 'gemuese', 80, 5.4, 12, 0.4, 5);
  F('mais,maiskörner', 'konserve', 80, 3, 14, 1.2, 3, { can: 140 });

  /* --- Fleisch & Fisch --- */
  F('hähnchen,hähnchenbrust,hähnchenbrustfilet,hühnchen,huhn,hühnerbrust,hähnchenfilet,hähnchengeschnetzeltes', 'fleisch', 110, 23, 0, 1.5, 0, { pc: 150 });
  F('hähnchenschenkel,hähnchenkeule,hähnchenoberschenkel,chicken wings', 'fleisch', 170, 18, 0, 11, 0, { pc: 200 });
  F('pute,putenbrust,putenfleisch,putengeschnetzeltes,truthahn,putenschnitzel', 'fleisch', 105, 24, 0, 1, 0, { pc: 150 });
  F('rind,rindfleisch,steak,rinderhüfte,rumpsteak,gulasch,rindergulasch,roastbeef', 'fleisch', 150, 21, 0, 7, 0, { pc: 200 });
  F('rinderhack,rinderhackfleisch', 'fleisch', 200, 20, 0, 13, 0);
  F('hackfleisch,hack,gemischtes hack,hackfleisch gemischt', 'fleisch', 250, 18, 0, 20, 0);
  F('schwein,schweinefleisch,schweinefilet,schnitzel,schweineschnitzel,schweinelachs,kotelett', 'fleisch', 130, 22, 0, 4.5, 0, { pc: 150 });
  F('speck,bacon,pancetta,frühstücksspeck,speckwürfel', 'fleisch', 400, 13, 0, 38, 0, { slice: 10 });
  F('schinken,kochschinken,putenschinken', 'fleisch', 110, 19, 1, 3.5, 0, { slice: 20 });
  F('serranoschinken,parmaschinken,rohschinken', 'fleisch', 250, 28, 0, 15, 0, { slice: 15 });
  F('salami,chorizo,peperoni-salami', 'fleisch', 400, 22, 1, 34, 0, { slice: 8 });
  F('würstchen,wurst,bratwurst,wiener', 'fleisch', 280, 13, 1, 25, 0, { pc: 100 });
  F('lachs,lachsfilet', 'fleisch', 200, 20, 0, 13.5, 0, { pc: 125 });
  F('räucherlachs', 'fleisch', 180, 22, 0, 10, 0, { pack: 100, slice: 20 });
  F('thunfisch', 'konserve', 115, 26, 0, 1, 0, { can: 130 });
  F('kabeljau,seelachs,dorsch,fischfilet,pangasius,fisch,weissfisch,rotbarsch', 'fleisch', 80, 18, 0, 0.8, 0, { pc: 125 });
  F('forelle,forellenfilet', 'fleisch', 120, 20, 0, 4, 0, { pc: 120 });
  F('garnelen,garnele,shrimps,scampi,krabben,gambas', 'fleisch', 75, 17, 0, 1, 0);

  /* --- Kühlregal --- */
  F('ei,eier', 'kuehl', 140, 12.5, 0.7, 9.5, 0, { pc: 60 });
  F('eiweiss,eiklar', 'kuehl', 50, 11, 0.7, 0.2, 0, { pc: 33 });
  F('eigelb', 'kuehl', 330, 16, 0.5, 29, 0, { pc: 18 });
  F('tofu,naturtofu', 'kuehl', 120, 12, 2, 7, 1, { pack: 200 });
  F('räuchertofu', 'kuehl', 150, 16, 2, 9, 1, { pack: 200 });
  F('seidentofu', 'kuehl', 55, 5, 2, 3, 0, { pack: 400 });
  F('tempeh', 'kuehl', 190, 19, 9, 11, 5, { pack: 200 });
  F('seitan', 'kuehl', 120, 25, 4, 2, 0.5);
  F('milch,vollmilch,fettarme milch,buttermilch', 'kuehl', 64, 3.4, 4.8, 3.5, 0, { dens: 1.03 });
  F('hafermilch,haferdrink,mandelmilch,mandeldrink,pflanzendrink,reisdrink', 'kuehl', 45, 0.5, 6.5, 1.5, 0.5);
  F('sojamilch,sojadrink', 'kuehl', 40, 3.3, 2, 2, 0.5);
  F('sahne,schlagsahne', 'kuehl', 300, 2.4, 3.2, 30, 0, { cup: 200 });
  F('kochsahne,cremefine,cuisine', 'kuehl', 160, 3, 4, 15, 0, { cup: 200 });
  F('saure sahne,schmand,sauerrahm', 'kuehl', 190, 3, 4, 18, 0, { cup: 200 });
  F('crème fraîche,creme fraiche,crème fraiche', 'kuehl', 290, 2.5, 3, 30, 0, { cup: 150 });
  F('joghurt,naturjoghurt,jogurt', 'kuehl', 65, 4, 4.5, 3.5, 0, { cup: 500 });
  F('griechischer joghurt,joghurt griechischer art', 'kuehl', 120, 5, 4, 10, 0, { cup: 500 });
  F('sojajoghurt,soja-joghurt', 'kuehl', 50, 4, 2, 2.5, 1, { cup: 500 });
  F('skyr', 'kuehl', 63, 11, 4, 0.2, 0, { cup: 450 });
  F('magerquark,quark,speisequark', 'kuehl', 70, 12.5, 4, 0.3, 0, { cup: 250 });
  F('hüttenkäse,körniger frischkäse,cottage cheese', 'kuehl', 100, 12, 3, 4.5, 0, { cup: 200 });
  F('frischkäse', 'kuehl', 250, 6, 3.5, 24, 0, { pack: 175 });
  F('ricotta', 'kuehl', 150, 9, 3.5, 11, 0, { pack: 250 });
  F('mozzarella,burrata', 'kuehl', 250, 18, 1, 19, 0, { pc: 125, pack: 125 });
  F('feta,hirtenkäse,schafskäse', 'kuehl', 265, 17, 0.5, 21, 0, { pack: 200 });
  F('halloumi,grillkäse', 'kuehl', 320, 22, 2, 25, 0, { pack: 225 });
  F('parmesan,grana padano,pecorino,hartkäse', 'kuehl', 390, 35, 0, 28, 0, { el: 6 });
  F('käse,gouda,emmentaler,cheddar,bergkäse,reibekäse,geriebener käse,mozzarella gerieben', 'kuehl', 360, 25, 0, 29, 0, { slice: 20, el: 7 });
  F('butter,butterschmalz,ghee', 'kuehl', 740, 0.7, 0.6, 82, 0, { el: 12, dens: 0.9 });
  F('hummus', 'kuehl', 250, 7, 14, 18, 6, { el: 20 });
  F('pesto', 'vorrat', 450, 5, 5, 45, 1, { el: 15, jar: 190 });

  /* --- Gemüse & Obst --- */
  F('zwiebel,zwiebeln,rote zwiebel,schalotte,schalotten', 'gemuese', 40, 1.2, 8, 0.1, 1.8, { pc: 80 });
  F('frühlingszwiebel,frühlingszwiebeln,lauchzwiebel,lauchzwiebeln', 'gemuese', 30, 1.8, 5, 0.2, 2.5, { pc: 15, bund: 100 });
  F('knoblauch,knoblauchzehe,knoblauchzehen', 'gemuese', 140, 6, 28, 0.5, 2, { pc: 4 });
  F('tomate,tomaten,kirschtomaten,cherrytomaten,cocktailtomaten,strauchtomaten', 'gemuese', 18, 0.9, 3, 0.2, 1.2, { pc: 100 });
  F('passierte tomaten,passata,gehackte tomaten,stückige tomaten,geschälte tomaten,dosentomaten,tomatensauce,tomatensosse,pizzatomaten', 'konserve', 30, 1.4, 5, 0.2, 1.2, { can: 400, pack: 500 });
  F('tomatenmark', 'konserve', 80, 4.5, 13, 0.5, 4, { el: 15 });
  F('getrocknete tomaten', 'konserve', 250, 8, 30, 12, 8);
  F('paprika,paprikaschote,spitzpaprika,paprikaschoten', 'gemuese', 30, 1, 5, 0.3, 2, { pc: 150 });
  F('zucchini', 'gemuese', 17, 1.2, 2.5, 0.3, 1, { pc: 200 });
  F('aubergine,auberginen', 'gemuese', 25, 1, 4, 0.2, 3, { pc: 300 });
  F('brokkoli,broccoli', 'gemuese', 34, 2.8, 4, 0.4, 3, { pc: 400 });
  F('blumenkohl', 'gemuese', 25, 2, 3, 0.3, 2, { pc: 600 });
  F('karotte,karotten,möhre,möhren,mohrrübe', 'gemuese', 36, 0.8, 7, 0.2, 3, { pc: 80 });
  F('spinat,blattspinat,babyspinat', 'gemuese', 23, 2.9, 1.5, 0.4, 2.2, { hand: 25 });
  F('salat,blattsalat,rucola,feldsalat,eisbergsalat,romanasalat,kopfsalat,salatherz', 'gemuese', 17, 1.5, 2, 0.3, 1.5, { pc: 300, hand: 20 });
  F('gurke,salatgurke,minigurke', 'gemuese', 13, 0.6, 2, 0.1, 0.5, { pc: 400 });
  F('pilze,champignons,champignon,kräuterseitlinge,shiitake,austernpilze', 'gemuese', 22, 3, 0.5, 0.3, 1.5);
  F('grüne bohnen,brechbohnen,prinzessbohnen,buschbohnen', 'gemuese', 30, 2, 4.5, 0.2, 2.5);
  F('zuckerschoten,kaiserschoten', 'gemuese', 40, 3, 6, 0.2, 2.5);
  F('weisskohl,rotkohl,spitzkohl,kohl,wirsing,chinakohl,pak choi,grünkohl', 'gemuese', 30, 1.5, 5, 0.2, 2.5, { pc: 800 });
  F('lauch,porree', 'gemuese', 30, 1.5, 5, 0.3, 2, { pc: 200 });
  F('sellerie,staudensellerie,knollensellerie', 'gemuese', 18, 1, 2.5, 0.2, 1.6, { pc: 40 });
  F('kürbis,hokkaido,butternut', 'gemuese', 30, 1, 6, 0.1, 1.5, { pc: 1000 });
  F('rote bete,rote beete', 'gemuese', 43, 1.6, 8.5, 0.1, 2.8, { pc: 150 });
  F('spargel', 'gemuese', 20, 2, 2, 0.1, 1.5);
  F('rosenkohl', 'gemuese', 43, 3.4, 5, 0.3, 4);
  F('avocado', 'gemuese', 160, 2, 1.5, 15, 6, { pc: 150 });
  F('ingwer', 'gemuese', 80, 1.8, 16, 0.8, 2, { pc: 20 });
  F('chili,chilischote,peperoni,jalapeño,jalapeno', 'gemuese', 40, 2, 8, 0.4, 1.5, { pc: 10 });
  F('petersilie,basilikum,koriander,schnittlauch,dill,minze,kräuter,frische kräuter', 'gemuese', 40, 3, 5, 0.6, 3, { bund: 30, el: 3 });
  F('zitrone,zitronen,zitronensaft,limette,limetten,limettensaft', 'gemuese', 30, 0.7, 3, 0.3, 1, { pc: 80, el: 15 });
  F('apfel,äpfel', 'gemuese', 55, 0.3, 12, 0.2, 2.4, { pc: 180 });
  F('apfelmus', 'konserve', 70, 0.3, 16, 0.1, 1.5);
  F('banane,bananen', 'gemuese', 90, 1.1, 20, 0.3, 2, { pc: 120 });
  F('beeren,blaubeeren,heidelbeeren,himbeeren,erdbeeren,beerenmischung,tk-beeren', 'gemuese', 40, 1, 7, 0.4, 4, { hand: 60 });
  F('orange,orangen,mandarine,clementine', 'gemuese', 47, 1, 9, 0.2, 2, { pc: 150 });
  F('mango', 'gemuese', 60, 0.8, 14, 0.4, 1.6, { pc: 300 });
  F('weintrauben,trauben,birne,birnen,kiwi,pfirsich,nektarine,ananas', 'gemuese', 55, 0.6, 12, 0.2, 2, { pc: 150 });
  F('datteln,rosinen,trockenfrüchte', 'nuesse', 290, 2.5, 66, 0.4, 7, { pc: 8 });

  /* --- Nüsse & Samen --- */
  F('erdnussbutter,erdnussmus,nussmus,mandelmus,cashewmus', 'nuesse', 600, 25, 15, 50, 6, { el: 16 });
  F('nüsse,nuss,haselnüsse,nussmischung,erdnüsse,pistazien', 'nuesse', 620, 18, 10, 55, 7, { hand: 30, el: 10 });
  F('mandeln,mandelblättchen,gemahlene mandeln', 'nuesse', 600, 21, 6, 53, 12, { hand: 30, el: 8 });
  F('cashew,cashews,cashewkerne', 'nuesse', 570, 18, 27, 44, 3, { hand: 30, el: 10 });
  F('walnüsse,walnusskerne,walnuss', 'nuesse', 680, 15, 7, 65, 6, { hand: 30, el: 8 });
  F('sesam', 'nuesse', 600, 18, 10, 50, 12, { el: 9, tl: 3 });
  F('tahin,tahini,sesammus', 'nuesse', 600, 17, 10, 54, 9, { el: 15 });
  F('chiasamen,chia', 'nuesse', 490, 17, 8, 31, 34, { el: 12 });
  F('leinsamen', 'nuesse', 530, 18, 2, 42, 27, { el: 10 });
  F('sonnenblumenkerne,kürbiskerne,pinienkerne,saaten', 'nuesse', 580, 25, 10, 50, 6, { el: 10, hand: 25 });
  F('kokosraspeln', 'nuesse', 660, 6, 7, 64, 16, { el: 6 });
  F('proteinpulver,whey,eiweisspulver,proteinshake', 'sonstiges', 380, 78, 6, 5, 0, { el: 10 });

  /* --- Öle, Saucen, Süßes --- */
  F('öl,olivenöl,rapsöl,sonnenblumenöl,sesamöl,kokosöl,erdnussöl,pflanzenöl,bratöl,leinöl', 'vorrat', 884, 0, 0, 100, 0, { el: 12, tl: 4, dens: 0.92 });
  F('kokosmilch,kokosnussmilch', 'konserve', 180, 1.8, 3, 18, 0, { can: 400 });
  F('kokosmilch light', 'konserve', 75, 0.8, 2, 7, 0, { can: 400 });
  F('brühe,gemüsebrühe,hühnerbrühe,hähnchenbrühe,rinderbrühe,fond,gemüsefond,instantbrühe', 'vorrat', 5, 0.5, 0.5, 0.2, 0, { el: 5 });
  F('sojasauce,sojasosse,soja sauce,tamari,shoyu', 'vorrat', 55, 8, 5, 0.1, 0.8, { el: 16, tl: 5 });
  F('fischsauce,austernsauce,hoisinsauce,teriyakisauce,teriyaki', 'vorrat', 110, 3, 22, 0.5, 0.5, { el: 18 });
  F('currypaste,rote currypaste,grüne currypaste,gelbe currypaste', 'vorrat', 100, 2, 12, 5, 4, { el: 15 });
  F('senf,dijonsenf', 'vorrat', 90, 6, 5, 5, 3, { el: 15, tl: 5 });
  F('ketchup', 'vorrat', 100, 1.5, 23, 0.2, 0.5, { el: 15 });
  F('mayonnaise,mayo,aioli', 'vorrat', 680, 1, 1, 75, 0, { el: 14 });
  F('essig,balsamico,balsamessig,apfelessig,reisessig,weissweinessig,rotweinessig', 'vorrat', 20, 0, 1, 0, 0, { el: 15 });
  F('zucker,brauner zucker,rohrzucker,puderzucker', 'vorrat', 400, 0, 100, 0, 0, { el: 12, tl: 4 });
  F('honig,ahornsirup,agavendicksaft,dattelsirup,sirup', 'vorrat', 310, 0.3, 80, 0, 0, { el: 20, tl: 7, dens: 1.4 });
  F('kakao,kakaopulver,backkakao', 'vorrat', 350, 20, 11, 21, 30, { el: 7 });
  F('schokolade,zartbitterschokolade', 'vorrat', 540, 7, 45, 35, 9, { pc: 100 });
  F('marmelade,konfitüre', 'vorrat', 250, 0.4, 60, 0.1, 1, { el: 20, tl: 7 });
  F('wein,weisswein,rotwein', 'vorrat', 80, 0, 2.5, 0, 0);
  F('kapern,oliven', 'konserve', 140, 1, 3, 13, 3, { el: 10 });

  /* --- (nahezu) kalorienfrei: zählt als „erkannt“ --- */
  F('salz,meersalz,pfeffer,paprikapulver,edelsüss,rosenscharf,kreuzkümmel,cumin,kurkuma,oregano,thymian,rosmarin,zimt,muskat,muskatnuss,currypulver,curry,chiliflocken,chilipulver,lorbeer,lorbeerblatt,lorbeerblätter,garam masala,gewürze,italienische kräuter,kräuter der provence,koriandersamen,senfsaat,backpulver,natron,hefe,wasser,eiswürfel,vanille,cayennepfeffer,ras el hanout,za\'atar,sumach,majoran,salbei,knoblauchpulver,zwiebelpulver,piment,nelken,kardamom,sternanis,fenchelsaat,schwarzkümmel,mineralwasser', 'vorrat', 0, 0, 0, 0, 0, { el: 6, tl: 2 });

  /* ---------- Index für die Zuordnung ---------- */
  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .replace(/\([^)]*\)/g, ' ')        // Klammern entfernen
      .replace(/,.*$/, ' ')              // alles nach Komma (z. B. ", gewürfelt")
      .replace(/[^a-zäöüéèàâêîôûç0-9\s\-']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const INDEX = [];
  FOODS.forEach(food => food.keys.forEach(k => INDEX.push({ key: norm(k), food })));
  INDEX.sort((a, b) => b.key.length - a.key.length);

  const cache = new Map();
  function matchFood(name) {
    const n = norm(name);
    if (!n) return null;
    if (cache.has(n)) return cache.get(n);
    let hit = null;
    // Zusammengesetzte Wörter wie „Erdnussöl“, „Gemüsebrühe“ abfangen
    if (/öl\b/.test(n) && !/ölsardine/.test(n)) hit = INDEX.find(e => e.key === 'öl').food;
    if (!hit && /(brühe|fond)\b/.test(n)) hit = INDEX.find(e => e.key === 'brühe').food;
    if (!hit) {
      for (const e of INDEX) {
        if (e.key.length <= 3) {
          // kurze Schlüssel (ei, öl, mie) nur als ganzes Wort
          const re = new RegExp('(^|[\\s\\-])' + e.key.replace(/[-]/g, '\\-') + '($|[\\s\\-])');
          if (re.test(n)) { hit = e.food; break; }
        } else if (n.includes(e.key)) { hit = e.food; break; }
      }
    }
    cache.set(n, hit);
    return hit;
  }

  /* ---------- Zutatenzeilen parsen ---------- */
  const UNIT_MAP = {
    g: 'g', gr: 'g', gramm: 'g', kg: 'kg', mg: 'mg',
    ml: 'ml', l: 'l', liter: 'l', cl: 'cl', dl: 'dl',
    el: 'EL', essl: 'EL', esslöffel: 'EL', tl: 'TL', teel: 'TL', teelöffel: 'TL',
    prise: 'Prise', prisen: 'Prise', msp: 'Msp',
    stk: 'Stk', stück: 'Stk', st: 'Stk',
    zehe: 'Zehe', zehen: 'Zehe',
    dose: 'Dose', dosen: 'Dose',
    bund: 'Bund',
    scheibe: 'Scheibe', scheiben: 'Scheibe',
    handvoll: 'Handvoll', hand: 'Handvoll',
    becher: 'Becher',
    packung: 'Pck', packungen: 'Pck', pck: 'Pck', pkg: 'Pck', pk: 'Pck', päckchen: 'Pck',
    tasse: 'Tasse', tassen: 'Tasse', cup: 'Tasse',
    glas: 'Glas', gläser: 'Glas',
    kopf: 'Kopf', köpfe: 'Kopf',
    messlöffel: 'Messlöffel', scoop: 'Messlöffel',
    stange: 'Stange', stangen: 'Stange',
    zweig: 'Zweig', zweige: 'Zweig',
    tbsp: 'EL', tablespoon: 'EL', tablespoons: 'EL', tsp: 'TL', teaspoon: 'TL', teaspoons: 'TL', cups: 'Tasse',
    knolle: 'Knolle', knollen: 'Knolle', würfel: 'Würfel', blatt: 'Blatt', blätter: 'Blatt'
  };
  const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

  function parseNumber(str) {
    if (!str) return null;
    str = str.trim();
    for (const [f, v] of Object.entries(FRACTIONS)) {
      if (str === f) return v;
      if (str.endsWith(f)) return parseFloat(str) + v; // „1½“
    }
    const range = str.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
    if (range) return (parseFloat(range[1].replace(',', '.')) + parseFloat(range[2].replace(',', '.'))) / 2;
    const frac = str.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (frac) return parseInt(frac[1], 10) / parseInt(frac[2], 10);
    const n = parseFloat(str.replace(',', '.'));
    return isNaN(n) ? null : n;
  }

  // „200 g Reis“ -> { amount: 200, unit: 'g', name: 'Reis' }
  function parseIngredientLine(line) {
    let raw = String(line || '').trim().replace(/^(?:[-•+]\s*|\*\s+)/, '').replace(/^\[[ xX]\]\s*/, '');
    if (!raw) return null;
    // Abschnitts-Überschrift: „## Für die Soße“ oder „Für den Teig:“
    const head = raw.match(/^#{1,6}\s*(.+?)\s*:?$/) || (!/^[\d½¼¾⅓⅔]/.test(raw) && raw.length <= 40 && raw.match(/^(.+?)\s*:$/));
    if (head) return { amount: null, unit: '', name: head[1].replace(/^\*\*(.+)\*\*$/, '$1').trim(), head: true };
    // „1 1/2 Tassen“ -> „1.5 Tassen“
    raw = raw.replace(/^(\d+)\s+(\d+)\s*\/\s*(\d+)(?=\s)/, (m, a, b, c) => String(+a + b / c));
    // „Zwiebel(n)“ -> „Zwiebel“
    raw = raw.replace(/([A-Za-zäöüß])\((?:n|en|e|s|er|r)\)/g, '$1');
    const numRe = /^((?:\d+(?:[.,]\d+)?\s*[-–]\s*\d+(?:[.,]\d+)?)|(?:\d+\s*\/\s*\d+)|(?:\d+(?:[.,]\d+)?[½¼¾⅓⅔]?)|[½¼¾⅓⅔])\s*/;
    let rest = raw, amount = null, unit = '';
    const m = rest.match(numRe);
    if (m) { amount = parseNumber(m[1]); rest = rest.slice(m[0].length); }
    const um = rest.match(/^([A-Za-zÄÖÜäöüß]+)\.?(\s+|$)/);
    if (um && UNIT_MAP[um[1].toLowerCase()] && (amount !== null || /^(prise|etwas|msp)/i.test(um[1]))) {
      unit = UNIT_MAP[um[1].toLowerCase()];
      rest = rest.slice(um[0].length);
    }
    rest = rest.trim();
    if (!rest) { rest = raw; amount = null; unit = ''; }
    return { amount, unit, name: rest };
  }

  function formatAmount(n, unit) {
    if (n === null || n === undefined || isNaN(n)) return '';
    let v;
    if ((unit === 'g' || unit === 'ml') && n >= 20) v = Math.round(n / 5) * 5;
    else if (n >= 10) v = Math.round(n);
    else {
      // hübsche Brüche für kleine Mengen
      const whole = Math.floor(n), rest = n - whole;
      const fr = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
      let best = fr[0];
      for (const f of fr) if (Math.abs(rest - f[0]) < Math.abs(rest - best[0])) best = f;
      if (Math.abs(rest - best[0]) < 0.06) {
        const w = whole + (best[0] === 1 ? 1 : 0);
        if (!best[1]) return String(w);
        return (w ? w : '') + best[1];
      }
      v = Math.round(n * 10) / 10;
    }
    return String(v).replace('.', ',');
  }

  function formatIngredient(ing, factor) {
    if (!ing) return '';
    if (ing.head) return '## ' + ing.name;
    const f = factor || 1;
    const amt = ing.amount !== null && ing.amount !== undefined ? formatAmount(ing.amount * f, ing.unit) : '';
    return [amt, ing.unit, ing.name].filter(Boolean).join(' ');
  }

  /* ---------- Gramm-Schätzung ---------- */
  function toGrams(ing, food) {
    if (ing.amount === null || ing.amount === undefined) return null;
    const a = ing.amount;
    const dens = food && food.dens ? food.dens : 1;
    const el = food && food.el ? food.el : 12;
    const paren = String(ing.name).match(/\((?:ca\.?\s*)?(\d+(?:[.,]\d+)?)\s*(g|ml)\)/i);
    const parenG = paren ? parseFloat(paren[1].replace(',', '.')) : null;
    switch (ing.unit) {
      case 'g': return a;
      case 'kg': return a * 1000;
      case 'mg': return a / 1000;
      case 'ml': return a * dens;
      case 'cl': return a * 10 * dens;
      case 'dl': return a * 100 * dens;
      case 'l': return a * 1000 * dens;
      case 'EL': return a * el;
      case 'TL': return a * (food && food.tl ? food.tl : el / 3);
      case 'Prise': case 'Msp': return a * 0.5;
      case 'Messlöffel': return a * 30;
      case 'Tasse': return a * 240 * dens * (food && food.cat === 'trocken' ? 0.8 : 1);
      case 'Zehe': return a * (food && food.pc && food.pc < 10 ? food.pc : 4);
      case 'Bund': return a * (food && food.bund ? food.bund : 40);
      case 'Scheibe': return a * (food && food.slice ? food.slice : 30);
      case 'Handvoll': return a * (food && food.hand ? food.hand : 30);
      case 'Zweig': return a * 2;
      case 'Stange': return a * (food && food.pc ? food.pc : 60);
      case 'Kopf': return a * (food && food.pc ? food.pc : 500);
      case 'Dose': return a * (parenG || (food && food.can) || 400);
      case 'Pck': return a * (parenG || (food && food.pack) || 250);
      case 'Becher': return a * (parenG || (food && food.cup) || 250);
      case 'Glas': return a * (parenG || (food && food.jar) || 350);
      case 'Stk':
      case '':
        if (parenG) return a * parenG;
        if (food && food.pc) return a * food.pc;
        if (!ing.unit && a >= 20) return a; // „200 Reis“ -> vermutlich Gramm
        return null;
      default: return null;
    }
  }

  const ZERO = () => ({ kcal: 0, p: 0, c: 0, f: 0, fib: 0 });

  // Nährwerte für ein Rezept (gesamt + pro Portion) inkl. Abdeckung
  function computeNutrition(meal) {
    const ings = (meal && meal.ingredients) || [];
    const total = ZERO();
    const unmatched = [];
    let counted = 0, considered = 0;
    ings.forEach(ing => {
      if (!ing || !ing.name || ing.head) return;
      const food = matchFood(ing.name);
      if (food && food.kcal === 0) { return; } // Gewürze & Co. ignorieren
      if (ing.amount === null || ing.amount === undefined) {
        // „etwas Petersilie“ & Co. sind vernachlässigbar
        if (food && food.kcal < 60) return;
        unmatched.push(ing.name + ' (ohne Menge)');
        considered++;
        return;
      }
      considered++;
      const grams = toGrams(ing, food);
      if (!food || grams === null) { unmatched.push(ing.name); return; }
      counted++;
      const k = grams / 100;
      total.kcal += food.kcal * k; total.p += food.p * k; total.c += food.c * k;
      total.f += food.f * k; total.fib += food.fib * k;
    });
    const servings = Math.max(1, Number(meal && meal.servings) || 1);
    const per = {};
    Object.keys(total).forEach(key => { per[key] = total[key] / servings; });
    return {
      total, perServing: per, servings,
      counted, considered, unmatched,
      coverage: considered ? counted / considered : 0,
      hasData: counted > 0
    };
  }

  /* ---------- Hauptquellen aus den Zutaten ableiten ---------- */
  const LABELS = {
    'reis': 'Reis', 'nudel': 'Nudeln', 'vollkornnudel': 'Vollkornnudeln', 'linsennudel': 'Linsennudeln',
    'reisnudel': 'Reisnudeln', 'mienudel': 'Mie-Nudeln', 'kartoffel': 'Kartoffeln', 'süsskartoffel': 'Süßkartoffel',
    'polenta': 'Polenta', 'pita': 'Fladenbrot', 'tortilla': 'Tortilla', 'kidneybohnen': 'Bohnen',
    'weisse bohnen': 'Weiße Bohnen', 'schwarze bohnen': 'Schwarze Bohnen', 'mais': 'Mais',
    'hähnchenschenkel': 'Hähnchen', 'räucherlachs': 'Lachs', 'kabeljau': 'Fisch', 'forelle': 'Forelle',
    'garnelen': 'Garnelen', 'ei': 'Eier', 'eiweiss': 'Eier', 'magerquark': 'Quark',
    'griechischer joghurt': 'Joghurt', 'sojajoghurt': 'Sojajoghurt', 'räuchertofu': 'Tofu', 'seidentofu': 'Tofu',
    'serranoschinken': 'Schinken', 'würstchen': 'Wurst', 'speck': 'Speck', 'mozzarella': 'Mozzarella',
    'erdnussbutter': 'Erdnussbutter', 'nüsse': 'Nüsse', 'proteinpulver': 'Proteinpulver', 'milch': 'Milch',
    'hafermilch': 'Pflanzendrink', 'sojamilch': 'Sojadrink', 'edamame': 'Edamame', 'erbsen': 'Erbsen',
    'haferflocken': 'Haferflocken', 'granola': 'Granola', 'mehl': 'Mehl', 'hirse': 'Hirse'
  };
  FOODS.forEach(f => {
    f.label = LABELS[f.keys[0]] || f.keys[0].replace(/ss/g, 'ß').replace(/(^|\s)\S/g, c => c.toUpperCase());
    if (/^(süßkartoffel|kartoffel)/i.test(f.label)) f.starch = true;
  });
  // Damit „Basmatireis“, „Reis“ und „Jasminreis“ als dieselbe Quelle gelten
  function sourceKey(str) {
    const food = matchFood(str);
    return food && food.kcal > 0 ? food.label.toLowerCase() : norm(str);
  }
  const CARB_CATS = { trocken: 1, brot: 1, konserve: 1, kuehl: 1 };
  function deriveSources(ingredients) {
    const carb = new Map(), prot = new Map();
    (ingredients || []).forEach(ing => {
      if (!ing || !ing.name || ing.head) return;
      const food = matchFood(ing.name);
      if (!food || !food.kcal) return;
      const g = toGrams(ing, food);
      if (!g) return;
      const cg = g * food.c / 100, pg = g * food.p / 100;
      if ((CARB_CATS[food.cat] || food.starch) && food.c >= food.p && food.c >= 10) {
        carb.set(food.label, (carb.get(food.label) || 0) + cg);
      }
      if (food.cat !== 'vorrat' && food.c <= 2.5 * food.p && food.p >= 3) {
        prot.set(food.label, (prot.get(food.label) || 0) + pg);
      }
    });
    const top = m => {
      let best = null;
      m.forEach((v, label) => { if (!best || v > best.grams) best = { label, grams: v }; });
      return best && best.grams >= 3 ? best : null;
    };
    return { carb: top(carb), protein: top(prot) };
  }

  function categoryFor(name) {
    const food = matchFood(name);
    return food ? food.cat : 'sonstiges';
  }

  const api = { CATS, FOODS, norm, matchFood, parseIngredientLine, formatIngredient, formatAmount, toGrams, computeNutrition, categoryFor, deriveSources, sourceKey };
  root.EPNutrition = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
