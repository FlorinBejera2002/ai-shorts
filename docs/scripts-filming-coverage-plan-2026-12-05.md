# Plan: acoperirea filmărilor reale în Scenarii (locație, lumină, cameraman, sunet, persoane)

## 0. Principiu de bază
- Modelul propune tokenuri din enumuri fixe și, pentru mișcare, un preset cu parametri limitați. Nu scrie coordonate, ore, permise, mulțimi sau mărci.
- Aplicația validează, calculează (soarele, permisiunile, checklisturile, zonele de siguranță) și randează.
- Scripturile vechi rămân valide: lipsa câmpurilor noi înseamnă studio interior, un prezentator, trepied, sunet live, fără permise. Randarea actuală nu se schimbă.
- Textul din UI este doar titlu (fără paragrafe), paleta aplicației, negru ca primar.

## 1. Ce acoperim (matrice)

Locație (v1): acasă/interior privat, birou, magazin/salon/cafenea (interior public), mașină parcată, stradă, parc, plajă, munte/traseu, rooftop/balcon, transport public (v2), eveniment/piață (v2).

Lumină (v1): soare direct, zi înnorată, umbră deschisă, auriu (dimineață/seară), ora albastră, noapte stradă (lămpi), noapte întuneric (kit), interior fereastră, interior artificial, mixt.

Mișcare (v1): trepied, mână liberă, gimbal, mers cu creatorul (walk and talk), selfie/braț, cameră cu un ajutor (push-in, pull-out, travelling lateral, urmărire din spate), slider, cameră cu doi ajutori (predare), POV pe piept (cameră de acțiune), mașină parcată cu pasager. Drona este amânată.

Sunet (v1): microfon telefon, lavalier cablat, lavalier wireless, shotgun, paravânt; capturare live, live backup, voice-over, ADR (refacere replici), doar muzică.

Persoane (v1): 1 prezentator; trecători incidentali (fără consimțământ special); persoane prezentate (necesită consimțământ); minori (doar cu declarație și acord de tutore). Doi prezentatori pe scenă: v2.

## 2. Model de date unificat

### 2.1 Bloc `production` la nivel de script (creat și editat de client, în snapshot jsonb)
- `schema_version`: 2 (lipsă = 1, legacy).
- `date`: AAAA-LL-ZZ (opțional; fără ea nu se calculează soarele).
- `city_id`: din listă fixă (fără GPS, pentru confidențialitate). Fus orar implicit Europe/Bucharest.
- `sky`: clear | partly_cloudy | overcast | rain | fog | snow | unknown (implicit unknown; se alege manual).
- `locations[]`: { id, label (opțional, text liber), place, public (bool), permit_status: none_needed | unknown | requested | granted (implicit unknown pentru exterior/public), noise: quiet | moderate | loud, crowd: none | few | busy }.
  - `place`: studio | home | office | shop_interior | car_parked | public_transport | street | park | beach | mountain | rooftop | event_venue.
- `talent_count`: 1 (v1; 2 cu avertisment de v2).
- `talent_minor`: bool (declarat, nu dedus). Dacă este true și locația este publică, programarea cere acord de tutore.
- `equipment`: { device (existent), gimbal, tripod, mic: [phone_internal | lav_wired | lav_wireless | shotgun | boom], windscreen, nd_filters, light_kit, power_bank, spare_battery }.
- `operators_available`: { solo, helper_count: 0 | 1 | 2 }.

### 2.2 Bloc `shoot` la nivel de scenă (propus de model, normalizat în normalize.go)
- `location_id`: trebuie să existe în `locations[]`; altfel se folosește prima locație.
- `time_of_day`: indoor | day | golden_morning | golden_evening | blue_hour | night (implicit indoor pentru studio, day pentru exterior).
- `light`: { source: kit | window | sun_direct | sky_overcast | sky_open_shade | golden | blue | night_street | night_practical | mixed, exposure: expose_face | expose_sky | balanced | night_lock } (implicit derivat din time_of_day + sky + place).
  - Valorile vechi (`soft_key_left`, `window_right`, `dramatic_backlight`, `flat_daylight`, `product_softbox`) se mapează la kit/window/kit/overcast/kit și rămân citibile.
  - Direcția soarelui față de cameră (`sun_relation`: front | side_left | side_right | back | not_visible) este calculată de client, nu de model.
- `motion`: { version: 1, preset (din catalogul din secțiunea 5), params { distance_m, duration_s, side, angle_deg }, rig: tripod | handheld | gimbal | selfie_stick | slider | chest_mount | car_mount | fixed_stand, operator: { kind: none | self | helper | two_helpers, count: 0-2 }, lens (aceeași listă ca phoneLens existent: auto | front | 0.5x | 1x | 2x | tele), stabilisation: none | eis | gimbal | mechanical }.
  - `keyframes` există doar pentru preset = custom și trece validarea.
- `audio`: { capture: live_sync | live_backup | voice_over | adr_pickup | music_only, mic (ca la equipment), wind: none | low | high, noise: quiet | ambient | busy }.
- `subjects`: { count: 1 | 2, bystanders: none | incidental | featured, minor_present: bool }.
- `coverage`: establishing | main | insert | detail | reaction | cutaway.
- `hazards[]`: traffic | water | height | heat | cold | low_light | animals | none.
- `wardrobe_id` (opțional, continuitate între scene).
- `duration_seconds`: rămâne întreg pentru scenele vechi; pentru scenele cu `motion` se permite un zecimal (0.1 s, între 1 și 12 s).

