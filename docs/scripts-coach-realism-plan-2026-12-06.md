# Plan: scene 3D mai realiste pentru coach-ul de filmare (2026-12-06)

Scop: scenele din Scenarii (coach 3D, three.js 0.187, React 19 + Vite) trebuie să pară mult mai reale, inclusiv pe telefon. Document de cercetare și plan; nu s-a descărcat nimic în repo.

## 0. Starea actuală (baseline din cod)

- Un singur `WebGLRenderer` (`studio/studio-renderer.ts`), `antialias: true`, `NeutralToneMapping`, `VSMShadowMap` cu `blurSamples = 16` (scump pe telefon).
- Lumină: un `SpotLight` cheie care proiectează umbră (1024²), un `SpotLight` rim, un `RectAreaLight` softbox (fără umbră, doar pe materiale standard).
- Mediu: `scene.environment` = `roomLight`, o textură generată prin PMREM (nu un HDRI real). Fundal: culoare plată `#a9a6a0`.
- Exterior: cupolă de cer procedurală (addon Sky) + sol plat + `AmbientLight`/hemisferă. Fără ceață.
- Materiale: în principal `MeshStandardMaterial` cu culori plate (gear, figuri capsulă, bănci/mese), câteva texturi canvas (lemn, marcaje). Niciun PBR cu hărți albedo/normal/roughness reale.
- Personaje: capsule procedurale (`studio-character.ts`, `studio-figure.ts`); mulțime ca `InstancedMesh` de capsule (`studio-crowd.ts`). Nu există schelet sau animație skinned.
- Post-procesare: nimic. Fără AO, bloom, vignette, grain (cu excepția `night-grain.ts`, care e desenat pe canvas 2D).
- Calitate adaptivă: `lib/frame-budget` coboară calitatea la `reduced` sub ~30 fps; `pixelRatioLimit` limitează DPR; `reduced` oprește umbrele și mulțimea.

Concluzie din cod: lumina este fabricată din spoturi, materialele sunt plate, iar seturile sunt geometrie cutie. Asta explică senzația de „5%”. Cele mai mari salturi vin din lumină (IBL + umbre moi + AO), apoi din materiale și din decor, nu din mai multe poligoane.

## 1. Ce poate și ce nu poate face three.js în timp real

Poate (pe desktop bine, pe telefon mediu cu compromisuri):
- Iluminare credibilă din HDRI (reflexii, lumină ambientală corectă), umbre moi, AO de contact, ceață atmosferică, bloom și color grade discret.
- Seturi exterioare și interioare care par „filmate”, dacă materialele și lumina sunt bune. Stilizarea low-poly se poate sprijini pe lumină bună.

Nu poate (în timp real, pe telefon, în browser):
- Path tracing de calitate foto la 30–60 fps. Path tracing e doar pentru cadre fixe (stil „Still”, în repaus).
- Oameni realiști. Capsulele și personajele low-poly rămân vizibil stilizate; un om foto-realist cere asset plătit sau captură reală (cu probleme de consimțământ și de likeness).
- Relumina o captură Gaussian splat. Splat-ul are lumina din momentul capturii; poate fi doar potrivit cromatic cu restul scenei.

## 2. Plan clasat (impact / efort / risc)

Legendă: (A) cod fără descărcări; (B) dependență npm; (C) asset CC0 de descărcat; (D) opțional plătit/AI. Dimensiunile sunt estimări, de confirmat pe pagina de descărcare înainte de adoptare.