### 2.3 Câmpuri derivate (doar server, niciodată din model)
- `requires_permit`: exterior sau public, cu `permit_status` diferit de `granted` și cu echipament (trepied, lumini, echipă).
- `requires_release`: `bystanders` featured, `talent_minor`, sau logo/brand vizibil.
- `low_light`: night/blue_hour fără `light_kit` sau practic.
- `bystander_risk`: crowd busy sau public.

### 2.4 Compatibilitate și validare
- Fără `production` și fără `shoot`: studio, un prezentator, trepied, sunet live. Randarea legacy rămâne identică (test de regresie).
- Snapshot-ul nu se rescrie la încărcare; normalizarea se face la citire și se salvează doar la următoarea modificare a utilizatorului.
- Enumurile necunoscute se înlocuiesc cu valoarea implicită și se numără în `warnings` din răspuns (fără text în UI).
- Reguli încrucișate (backend și oglindă în frontend):
  - locație studio/home/office: sursa de lumină nu poate fi sun_direct, golden, blue, night_street (se rescrie, cu motiv);
  - car_parked: fără preset de conducător; fără mișcare de mers; fără sursă de noapte;
  - presetele de mers cer operator cu count ≥ 1 sau preset de solo;
  - featured sau crowd busy: fără selfie;
  - minor_present + public: programare blocată până la acord de tutore;
  - viteză, lungime de traseu (≤ 6 m), înălțime și viteză de pan limitate pe rig (vezi 5.3);
  - permit_status unknown în exterior: programat ultimul și marcat "permis necunoscut", nu blocat tăcut.
- Corecții necesare în faza 1: `lighting`, `voice_emotion`, `style`, `language`, `camera_movement_type` nu sunt validate azi; `lens_mm` este fixat la 35/50/70 în backend, în timp ce frontend-ul are 10–135 mm (se aliniază lista).

### 2.5 Armonizarea enumurilor (înlocuiește variantele contradictorii din planurile de lucru)
- Ora zilei: un singur enum (time_of_day) din secțiunea 2.2.
- Operator: `shoot.motion.operator` (kind + count). `camera_operator` și `operator` din planurile vechi se elimină.
- Microfon: un singur enum (mic din equipment și audio), nu `built_in`, `lav`, `lavalier`.
- Persoane prezentate: `subjects.bystanders` (nu `crowd` cu patru valori).
- Permise: `permit_status` pe locație + `requires_permit` derivat (nu `permitNeeded` și `permit_flag` separate).
- Lentilă: enumul existent phoneLens. `fixed` nu se mai folosește.
- Traseu: un singur model, cel cu `motion` (camera și subiect în metri, același ceas), nu `camera_path` cu `{t, x_m, z_m, yaw, height}`.

## 3. Generarea scenariului

### 3.1 Pasul de brief (înainte de generare, script-brief.tsx)
- Locații: carduri cu titlu, adăugare până la 4.
- Ora zilei: rând de cipuri (zi, auriu dimineața, auriu seara, ora albastră, noapte, interior).
- Cer: cipuri (senin, parțial noros, înnorat, ploaie, ceață, zăpadă), afișat doar dacă este ales ora zilei.
- Echipă și echipament: cipuri (solo, cu un ajutor, cu doi ajutori; gimbal, trepied, lavalier).
- Comutator "public" pe locație. Dacă este pornit, apare o singură listă de verificare cu titluri (de exemplu "Permisiune de la proprietar", "Acord pentru persoanele prezentate").
- Valorile implicite sunt ultimele folosite.

### 3.2 Ce primește modelul
- Doar tokenuri: place pentru fiecare locație, time_of_day disponibil, sky, operatorii disponibili, mic disponibil, talent_count, talent_minor (da/nu), bystanders permise (da/nu), hazards permise.
- Nu se trimit: adrese, coordonate, data exactă, orașul, numele persoanelor, bugete.

### 3.3 Prompt (backend/internal/scripts/prompts/script.txt)
- Se injectează doar presetele și tokenurile permise pentru setup-ul respectiv.
- Reguli:
  - nu inventa mulțimi, trecători, mărci, minori, vehicule, drone, persoane prezentate, dacă nu sunt declarate;
  - fără scene pe drum, în trafic, lângă apă, la înălțime sau pe șantier;
  - nu scrie scene în care creatorul conduce;
  - lumina auriu sau albastru doar dacă time_of_day o cere;
  - camera rămâne statică implicit; mișcarea doar dacă operatorul există;
  - fiecare locație primește un cadru de stabilire și un insert înaintea primei scene cu dialog;
  - dialog scurt în exterior (zgomot și vânt);
  - b-roll-ul folosește doar location_id-uri declarate;
  - ieșirea este preset-ul de mișcare (nu coordonate), iar camera_movement_type al modelului este ignorat pentru scenele cu motion.

### 3.4 Normalizare și teste
- Allowlist pentru fiecare enum; valori necunoscute înlocuite cu implicitul și numărate.
- Derivarea câmpurilor din 2.3 se face întotdeauna pe server.
- Teste Go (table tests) în backend/internal/scripts: enum fallback, reguli încrucișate, clamp, mapare legacy, lentila aliniată, custom fără keyframes respinse.
- Teste de generare: doar fixturi JSON, fără apel la endpoint. Creditele rămân 0.

## 4. Lumina (natural, noapte, kit, continuitate)

### 4.1 Soarele
- Funcție pură `frontend/src/lib/sun-position.ts` (NOAA/Meeus). Intrare: oraș, dată, fus. Ieșire: altitudine, azimut, răsărit, apus, fereastra auriu și fereastra albastră.
- Convenții (de documentat în cod): auriu între -4° și +6°; ora albastră între -6° și -4°; noapte sub -6°.
- Calculul rulează doar pe client. Serverul nu calculează soarele.
- Se afișează ca titlu, de exemplu "Auriu 18:40–19:15". Ora nu este un paragraf.
- Test cu valori de referință pentru București, calculate offline cu un calculator independent (nu cu AI).
- Azimutul se schimbă rapid la răsărit și apus; de aceea grupările din ziua de filmare au toleranțe (secțiunea 8).

### 4.2 Lumini pe ora zilei (valori de planificare, nu măsurători)
- Soare sus, dur: 5200–5600 K; ND dacă este foarte luminos; expunere pe față.
- Soare mediu: 4500–5200 K.
- Auriu: 2500–4000 K, umbre lungi; subexpune cu 1/3–2/3 EV pentru a proteja zonele luminoase; reflector auriu pentru față.
- Zi înnorată: 6500–7000 K, lumină moale, fără umbră; contrast mai mic.
- Umbră deschisă: 7000–8000 K, dominantă albastră; balans manual.
- Ora albastră: 7500–10000 K; trepied sau stabilizator; ISO mai mare.
- Noapte stradă: sodiu 2000–2200 K sau LED 3000–5000 K; balans manual (nu auto); blocare expunere; telefon doar 1x; avertisment "Lumină slabă".
- Noapte întuneric: nu se planifică fără kit cu LED difuzat; scene scurte.
- Mixt (LED și fereastră): fie un gel de corecție, fie o singură sursă dominantă.
- Obturator: regula de 180° (aproximativ 1/(2 × fps)); la 25 fps 1/50, la 30 fps 1/60; sub lumină artificială în 50 Hz, 1/50 sau 1/100 ca să nu apară pâlpâire.
- Pentru fiecare preset se păstrează un singur tabel (`frontend/src/lib/light-presets.ts`) cu test de snapshot.

### 4.3 Geometrie și avertismente
- Soarele aproape de axa lentilei (sub 20°): avertisment "Soarele în cadru", sugestie umbră sau paravan.
- Soare din spate: "Expune pentru față" și sugestie reflector sau lumină de telefon.
- Scena de lumină dură de amiază: "Umbră sau înnorat" (recomandă shift la înnorat).
- Nor care trece: blocare expunere, ND sau alegere preset înnorat.

### 4.4 Kit (planificare, nu proceduri)
- Exterior soare: reflector 5-in-1, paravan, ND, parasolar.
- Exterior înnorat: reflector, panou LED opțional.
- Auriu: reflector auriu, ND dacă este necesar.
- Noapte stradă: panou LED 5600 K sau bicolor, lampă clip, trepied, baterie de rezervă.
- Fereastră: reflector, steag negru.
- Kiturile apar în `equipment_suggestions` (acum stocat, dar neafișat) și în 3D.

### 4.5 Randare (coach 3D, vezi secțiunea 7)
- Studio și interior: calea actuală (neschimbată).
- Exterior: cerul procedural (addon Sky din three.js), DirectionalLight pentru soare cu culoare din Kelvin, HemisphereLight pentru cerul de umplere.
- Înnorat: lumină mare, fără umbre direcționale.
- Noapte: lumină ambientală aproape zero, cel mult 4 PointLight, emisive pentru lămpi; zgomot și granulație în vederea camerei.

## 5. Mișcarea camerei și cameramanul

### 5.1 Patru concepte separate
1. Rig (suportul fizic): trepied, mână liberă, gimbal, selfie, slider, POV, mașină parcată, suport fix.
2. Operator (cine mișcă): nimeni, creatorul, un ajutor, doi ajutori cu predare.
3. Traseul camerei: keyframe-uri în timp.
4. Traseul subiectului: pozițiile și reperele creatorului pe același ceas.

Mărturie tehnică: în codul actual `track` mută subiectul, nu camera; în model se corectează, `helper_side_track` mută camera.

### 5.2 Catalog de presete (v1, ~17, un singur fișier JSON partajat, oglindit în TS și Go)
- Solo: static_tripod; subject_walk_fixed_camera (trepied fix, creatorul merge 2–4 m); walk_selfie (braț sau față frontală, mers ≤ 0,9 m/s); handheld_stand_drift.
- Un ajutor: helper_push_in, helper_pull_out (1,5–3 m, 3–6 s); helper_side_track (2–3 m); helper_follow_behind (2,5–3 m); helper_lead (marcat cu avertisment: spotter, ≥ 4 m liberi, interzis pe trepte și bordură; doar în spații private, decizie de mai jos); helper_orbit (60–180°, rază 2–3 m); tripod_pan și tripod_tilt (15–30°); lens_zoom (doar optic, fără zoom digital); slider_dolly (0,05–0,3 m/s); chest_pov_walk (cameră de acțiune, 2 m).
- Doi ajutori: handoff (două preluări unite în montaj, cu punct de tăiere marcat).
- Specifice: whip_pan (doar gimbal sau cameră de acțiune, ≤ 200°/s, implicit dezactivat); car_parked_passenger (mașină parcată, fără conducător).
- Drona (drone_reveal): amânată (secțiunea 6).
- custom: doar cu keyframe-uri care trec validarea; doar pentru utilizatori avansați.