### Pasul 1. IBL din HDRI real + tone mapping recalibrat (impact foarte mare)
- Schimbă: reflexii și lumină ambientală credibile pe mașină, gear metalic, sol și pereți; umbrele devin „de cer”, nu de spot.
- Ce: un HDRI CC0 1K sau 2K (equirect), trecut prin `PMREMGenerator`, pus în `scene.environment` (codul există deja pentru `roomLight`; se înlocuiește sursa). Fundalul rămâne separat (`scene.background`). Tone mapping: AgX sau păstrezi Neutral, dar recalibrezi expunerea per set (AgX desaturează).
- Sursă: Poly Haven (https://polyhaven.com, licență CC0, uz comercial liber). Candidați pentru stradă/oraș: Schadowplatz, Buikslotermeerplein (de previzualizat; etichetele nu confirmă ora de aur). Dimensiune estimată: 1K HDR/EXR câțiva MB; 2K mai mare. Pentru telefon: 1K sau UltraHDR JPG (addon `UltraHDRLoader`, verifică bug-ul raportat cu fundaluri în HDR-JPG).
- Efort: S–M (≈1–2 zile incl. reglaj per set). Cost telefon: mic (un PMREM la încărcare; decodul e singura parte costisitoare). Risc: mediul procedural al cerului nu se mai potrivește cu HDRI-ul pe seturile exterioare; trebuie aliniat soarele cu `environmentLighting`.
- Categorie: C (HDRI) + A (cod).

### Pasul 2. Umbre de contact și AO fals sub obiecte (impact mare, efort mic)
- Schimbă: picioarele presentatorului, trepiedul, mașina, mulțimea și băncile nu mai plutesc.
- Ce (A, fără descărcări): pete de umbră generate pe canvas (gradient radial blurat) ca decal/plan sub fiecare obiect; pentru colțurile podelei și pereților, o textură AO baked generată din cod. Varianta mai bună, `ContactShadows`, e din drei (R3F) – nu se aduce drei-ul; se portează ideea.
- Efort: S. Cost telefon: neglijabil. Risc: scăzut.
- Categorie: A.

### Pasul 3. Umbre moi și calitate per tier (impact mare, efort mic–mediu)
- Schimbă: marginile umbrelor, contrastul, „bloom” al umbrelor.
- Ce: VSM cu `blurSamples = 16` e costisitor și are artefacte de light bleeding. Propun: desktop = VSM sau PCSS (exemplu `webgl_shadowmap_pcss` din three); telefon = PCF cu raza micșorată și `blurSamples` 4–8. Verifică în release notes 0.187 dacă `PCFSoftShadowMap` e deprecat (cercetările nu au confirmat). Umbra de cheie rămâne singura cu cast shadow.
- Efort: S. Cost telefon: scade vizibil (blur-ul VSM e pe fiecare cadru). Risc: artefacte de bias; reglaj `bias`/`normalBias` per set.
- Categorie: A.

### Pasul 4. Materiale PBR reale pe suprafețe mari (impact mare, efort M)
- Schimbă: asfalt, beton, tencuială, lemn, cărămidă cu rugozitate și detaliu vizibil în loc de culori plate.
- Ce: `MeshPhysicalMaterial` cu albedo + normal + roughness; texturi KTX2 (ETC1S) sau WebP; 1K pe telefon, 2K pe desktop.
- Sursă: ambientCG (https://ambientcg.com), CC0. Seturi 1K JPG de ~2–6 MB pe set înainte de compresie (estimare). Lista: asphalt, concrete, plaster, wood planks, brick.
- Efort: M (încărcare, cache, fallback). Cost telefon: memorie texturi; 4–5 seturi 1K în KTX2 rămân sub ~10 MB. Risc: încărcarea întârzie prima randare (folosește culoarea plată ca placeholder).
- Categorie: C + B (`KTX2Loader` din addons; `basis_transcoder.wasm` în public/).

### Pasul 5. Ceață atmosferică și aer (impact mediu, efort trivial)
- Ce (A): `scene.fog` exponențial, culoare aliniată cu cerul; pe parc și stradă dă adâncime. Ajustează `far`/densitate per set.
- Cost telefon: zero. Risc: scăzut.
- Categorie: A.

### Pasul 6. Color grade, bloom, vignette, grain (impact mediu–mare, efort S–M)
- Ce: bloom la jumătate de rezoluție pentru felinare și reflexii pe mașină; vignette și grain subtil; grade ușor. Pe `full` prin `EffectComposer` + `UnrealBloomPass` + `OutputPass` (addons din three). Pe `reduced`: fără composer.
- Atenție: un composer pierde MSAA; folosește MSAA pe render target (`samples: 4`) sau SMAA.
- Efort: M. Cost telefon: mare dacă e pe toate dispozitivele; de aceea doar pe tier desktop. Risc: fallback compliat, sincronizare cu `reportDraw`.
- Categorie: B (addons din three, fără npm nou).

### Pasul 7. AO în spațiul ecran (impact mare pe desktop, efort S)
- Ce: N8AO (MIT, https://github.com/N8python/n8ao, npm `n8ao`). Verifică versiunea pentru three 0.187 și `pmndrs/postprocessing` (dependență). Pe telefon: oprit. Notă: SMAA după N8AO produce aliasing; folosește MSAA pe target.
- Efort: S–M. Cost telefon: prohibitiv pe telefon; desktop ok. Risc: dependență nouă; versiune incompatibilă.
- Categorie: B.

### Pasul 8. Decor 3D mai bun (impact mediu–mare, efort M–L)
- Ce: înlocuirea cutiilor cu modele scanate sau detaliate pentru bancă, mașină, mobilier de cafenea, trepied, trotuar.
- Surse: Poly Haven (modele CC0, format glTF/Blender; verifică fiecare model pentru mașină/bancă disponibilă), Kenney Retro Urban Kit (CC0, dar stil low-poly/early-3D; îi strică realismul, nu recomand pentru fotorealism).
- Efort: M–L. Cost telefon: măsurabil, fiecare model ≤ ~2 MB (meshopt). Risc: stil amestecat; trebuie păstrată coerența cu HDRI.
- Categorie: C (+ B: `MeshoptDecoder` pe `GLTFLoader`).

### Pasul 9. Personaje mai credibile (impact mediu, efort L)
- Ce: schelet skinned cu animații de mers, gesturi, în loc de capsule. Stilizat, nu fotorealist.
- Surse: Quaternius (CC0), Universal Animation Library (locomoție 8 direcții, jog, sprint; OBJ/FBX/glTF), Universal Base Characters (6 modele). Dimensiuni: de verificat (estimare: zeci de MB pentru pachetul de animații; personaj ≤ 3 MB după meshopt).
- Mixamo: NU recomand fără verificare; termenii nu sunt clari pentru SaaS.
- Ready Player Me: nu se folosește (serviciile au fost raportate ca închise în 2026, surse contradictorii).
- Efort: L. Cost telefon: crește cu numărul de personaje; mulțimea rămâne InstancedMesh, cu 2–3 clipuri baked în textură.
- Categorie: C + B (animații pentru skinned mesh din three).

### Pasul 10. Gaussian splat pentru un loc real (impact foarte mare în rezultat, efort L, risc mare)
- Ce: un fundal capturat real (stradă/parc) ca splat, cu prezentatorul, gear-ul și mulțimea ca mesh-uri three.
- Bibliotecă: Spark (https://github.com/sparkjsdev/spark), licență MIT (confirmată de un agregator; verifică fișierul LICENSE), compatibil three ≥ r180. Versiunea din cercetare e contradictorie (2.1.0 / 2.3.0 / 2.4.0), verifică pe npm. Formate: PLY, SPZ, SPLAT, KSPLAT.
- Alternativă: three.js `GaussianSplat` addon (fără dependență).
- Probleme: splat-urile nu proiectează umbre (soluție: spark-shadow, Spark 2.4 targeting, maturitate necunoscută; sau un shadow catcher proxy); nu se relumează; prezentatorul nu se potrivește cu lumina capturii. Dimensiune: 500k–1M splat-uri, 15–50 MB ca SPZ/SOG; cu SH band 0 se încarcă pe iOS.
- Surse de captură: NU am găsit un splat stradal cu licență CC0 verificată. Downtown Lublin (80.lv) are licență nespecificată – cere acordul autorului. Generare proprie: World Labs Marble (export SPZ/GLB doar pe plan plătit, de verificat).
- Efort: L. Cost telefon: mare (sortare, memorie); pe telefon doar un splat mic sau dezactivat. Risc: licență de date, confidențialitate (fețe, persoane, semne), mismatch de lumină.
- Categorie: B (Spark) + C (splat, licență de verificat) + D (Marble, dacă se plătește).

### Pasul 11. Path tracing pentru cadrul „Still” (impact vizual foarte mare pe cadre fixe, efort M)
- Ce: buton „Still” care randează cadrul camerei telefonului (9:16) cu `three-gpu-pathtracer` (gkjohnson, pe `three-mesh-bvh`), progresiv, doar în repaus, anulabil. Nu pentru vederile director sau plan.
- Licență: de verificat (probabil MIT). Telefon: nu live; desktop bun. Risc: consum GPU, timp de convergență de câteva secunde–minute.
- Categorie: B.

### Pasul 12. Gear și detalii materiale (impact mic–mediu, efort S)
- Ce: trepied, telefon, gimbal cu `MeshPhysicalMaterial` (clearcoat pe sticlă, anodizare, cauciuc cu roughness map). Nu există model CC0 de telefon/trepied găsit; rămâne procedural.
- Efort: S. Cost telefon: zero. Categorie: A.

### Pasul 13 (D). Fotorealism AI pe cadru (opțional, cost pe cadru)
- Ce: din cadrul randat, un model image-to-image cu control de adâncime produce un cadru foto-realist; layoutul rămâne.
- Constrângeri: modelele FLUX.1-dev și ControlNet-urile lor (XLabs, Jasper) sunt sub licență non-comercială; SD 3.5 are Stability Community Licence. Pentru SaaS: API comercial licențiat (ex. Black Forest Labs, cu preț de verificat).
- Costuri (surse secundare, nu oficiale, contradictorii): video Kling ~0,07–0,17 USD/s (fal.ai); un clip de 5 s ≈ 0,35–0,85 USD. Costul per imagine nu e verificat.
- Atenție: regula din memorie: nu cheltui credite AI fără cerere explicită; întreabă înainte de orice generare plătită.
- Efort: M. Cost telefon: zero (offline). Risc: non-determinism, fețe și lumină diferite de la o rulare la alta; cost recurent.

## 3. Niveluri de calitate (pe baza FrameQuality existent)

- `full` (desktop, GPU bun): HDRI 2K, PCSS/VSM blur normal, AO N8AO, bloom + grade, MSAA pe target, DPR ≤ 1.5, mulțime completă cu umbre.
- `reduced` (telefon sau fallback de frame-budget): HDRI 1K sau Ultra HDR, PCF cu `blurSamples` 4–8, fără AO, fără bloom, fără composer, DPR ≤ 1.5 (ideal 1.0 sub buget), mulțime fără umbre (deja așa), contact shadows A (ieftine).
- Redare la cerere rămâne (nu se schimbă).

## 4. Prima tranșă recomandată (cel mai mare salt, risc mic)

1. Pasul 1: HDRI CC0 1K pentru seturile exterioare și interioare + recalibrare tone mapping și expunere (cea mai mare diferență vizibilă).
2. Pasul 2: contact shadows generate în cod sub picioare, trepied, mașină.
3. Pasul 3: PCF pe `reduced`, VSM/PCSS pe `full`; `blurSamples` mic pe telefon.
4. Pasul 5: ceață per set.
5. Pasul 12: materiale gear.
6. Pasul 4 pe 2 seturi (asfalt stradă, lemn cafenea) cu ambientCG 1K KTX2, dacă timpul permite.

Descărcări pentru tranșa 1: 2–3 HDRI 1K (câțiva MB în total), 2–3 seturi ambientCG 1K (estimare ~10–15 MB înainte de KTX2). Dependențe npm: niciuna obligatorie (KTX2Loader și addonurile din three sunt deja în pachet).

Ce NU intră în tranșa 1: splat-uri, AI, path tracing, personaje noi, N8AO (doar după ce tranșa 1 e măsurată pe desktop).

## 5. Verificare

- Pe telefon real (mediu, Android) și iPhone: măsoară cu `frame-budget` și DPR, nu doar pe desktop. Nu am date de benchmark pe telefon din cercetare.
- Verificări tehnice: typecheck (`frontend/node_modules` TypeScript 6, `tsc -b`), teste existente `frontend/tests/*` pentru studio/light presets, plus un test nou pentru selecția de calitate per tier dacă se adaugă logică.
- Stare: la Fast Refresh nu schimbi starea componentelor de studio; nu aplică schimbările de încărcare a HDRI fără un fallback.
- Notă: memoria proiectului cere să nu faci teste de browser și rezumate; verificarea vizuală rămâne a proprietarului.

## 6. Ce nu am verificat (rămâne deschis)

- Licența Spark (MIT susținută de un agregator), spark-shadow, Gaussian Splat Lite (Apache 2.0 declarat), `three-gpu-pathtracer` și Rayzee (licență necunoscută), N8AO (MIT declarat, versiune pentru 0.187 neconfirmată).
- Afirmația că three r186 are splat nativ (o singură sursă secundară, neconfirmată).
- Dimensiuni exacte ale fișierelor Poly Haven, Quaternius, ambientCG, Kenney – toate sunt estimări.
- Cifre de performanță: nicio cifră măsurată pe telefon; GTAO/N8AO costuri (0,4–0,8 ms pe desktop) sunt de la un forumist.
- Ready Player Me: data închiderii este contradictorie în surse.
- Mixamo: termenii pentru SaaS nu sunt confirmați.
- Costuri AI: prețuri de la agregatori, nu oficiale.
- Nu am citit `createRoomLight` și `studio-character.ts` în detaliu; baseline-ul de mai sus se bazează pe grep-ul și citirea parțială a rendererului.

## 7. Surse (cele verificate sau citate în cercetare)

- Poly Haven licență: https://polyhaven.com/license ; https://polyhaven.com/faq
- ambientCG: https://ambientcg.com
- Kenney: https://kenney.nl ; https://kenney-assets.itch.io/retro-urban-kit
- Quaternius: https://quaternius.com/packs/universalanimationlibrary.html ; https://quaternius.com/packs/universalbasecharacters.html
- three.js: UltraHDRLoader https://threejs.org/docs/pages/UltraHDRLoader.html ; KTX2Loader https://threejs.org/docs/pages/KTX2Loader.html ; PMREMGenerator https://threejs.org/docs/pages/PMREMGenerator.html
- Spark: https://github.com/sparkjsdev/spark ; Spark 2.0: https://worldlabs.ai/blog/spark-2.0
- N8AO: https://github.com/N8python/n8ao
- three-gpu-pathtracer: https://github.com/gkjohnson/three-gpu-pathtracer
- Performanță mobil (forum, orientativ): https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775
- PCSS: https://discourse.threejs.org/t/new-realistic-pcss-soft-shadow-implementation-react-vanilla/48579
- Splat demo (fără licență declarată, nu copiez assets): https://discourse.threejs.org/t/two-gunpla-scanned-as-3d-gaussian-splats-relit-inside-a-three-js-city/94407
- Mixamo, Ready Player Me, Avatar SDK: pagini de terți, neconfirmate (vezi secțiunea 6).

## 8. Note pentru proprietar

- Nu am verificat conturile de X/Twitter (căutarea nu a returnat postări); tot ce e de pe X rămâne neverificat.
- Nicio descărcare nu a fost făcută în repo.
- Conform AGENTS.md, proiectul cere ticket Notion pentru sarcini noi; această rulare a fost doar cercetare și document, deci nu am creat ticket. Spune dacă vrei unul.

## 9. Locații fotografiate în coach (etapa 8-places, versiunea 2)

Ce face:

- `frontend/src/lib/coach-place.ts` (pur, testat în `tests/coach-place.test.mjs`) alege fotografia după locul de filmare, ora, vremea și cer. Încearcă orele în ordine, apoi seturile locului în ordine, apoi ordinea din catalog. Zăpada apare doar sub cer de zăpadă. Ora albastră are fotografii proprii; altfel răcește o fotografie de seară. Ora de aur adaugă o lumină caldă din spate (`rim`), iar ora albastră una rece.
- Fiecare loc are o fotografie HDR de 1k (`files.light`) pentru lumina de mediu (PMREM) și estimarea soarelui, plus fotografia afișată: JPG tonemapat de Poly Haven, 4096×2048 pe desktop și 2048×1024 pe ecrane tactile (`placeFiles`). Fotografia se desenează cu `GroundedSkybox` fără tone mapping, cu culoarea „mood × `picture_tint` × `picture_gain`”. Expunerea randării afectează doar oamenii și echipamentul.
- `view_deg` este direcția din spatele persoanei în camera de filmare; `director_deg` este direcția vederii de regizor, aleasă astfel încât obiectele apropiate din fotografie să nu se întindă pe sol. `crowd_reach_m` ține mulțimea aproape de set. Umbrele folosesc un soare de cel puțin 28°.
- Locuri noi: plajă, acoperiș, stație de metrou, parc noaptea și cu zăpadă, piață cu zăpadă noaptea, stradă la ora albastră și la apus. 27 de locuri, ~88 MB în `public/coach/places/`, toate CC0 de la Poly Haven (vezi `CREDITS.md`).

Parametri per loc (`public/coach/places/places.json`; exp = expunere, env = lumina fotografiei, cheie = intensitate@înălțime):

| Loc | Set | Ore | exp | env | cheie | vedere | regizor | altele |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| piazza_bologni | street_day | day | 0,9 | 0,75 | 1,8@45° | 215° | 190° | – |
| charolettenbrunn_park | park_day_clear | day | 0,95 | 0,75 | 2@74° | 0° | 300° | mulțime ≤ 5 m |
| sunny_vondelpark | park_golden_evening | golden_morning, golden_evening | 0,95 | 0,55 | 1,6@14° | 250° | 275° | – |
| greenwich_park_03 | park_overcast | day | 1 | 0,9 | – | 200° | 250° | – |
| buikslotermeerplein | street_day | day | 0,95 | 0,7 | 1,8@45° | 75° | – | – |
| hansaplatz | street_night | night | 0,9 | 0,35 | 1,2@55° | 200° | 240° | câștig 0,72, nuanță #c9d4ff |
| cobblestone_street_night | street_night | night | 0,8 | 0,2 | 1,1@55° | 150° | 160° | câștig 0,7, nuanță #c9d4ff |
| lythwood_room | home_room | day | 0,88 | 0,7 | 0,8@20° | 165° | 95° | rază 4,2 m |
| poly_haven_studio | office | indoor | 0,95 | 0,75 | 1@25° | 100° | 150° | rază 4,5 m |
| comfy_cafe | shop_cafe_interior | indoor | 1 | 0,7 | 0,8@50° | 310° | 225° | rază 5,5 m |
| ballroom | event_venue | indoor | 1 | 1 | 0,8@55° | 235° | – | rază 6 m |
| immenstadter_horn | mountain | day | 0,95 | 0,75 | 2@63° | 320° | – | – |
| yaris_interior_garage | car_parked | day, indoor | 0,8 | 0,6 | – | 30° | – | – |
| cobblestone_parish_road | street_day | day | 0,95 | 0,9 | – | 205° | 230° | mulțime ≤ 4,5 m |
| palermo_square | street_day | golden_evening, golden_morning | 0,95 | 0,65 | 1,6@12° | 20° | 160° | – |
| twilight_sunset | street_day | blue_hour | 0,9 | 0,45 | – | 195° | 255° | câștig 0,9, nuanță #b7c6f2 |
| blaubeuren_church_square | street_snow_night | night | 0,72 | 0,18 | 1,2@50° | 195° | 140° | câștig 0,68, nuanță #dfe4ff |
| blaubeuren_night | park_night | night | 0,78 | 0,07 | 1,6@50° | 195° | 130° | câștig 0,5, nuanță #a8b8ff |
| snowy_park_01 | park_snow | day | 0,6 | 0,55 | – | 215° | 150° | – |
| spiaggia_di_mondello | beach | day | 0,8 | 0,75 | 1,5@55° | 70° | 300° | – |
| umhlanga_sunrise | beach | golden_morning, golden_evening | 0,92 | 0,6 | 1,4@6° | 215° | 170° | – |
| fish_hoek_beach | beach | day, blue_hour | 0,85 | 0,9 | – | 255° | 190° | – |
| homecoming_center_rooftop | rooftop | day | 0,9 | 0,75 | 2@60° | 75° | 315° | – |
| hotel_rooftop_balcony | rooftop | day | 0,95 | 0,8 | – | 290° | 180° | – |
| sunset_jhbcentral | rooftop | golden_evening, golden_morning | 1 | 0,6 | 1@8° | 150° | 20° | nuanță #ffeedd |
| rooftop_night | rooftop | blue_hour, night | 0,55 | 0,25 | 0,9@30° | 300° | 180° | câștig 0,66, nuanță #c3cdff |
| metro_noord | transport_station | indoor, day, night | 1 | 0,8 | 0,6@70° | 160° | 150° | rază 9 m, câștig 0,9 |

Verificare (2026-12-06): `tsc -b` fără erori; `node --test tests/*.test.mjs` 789 teste, 784 trecute, 0 eșuate, 5 sărite; React Doctor `--scope changed` fără probleme. Toate cele 9 scenarii demo, capturate pe desktop și telefon în vederile regizor și cameră (148 de capturi, API simulat, date sintetice), au fost verificate vizual și apoi șterse.

Rămâne deschis:

- Mașina este încă un model desenat simplu, nu o fotografie.
- Mulțimea este din figuri simple, vizibil mai puțin reale decât fotografiile.
- Solul foarte apropiat (nisip, pavaj) apare mărit în vederea de regizor, pentru că partea de jos a fotografiilor are rezoluție mică.
- Pe homecoming_center_rooftop persoana stă pe iarbă în fața balustradei din fotografie.
- `cobblestone_street_night` nu este ales de demo-uri, pentru că hansaplatz este primul în catalog.
- Ballroom, immenstadter_horn și buikslotermeerplein nu au încă `director_deg`.