### 5.3 Limite pe rig (validate în backend și oglindite în frontend)
- Trepied: viteză 0; pan ≤ 30°/s, tilt ≤ 20°/s.
- Mână liberă: mers ≤ 1,0 m/s; balans 2 cm, rotire 1,5°.
- Gimbal: mers ≤ 1,5 m/s; pan ≤ 60°/s; verificare sarcină utilă pentru cameră.
- Selfie: braț ≤ 0,8 m; mers ≤ 0,9 m/s.
- Slider: 0,8–1,2 m, 0,05–0,3 m/s, bază plană.
- POV pe piept: înălțime 1,2–1,5 m, mers ≤ 1,2 m/s, fără pan brusc.
- Pan de telefon peste 120°/s: avertisment rolling shutter.
- Lungime traseu ≤ 6 m; durată 1–12 s; viteză validată între 0,8 și 1,6 m/s pentru walking.
- La eșec: static_tripod și motiv afișat ca titlu ("Nu se potrivește cu acest echipament").

### 5.4 Expandare și sincronizare
- `frontend/src/lib/motion-presets.ts`: preset + parametri → keyframe-uri (t în pas de 0,1 s; cameră x, z, înălțime, yaw, pitch; subiect x, z, orientare, poziție). Interpolare ease-in-out.
- Pe același ceas: beat-uri ale subiectului ("1,2 s întoarce-te spre cameră") apar în coach.
- Verificare de cadru la fiecare keyframe: centrul subiectului în ±8% din lățime; capul în primii 15% din cadrul 9:16; marjă 10% dacă EIS este activ.
- Lentila rămâne fixă per take; se schimbă doar lens_zoom.

### 5.5 Jitter și operator
- Trepied 0; mână liberă 1–2 cm și 0,5–1,5°; bobbing la mers 2–4 cm la ~2 Hz; gimbal 0,2–0,5 cm.
- Zgomot determinist (seed per scenă), ca redarea să se repete.
- Operatorul apare ca o capsulă etichetată, vizibilă în Studio și Plan, ascunsă în Camera.
- Operatorul în cadru: avertisment de validare (trebuie decupat sau tăiat).
- Mersul subiectului: deplasare procedurală cu bobbing (fallback) până la decizia privind clipul licențiat.

### 5.6 Coach
- Plan (de sus): traseu cu marcaje A, B, C, obstacole, subiect, operator; repere la 0,5 s.
- Pași (titluri): "1 · Pornește de la marcajul A", "2 · Mergi la B în 3,0 s".
- Viteza în m/s, ca valoare simplă.
- Vedere camera: dreptunghi zona sigură 9:16 și ghidaj pentru spațiul de deasupra capului.
- Măsurători: distanță cameră–subiect la fiecare keyframe (studio-measures).

## 6. Locații publice, exterior, legal și siguranță

### 6.1 Reguli de locație (disponibilitatea planurilor)
- walk_in, over_shoulder, follow: doar exterior sau spațiu mare (≥ 6 m). Nu în mașină, transport public, salon.
- low: suprafață stabilă; nu în mașină.
- overhead, product, hands: nevoie de masă sau suprafață; nu pe stradă sau plajă dacă nu există suprafață.
- selfie: nu în mașină în mișcare; dezactivat la mulțime sau persoane prezentate.
- detail: sigur în piețe, magazine, natură.
- Interiorul public (magazine, cafenele): permisiune de la proprietar întotdeauna.

### 6.2 Verificări legale (de confirmat cu un avocat român înainte de textul din UI)
- Date personale: persoanele identificabile în video sunt date cu caracter personal (GDPR, Regulamentul (UE) 2016/679, art. 4(1)); baza legală (art. 6); Legea 190/2018; autoritatea ANSPDCP.
- Imaginea persoanei: Codul civil, Legea 287/2009 (drepturi personale). Consimțământ la publicare comercială; excepții pentru interes public. Fără referințe la articole în UI.
- Minori: acord de tutore; blocare la programare în locații publice fără acord.
- Autorizație municipală (primărie) pentru trepied, lumini, echipe pe trotuar, în parc, în zonă pietonală; taxele diferă. Mall-uri, gări, muzee și operatorii de transport au reguli proprii.
- Drone: Regulamentele UE 2019/947 și 2019/945; autoritatea română este AACR (Autoritatea Aeronautică Civilă Română), iar zonele de zbor și aprobările se verifică înainte de orice text. În v1, drona este indisponibilă, iar coach-ul spune asta.
- Trafic: OUG 195/2002, fără telefon în mână la volan; fără preset de conducător; fără filmare în banda de circulație.
- Muzică: licență sau bibliotecă fără drepturi de autor.
- Logo și mărci: marcaj de avertisment, implicit fără logo în miniaturi.
- Proprietate privată: permisiune scrisă.
- Poziția produsului: aplicația semnalează, creatorul confirmă; nu afirmă legalitatea. Pas de verificare vizibil pentru presetele cu risc juridic.

### 6.3 Siguranță (un rând "verifică înainte de filmare" pentru fiecare pericol)
- Mers: trepte, bordură, obstacole. Mers înapoi doar cu spotter și ≥ 4 m liberi.
- Vânt: paravânt; amânare la rafale.
- Căldură și frig: telefonul se supraîncălzește; păstrarea la umbră; verificarea spațiului de stocare.
- Ploaie: fără pretenție de rezistență la apă; sfat de husă, fără cod IP.
- Apă și înălțime: nu se generează scene.
- Mulțime: se așteaptă o cale liberă (clean plate); dacă persoana este identificabilă, refacere sau blur în montaj.

### 6.4 Vreme
- Alegere manuală a cerului (sky).
- Prognoza automată doar după verificarea licenței (termenii Open-Meteo); niciodată blocantă.

### 6.5 Sunet în exterior
- Mers sau mulțime: lavalier wireless obligatoriu.
- Vânt: paravânt; vânt ridicat cu dialog: voice-over în loc să fie făcut live.
- Live backup: telefon în paralel la orice scenă cu dialog.
- Lista ADR: replici eșuate, cu ID scenă și textul replicii.
- Coach: bandă de stare audio (microfon, vânt, zgomot) cu trei stări, fără formă de undă.
- speechSynthesis rămâne doar pentru previzualizare.

## 7. Coach 3D (vizualul)

### 7.1 Medii
- studio: neschimbat.
- home/office: cameră simplă.
- outdoor: sol, cer, soare.
- night_street: întuneric cu lămpi.
- car_parked: ferestre și bord (fără șofer).
- public_interior: rafturi și tejghea.
- Fiecare kit se încarcă lazy (import dinamic), sub 150 KB gzip.

### 7.2 Controale (v1)
- Cipuri pentru ora zilei, cu fereastra calculată afișată ca titlu.
- Comutator soare: față, lateral, spate (relativ la yaw-ul camerei).
- Indicator de expunere (titlu): "Expune pentru față", "Lumină slabă".
- Scrubber continuu de timp: v2.

### 7.3 Mulțime și persoane
- InstancedMesh cu cel mult 60 de figuri neutre, fără fețe identificabile.
- Persoanele prezentate: siluete în Camera.
- busy sau crowd adaugă un rând în checklist.
- Prezentator al doilea: capsulă neutră (faza 6).

### 7.4 Performanță
- Randare la cerere (doar la redare sau interacțiune); DPR max 1,5 pe mobil.
- Maximum 1 soare, 1 hemisferă, 4 lumini punctiforme; umbră 1024 implicit.
- Fallback: fără WebGL, vedere 2D existentă; FPS scăzut → fără mulțime, umbre sau ploaie; mișcare redusă → poziții statice.

### 7.5 Verificare
- Teste pentru funcțiile pure (sun-position, light-presets, motion-presets, safe zone).
- Pentru layout: DOM identic și starea barei laterale păstrată la schimbarea vederii (AGENTS.md); Fast Refresh păstrează starea.
- Capturi Playwright pe fixturi sintetice pentru fiecare mediu și oră a zilei (fără cont real, fără credite AI).

## 8. Ziua de filmare

### 8.1 Grupare
- `setupKey` = device | lens | rig | operator | preset | params | place | time_of_day.
- Scenele indoor păstrează cheia veche (test de regresie).
- Scenele cu aceeași setare și aceeași locație formează un singur set-up, chiar dacă sunt din scene diferite.

### 8.2 Ordine
- După locație, apoi după fereastra de lumină (auriu primul în fereastră).
- Dacă o scenă cere auriu sau noapte și nu încape în fereastra alesei date: titlu "Fereastra auriu: 18:40–19:15, nu încape în această zi".
- Pauză de 15 min la schimbarea locației; noaptea ultima.
- Ploaia nu mută automat: recomandare "Mută pe ziua 2" ca acțiune manuală.

### 8.3 Carte de set-up per take (titluri)
- Rig, operator, obiectiv, marcaje de bandă, durată, pași, "Ajutor necesar" dacă operatorii ≥ 1.
- Take de repetiție (neSalvat), apoi înregistrarea; take de rezervă cu varianta statică a aceleiași scene.

### 8.4 Checklist pe zi (titluri)
- Din câmpurile existente (equipment_suggestions și filming_tips, stocate dar neafișate; se randează din faza 1).
- Din derivate: permisiune municipală, acord persoane, minor, baterie (durată × 1,5), stocare (estimare după rezoluție, fps și bitrate), microfon și paravânt, lumină și ND, vânt, vreme, siguranță (hazards), greutate trepied.

### 8.5 Verificări după încărcare
- Durata față de plan ±1 s; orientare față de format; rezoluție; nivel audio (liniște); cadre negre.
- Eșec: titlu și buton "Refă filmarea"; fără paragraf.

### 8.6 Eliberări (release tracker)
- Stare per persoană: lipsă, semnat, nu este necesar.
- Ziua nu poate fi marcată terminată cu eliberare lipsă.

### 8.7 Metadate pe take
- place, time_of_day, operator, bystanders, lens, rig, stocate în metadatele proiectului de povestire (story project), pentru filtrare ulterioară.
- Programul zilei se stochează în snapshot (script_versions.snapshot), fără migrare SQL.
- Fluxul de încărcare și garda de părăsire rămân neschimbate.

## 9. Etape de livrare (fiecare etapă este livrabilă; prima aduce cea mai mare valoare cu cel mai mic risc)

Etapa 1: Checklist și marcaj exterior, fără schimbare de schemă.
- Utilizatorul vede: randarea checklistului din equipment_suggestions și filming_tips; un comutator "Filmez afară sau în loc public" în setup (client-owned), care adaugă titlurile de checklist (permisiune, acord persoane, vreme, sunet).
- Verificare: teste pentru generarea checklistului; regresie studio.

Etapa 2: Schemă, validare și brief.
- Utilizatorul vede: locații, ora zilei, operatori, microfon, comutator public în brief.
- Modelul primește tokenuri și reguli noi; enumurile sunt validate; lens_mm aliniat; lighting și alte enumuri validate.
- Verificare: teste Go table tests; fixturi fără AI.

Etapa 3: Soare și grupare pe locație și oră.
- Utilizatorul vede: ferestrele auriu, albastru, răsărit și apus în ziua de filmare (titluri); grupare pe locație și oră; metadate pe take.
- Verificare: teste pentru sun-position față de valori de referință; grupare; toleranțe.

Etapa 4: Mediu exterior în coach.
- Utilizatorul vede: cer, soare, lumină de auriu, albastru și noapte; comutator soare față/lateral/spate; indicatori de expunere.
- Verificare: teste pentru light-presets (Kelvin, mapare la soare); DOM identic; Fast Refresh; studio neschimbat.

Etapa 5: Mișcare și operator.
- Utilizatorul vede: catalogul de presete, planul de traseu cu pași, zona sigură 9:16, jitter, operatorul ca capsulă, cartea de set-up per take, take de rezervă.
- Verificare: teste pentru expandare, limite pe rig, cadru de siguranță, mapare legacy (tripod identic cu azi), corectarea bug-ului `track`.

Etapa 6: Planificator multi-locație și lista ADR, eliberări, verificări după încărcare.
- Utilizatorul vede: planul zilei pe locații cu ferestre, pauze, ordine; ADR; tracker de eliberări.
- Verificare: teste pentru ordonare, pauze, blocare la eliberare lipsă.

Etapa 7: Realism și extindere.
- Mulțime instanțiată, până la 4 lumini punctiforme, doi prezentatori (capsulă), clipul de mers dacă se decide licența.
- Verificare: măsurători de performanță pe telefon; fallback.

Etapa 8 (după verificare juridică): drona.

## 10. Riscuri și decizii deschise

### 10.1 Riscuri
- Textul juridic: rămâne în stare "de verificat" până la confirmarea avocatului; UI-ul afișează doar titluri de verificare.
- Licențe de active: clipul de mers, HDRI și orice model 3D trebuie verificate înainte de folosire.
- Performanța pe telefon: limitele din 7.4 trebuie măsurate.
- Calcul solar: erorile sunt prinse doar de teste cu valori de referință; conventiile (-4°, +6°, -6°) trebuie documentate.
- Halucinații ale modelului: orice token în afara enumului este eliminat și numărat; permisele și mulțimile nu sunt create de model.
- Ora solară depinde de data aleasă: fără dată, fereastra nu se afișează ("Alege data").
- Dimensiunea snapshot-ului crește; limita de 16 MB din JSON nu trebuie depășită.

### 10.2 Decizii pe care le ia proprietarul
1. Drona în v1? Recomandare: nu.
2. helper_lead: doar în spații private (cu spotter), sau și în exterior? Recomandare: doar privat.
3. Doi prezentatori în v1? Recomandare: nu; capsulă în etapa 7.
4. Mersul lui Ana și Radu: clip licențiat sau procedural? Recomandare: procedural în v1.
5. Vremea: manual sau prognoză automată după verificarea licenței? Recomandare: manual.
6. Minori în locații publice: blocare la programare sau doar avertisment? Recomandare: blocare.
7. Valorile zonei sigure (8% lățime, 15% spațiu deasupra capului, 10% marjă EIS): de confirmat pentru platformele țintă.
8. Zonele de zbor pentru dronă (AACR și aprobările locale): de verificat înainte de orice text.
9. Persoane identificabile în exterior: blur implicit sau doar avertisment și bifă? Recomandare: avertisment și bifă; blur în etapa ulterioară.

Limitări: afirmațiile juridice sunt orientative și necesită verificare cu un avocat român și cu autoritățile locale.

## 11. Completări după verificare (comparat cu codul actual)

### 11.1 Contradicții găsite în cod, de corectat în etapa 2
- `frontend/src/lib/filming-day.ts` (positionKey) grupează doar după aparat, format, obiectiv și cadru; scene cu lumină diferită ajung în aceeași poziție. Cheia nouă din 8.1 rezolvă asta.
- `frontend/src/lib/camera-visualization.ts` (studioLight) are doar ramurile back, right, flat și implicit; `product_softbox` și orice token inventat (de ex. golden_hour) devin tăcut lumină din stânga.
- `backend/internal/scripts/normalize.go` pune implicit `soft_key_left` și nu validează lumina; un token necunoscut trece nemodificat.
- `placeCamera` aplică tavanul de 2,55 m (CEILING_HEIGHT) la toate cadrele; în exterior nu există tavan.
- Mișcările nu includ urmărire sau gimbal; `handheld` are doar direcția none și se vede ca o oscilație de pan, fără translație; `track` merge doar stânga/dreapta și mută subiectul, nu camera.
- Promptul cere „one person can do it”, dar nu există câmp pentru operator, trepied sau mână.
- Nu există niciun câmp de sunet (doar `music_mood`), nicio regulă legală sau de siguranță și niciun câmp pentru alte persoane în cadru (PRESENTERS are doar Ana și Radu).

### 11.2 Ce mai adăugăm
- Pas de recunoaștere a locației (recce) înaintea zilei de filmare: fotografie, sursa de curent, zgomot, unde stă soarele la ora aleasă, ieșiri.
- Reprogramare pe scenă când plouă sau se schimbă lumina, cu păstrarea continuității (aceeași oră a zilei pentru scenele legate).
- 10 secunde de sunet ambiental pe fiecare locație și clap pentru sincronizare când sunetul e înregistrat separat.
- Ecou în spații mari din piatră sau sticlă: lavalier și dialog scurt.
- Mers filmat la 50/60 fps când se încetinește în montaj; obturator după rețeaua de 50 Hz din România.
- Teste unitare noi: positionKey cu lumini diferite, studioLight pentru tokenurile noi, placeCamera în exterior fără tavan.

## 12. Stare după verificarea etapei 2 (decizii de implementare)

Aceste puncte corectează planul acolo unde codul a ales altfel sau unde funcția se mută într-o etapă ulterioară.

- Durata unei mișcări: rămâne doar `scene.duration_seconds` (0,1 s, între 1 și 12 s, vezi 2.2). `motion.params` nu are `duration_s`.
- Normalizarea snapshot-ului: se face la scriere (creare și actualizare), nu la citire. Snapshot-urile salvate de aplicație conțin deja tokenuri valide; scripturile fără bloc `production` sau `shoot` rămân neschimbate.
- `camera_movement_type` care vine ca text liber este dedus din eticheta mișcării și nu se numără în `warnings`. Așa rămân scripturile vechi, care se bazează pe deducere. Restul enumurilor se numără conform 2.4.
- Persoane prezentate (`bystanders: featured`): în v1 nu sunt oferite. Brieful nu are încă o declarație de persoane prezentate; scena care le cere primește `none` și o înlocuire numărată. Mulțimea trecătoare (`incidental`) apare doar dacă o locație are mulțime (`few` sau `busy`).
- Logo sau marcă vizibilă (`requires_release`): amânat până există o intrare în brief. Nu există câmp în schemă, deci nu se calculează.
- Limitele pe rig (viteză, lungime de traseu, înălțime, viteză de pan, 5.3): se aplică în etapa 5, odată cu catalogul de mișcări. În etapa 2 se validează doar `distance_m` și `angle_deg`.
- Cerul (`sky`) apare pentru orice locație în aer liber sau publică, indiferent de ora zilei aleasă în brief.
- Ora zilei din brief: fiecare scenă fără oră validă o ia când locul o permite; altfel primește ora implicită a locului. Promptul afișează ora zilei doar când locurile o permit.
- Lumina din coach: tokenurile vechi au ramuri explicite (`product_softbox` este lumină din stânga). Sursele noi (`shoot.light.source`) și tavanul de 2,55 m pentru exterior (`placeCamera`) se leagă în etapa 4, când coach-ul primește locul scenei. Până atunci, coach-ul desenează toate scenele în mediul de studio.

## 13. Stare după verificarea etapei 4 (decizii de implementare)

Etapa 4 este livrată cu următoarele abateri față de secțiunile 4 și 7. Fiecare punct spune ce s-a făcut și ce a rămas amânat.

- Fără WebGL: nu există o vedere 2D. Când WebGL eșuează, coach-ul afișează doar textul de eroare. Premisa „vedere 2D existentă” din 7.4 era greșită; vederea 2D (proiecția planului) rămâne amânată.
- FPS scăzut: nu există un monitor de cadre. Umbrele și mulțimea nu se reduc automat; amânat.
- DPR: limita de 1,5 se aplică vederilor de set pe dispozitive cu ecran tactil (`pointer: coarse`). Studioul rămâne la 2 pe orice dispozitiv.
- Valori de planificare din 4.2 (obturator, EV, balans de alb, regula lentilei 1x la noapte): rămân în checklist și în teste (`light-presets.ts`), nu în panoul de lumină. Amânat.
- Avertismentele de expunere au sfatul în același titlu, ca în 4.3. Nor care trece (`passing_cloud`) apare doar când soarele este deasupra orizontului și cerul este parțial noros.
- Soarele sub orizont nu are relație, chiar dacă brieful forțează o parte (`back`). Fără dată sau oraș, soarele este necunoscut și forțarea rămâne, ca înainte.
- Lumina de studio pentru scenele cu bloc `shoot` vine din `shoot.light.source`. Scenele fără bloc păstrează tokenurile vechi și cuvintele din text liber.
- Rândul „Lumină” din detalii arată ora zilei pentru scenele cu bloc `shoot`, ca să coincidă cu setul și cu cipurile.
- Tavanul de 2,55 m se aplică doar în interior (`placeCamera` primește `indoor`). Studioul și scenele legacy rămân neschimbate.
- Acoperire de test amânată: capturi mobile, `golden_morning`, comparație cu o linie de bază a studioului și măsurarea dimensiunii pachetului pentru mediile lazy (sub 150 KB gzip). Testul Fast Refresh rulează doar cu `RUN_FAST_REFRESH=1`, după ce editările se termină.
- `StudioRenderer` rămâne o singură clasă (aprox. 470 de linii); mutarea logicii de seturi într-un helper este amânată.

## 14. Stare după verificarea etapei 5 (mișcare și operator)

- O mișcare care depășește viteza sau rotirea echipamentului devine `static_tripod`, cu motivul „echipament” (nu se mai taie în tăcere).
- `track` mută camera doar pentru scenele cu bloc `shoot`; scenele legacy păstrează comportamentul vechi.
- Un singur constructor (`sceneMotionOf`) servește coach-ul, detaliile și cardul din ziua de filmare.
- Amânat: verificarea „operator în cadru” (operatorul stă în spatele obiectivului), viteze și înălțimi minime (decizie de produs), obstacole (briefingul nu are câmp), schimbarea obiectivului la `lens_zoom`, orientarea subiectului, limita de 6 m a traseului, regula de spațiu liber pentru `helper_lead`.
- Alegerea echipamentului și a mișcării din brief nu trece încă prin normalizarea din backend la salvare.

## 15. Stare după verificarea etapei 6 (ziua de filmare)

- Planificatorul vizitează fiecare locație o singură dată, în fereastra ei de lumină, cu drum și 15 minute de pauză între locații; scenele de noapte la final; „Mută pe ziua 2” manual.
- Acordurile: avertisment plus bifă pentru persoane identificabile, acordul tutorelui blochează programarea minorilor în public, permisul doar unde scena îl cere. „Marchează ziua ca gata” rămâne blocat până nu lipsește nimic.
- Verificarea dublei se face în browser (durată ±1 s, orientare, rezoluție, liniște, cadre negre), fără server; un sunet care nu poate fi citit apare „neverificat”, nu „trecut”.
- Amânat: replici de reînregistrat din duble eșuate (cere stocarea măsurătorilor), acord per persoană și stare „nu este necesar”, ton de cameră per locație, legături de continuitate, note pentru slow-motion/50 Hz/ecou, alegerea calității pentru estimarea spațiului.
- Pe telefon, bula asistentului „Salut! Cu ce te ajutăm?” acoperă colțul benzii de sunet din coach.

## 16. Stare după verificarea etapei 7 (mulțime, persoane, performanță)

- Persoane prezentate (siluete): amânate. Brieful nu are încă opțiunea, iar `allowedBystanders` (shoot.ts, shoot.go) normalizează la `none` sau `incidental`. Codul de siluete și regula de distanță față de mulțime există, dar nu sunt atinse din aplicație. Nu se consideră livrate până la opțiunea din brief și fluxul de acord (10.2, punctul 9).
- Mulțimea stă în picioare. Figurile nu merg, deci nu pot intra în zonele libere ale subiectului, camerei sau traseului operatorului. Doar prezentatorul merge (`subject_walk_fixed_camera`, `walk_selfie`, `chest_pov_walk`), cu pas procedural (`stepLiftAt`).
- Mișcare redusă: toate pozițiile rămân în primul cadru (camera, prezentatorul, operatorul, mulțimea). Redarea încă avansează vorbirea și etichetele de timp; nu este oprită.
- Cadre: mulțimea și siluetele se calculează din candidați trași înainte de filtrare, deci mutarea camerei nu reașază figurile neafectate.
- Monitorul de cadre (`frame-budget.ts`) măsoară costul JavaScript al fiecărui apel de desenare, nu rata reală de cadre. Încetinirea de pe GPU pe telefon nu coboară calitatea.
- Ploaia nu este desenată în v1. Reducerea la calitate scăzută nu scoate nimic pentru ploaie.
- Vedere 2D (planul de la `studio-plan.ts` și `studio-fallback.tsx`): există acum ca vedere fără WebGL. Săgeata câmpului vizual are stânga și dreapta corecte.
- Amânat: măsurarea dimensiunii gzip a kiturilor lazy (sub 150 KB, 7.1) și capturile Playwright pentru fiecare mediu și oră (7.5). Testele de browser verifică doar scenele cu mulțime și planul fără WebGL.
- Rândul din checklist pentru mulțime apare doar când o scenă de filmare are locația cu mulțime `busy`. Pentru `few` rămâne fără rând; proprietarul trebuie să confirme dacă „busy sau crowd” din 7.3 include și `few`.
- `studio-loader.ts`: importul pachetului 3D este din nou în calea de resetare. O descărcare eșuată nu rămâne în cache și se reîncearcă; `webglUnavailable` se marchează doar când constructorul de randare eșuează. Nu are test unitar, pentru că modulul depinde de React și de importul dinamic.
- Lumina ambientală de noapte (`environments/night-street-environment.ts`, `environment-lighting.ts`) nu este aproape zero, cum cere 4.5. Un ambient albastru-închis de intensitate moderată ține fațadele și strada vizibile, iar felinarele rămân sursa caldă. Abaterea este intenționată, cerută pentru ca noaptea să se citească ca noapte.
- Rigul decide suportul desenat: trepiedul apare doar pentru `tripod` și `fixed_stand` (sau pentru scene fără plan de filmare). Rigul vine de la filmare (`scene.shoot.motion.rig`), nu de la mișcarea scenei, deci și scenele fără mișcare (`static_tripod`, `car_parked_passenger`) îl primesc. Regula este în `frontend/src/lib/camera-rig.ts`.
- Operatorul apare doar cu `helper` sau `two_helpers` și cu rigul ținut de o persoană (`handheld`, `gimbal`). Pentru `selfie_stick`, `chest_mount`, `car_mount`, trepied și operator `self` sau `none`, nu se desenează.
- Glisiera (`slider`) are o bază plană pe podea, o șină și un cărucior sub dispozitiv. Nu mai cade în mâna care ține telefonul.

## 17. Etapa 8-places (locații fotografiate în coach)

Coach-ul de pe Scenarii folosește fotografii 360 reale (HDRI CC0 Poly Haven) în locul seturilor procedurale, când un loc fotografiat se potrivește cu locul de filmare, ora și cerul. Stadiul, deciziile și limitele sunt în [scripts-coach-realism-plan-2026-12-06.md](scripts-coach-realism-plan-2026-12-06.md), secțiunea 9. Nu se schimbă planul de filmare: scenele fără fotografie păstrează setul procedural.
