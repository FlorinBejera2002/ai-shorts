# Sneep Cut: cum devenim vizibili în Google și în răspunsurile AI

Analiză din 8 decembrie 2026. Datele de căutare vin din Search Console (ultimele 28 de zile) și din cercetări web. Ce nu am putut verifica e marcat ca atare.

## 1. Diagnosticul

| Semnal | Sneep Cut acum | De ce contează |
| --- | --- | --- |
| Pagini indexate | ~100, toate ghidurile indexate sau cerute | Baza e pusă |
| Viteză și calitate tehnică | PageSpeed pe mobil 100/100/100/100 | Nu e o frână |
| Linkuri externe | 1 (florinbejera.com) | **Cea mai mare problemă.** Google nu are încă motive să ne creadă |
| Mențiuni în presă sau liste românești | 0 | Rezumatele AI citează surse menționate și în altă parte |
| Căutări pe nume | Căutarea „Sneep Cut” arată produse străine (SnipCut, SnapCut) | Google nu ne recunoaște încă drept „entitate” |
| Clicuri | 7 din 538 de afișări, poziția medie 12,5 | Apărem, dar de obicei pe pagina a doua |

**Concluzie:** pe pagină suntem la nivelul concurenților sau peste ei. Ne lipsesc semnalele din afara site-ului: linkuri, mențiuni și căutări pe nume.

## 2. Concurenții

**ClipYo (clipyo.ro)** e cel mai direct concurent român.
- Titlu: „Studio AI Video în România”. Pune accentul pe vocile AI în română și are prețuri în lei, de la 39 lei pe lună.
- Are aproximativ **17 unelte gratuite fără cont**: generatoare de hashtaguri, titluri, hook-uri, scenarii și bio, plus calculatoare pentru câștigurile și engagementul de pe TikTok. Sunt multe pagini în română, utile, pe care Google le poate cita.
- Are pagini de comparație cu OpusClip, Submagic, CapCut, VEED, Vizard și Klap.
- Nu i-am găsit mențiuni externe. Probabil Google îl citează pentru numărul mare de pagini proprii în română, nu pentru presă.
- Nu are blog sau ghiduri. Aici suntem deja înaintea lui, cu 19 ghiduri.

**„Clipici”** nu l-am găsit nicăieri pe web. Poate fi un nume greșit sau un produs foarte nou.

**Alte nume românești din zonă:**
- Shorts AI (Cristian Carp): aplicație de editare video, mediatizată pe Profit.ro.
- ClipMake AI: neverificat.

**Pe căutările în română** de tipul „subtitrări automate română”, „editor video AI românesc” sau „alternativă Opus Clip” apar doar unelte străine traduse: VEED, CapCut, Submagic, Vizard și Picsart. Niciun produs românesc nu domină, deci locul e liber.

## 3. Ce am făcut deja (live)

1. `/ro` spune acum clar „platformă românească”: în titlu, în descriere și într-o întrebare frecventă despre firma GENESIS PROCUREMENT S.R.L. din Giroc, Timiș.
2. Paginile de comparație din `/ro` au titluri de tipul „Alternativă românească la OpusClip / Vizard / Klap”.
3. Datele structurate ale aplicației (SoftwareApplication) au acum o listă de funcții, ușor de citat de motoarele AI.
4. Ghid nou: „Subtitrări automate în română, cu diacritice corecte”. E un unghi pe care niciun concurent nu îl acoperă: ș și ț cu virgulă, nu cu sedilă. Fonturile noastre de subtitrare sunt testate pentru asta.
5. Ghidul de programare are titlul „Programare postări pe Instagram, TikTok și YouTube”. Căutarea „programare postari tiktok instagram” nu are acum rezultate în română.
6. `llms.txt`, IndexNow (Bing, ChatGPT Search, Copilot), 19 ghiduri în trei limbi, sitemap retrimis la Google și la Bing.

## 4. Ce construim din cod în continuare

În ordinea impactului:

### 4.1 Unelte gratuite în română, fără cont (cel mai puternic magnet)
Așa a câștigat ClipYo vizibilitate. Unelte care pot funcționa direct în pagină, fără server și fără costuri AI:
- **Verificator de diacritice pentru subtitrări:** lipești textul, îl corectează din ş/ţ în ș/ț și arată literele lipsă. Unic pe piață.
- **Calculator de oră de postare în ora României:** pentru Instagram, TikTok și YouTube, pe zile, pe baza datelor din ghiduri.
- **Calculator de durată:** spune dacă un clip intră în limitele Reels, TikTok și Shorts și ce pierzi peste 3 minute.
- **Convertor de dimensiuni video:** 16:9 în 9:16 și 1:1, în pixeli, pentru fiecare rețea.

Fiecare unealtă va avea o pagină proprie în română, engleză și spaniolă, cu legături spre ghidul potrivit și spre aplicație.

### 4.2 Pagini noi pe care le caută românii
Le scriu pe acestea, toate cu surse:
- **Monetizare TikTok în România:** căutare mare, cu intenție puternică. Am nevoie de reguli verificate; sursele se contrazic.
- **Monetizare YouTube Shorts în România.**
- **Din predică în clipuri scurte:** biserici, unul dintre publicurile noastre.
- **Din podcast în clipuri pentru Reels și TikTok.**
- **Transcriere video în text:** ghid acum, unealtă mai târziu.
- **Alternativă la CapCut pentru clipuri din video lung.**

### 4.3 Pagina „Despre noi” și kitul de presă
- `/ro/despre`: cine face Sneep Cut, firma, orașul, de ce există produsul. Google o folosește ca să înțeleagă cine stă în spatele site-ului.
- `/ro/presa`: logo, capturi de ecran, descrieri scurte și lungi, date de contact. Jurnaliștii și directoarele copiază de aici.

### 4.4 Comparații cu concurenții români
O pagină onestă „Sneep Cut sau ClipYo”, cu date verificate și datate, cum facem deja la OpusClip. ClipYo face la fel cu concurenții străini.

## 5. Ce poți face tu (cântărește cel mai mult)

În ordinea raportului dintre efort și impact:

| # | Acțiune | Cost | De ce |
| --- | --- | --- | --- |
| 1 | Presa locală din Timișoara: Opinia Timișoarei, Tion.ro, Banatul Azi. Unghi: „Firmă din Giroc face o aplicație AI pentru biserici și creatori” | Gratuit | Presa locală preia mai ușor decât cea națională |
| 2 | Pont trimis la StartupCafe.ro: redactie@startupcafe.ro | Gratuit (știre editorială) | Sursă verificată pentru startup-uri românești |
| 3 | Listare pe Romanian Startups (romanianstartups.com/register) | Gratuit | Semnal de entitate românească; linkul e probabil intern |
| 4 | Profil de companie pe LinkedIn, cu linkul spre site, și pagini Sneep Cut pe Instagram, TikTok, YouTube și Facebook cu linkul în bio | Gratuit | Google leagă profilurile de firmă. Trimite-mi linkurile ca să le pun în datele structurate (`sameAs`) |
| 5 | Google Business Profile pentru GENESIS PROCUREMENT S.R.L. | Gratuit | Doar dacă adresa din Giroc poate fi verificată; altfel îl sărim |
| 6 | Clipuri cu Sneep Cut pe propriul canal de YouTube, în română. Rezumatul AI de la Google a afișat videoclipuri | Gratuit | YouTube e al doilea motor de căutare și sursă pentru rezumate |
| 7 | 3–5 creatori, podcasteri sau biserici din România care primesc cont gratuit și îl folosesc | Gratuit | Recenziile și mențiunile reale sunt ce lipsește cel mai mult |
| 8 | Postare de tip „am construit asta, vreau păreri” pe r/Romania sau r/programare | Gratuit | Linkuri nofollow, dar aduc vizitatori și căutări pe nume |
| 9 | Romania ScaleUp & StartUp Awards 2027 (înscrieri în jur de februarie 2027) | Gratuit | Profil și vizibilitate în presă |
| 10 | Product Hunt și SaaSHub, trimise de tine | Gratuit | SaaSHub cere explicit să nu fie trimis de un agent AI |

Acțiunile plătite (comunicat pe Wall-Street.ro, articol sponsorizat pe StartupCafe, listarea pe Toolify cu $99) le lăsăm pe după cele gratuite.

## 6. Mesaje gata de trimis (doar după aprobarea ta)

### 6.1 Presa locală din Timișoara

**Subiect:** Firmă din Giroc lansează o aplicație românească de clipuri video cu AI

Bună ziua,

Sunt [nume], de la Sneep Cut, o aplicație făcută în Giroc de GENESIS PROCUREMENT S.R.L. Aplicația transformă videoclipurile lungi, cum ar fi predici, podcasturi, conferințe sau transmisiuni live, în clipuri scurte, verticale, cu subtitrări în română cu diacritice corecte. Clipurile pot fi publicate și programate pe Instagram, Facebook, TikTok și YouTube Shorts din același loc.

Am construit-o pentru biserici, vorbitori, creatori și firme mici din România, care au conținut bun în înregistrări lungi, dar nu au timp să-l taie pentru rețelele sociale. Are un plan gratuit și interfață completă în română.

Dacă vă interesează, vă pot trimite detalii, capturi de ecran sau un cont de test, și sunt disponibil pentru un interviu scurt.

Mulțumesc,
[nume, telefon]
https://sneepcut.com/ro

### 6.2 StartupCafe.ro

**Subiect:** Startup românesc din Timiș: clipuri scurte cu AI, cu subtitrări în română

Bună ziua,

Vă scriu despre Sneep Cut (https://sneepcut.com/ro), o aplicație dezvoltată în Giroc, județul Timiș, de GENESIS PROCUREMENT S.R.L.

Pe scurt:
- extrage cu AI cele mai bune momente dintr-un video lung și le face clipuri verticale 9:16;
- adaugă subtitrări sincronizate, cu ș și ț corecte, o problemă frecventă la uneltele străine;
- publică și programează pe Instagram, Facebook, TikTok și YouTube Shorts;
- are plan gratuit și interfață în română, engleză și spaniolă.

[Aici adaugi o cifră reală dacă o ai: utilizatori, clipuri create, clienți.]

Vă pot trimite capturi, un cont de test și răspunsuri la întrebări.

Mulțumesc,
[nume, telefon]

## 7. Obiective

| Indicator | Acum | 3 luni | 6 luni | 12 luni |
| --- | --- | --- | --- | --- |
| Clicuri organice pe lună | ~8 | 100 | 400 | 1.500 |
| Afișări pe lună | ~550 | 5.000 | 20.000 | 60.000 |
| Domenii care trimit linkuri | 1 | 8 | 20 | 40 |
| Mențiuni în presa românească | 0 | 2 | 5 | 10 |
| Apariții în rezultatele AI pentru „platformă românească clipuri” | 0 | apărem | constant | primii citați |
| Pagini utile indexate | ~100 | 150 | 200 | 250 |

Țintele sunt estimări, nu promisiuni. Ce poate fi măsurat se verifică lunar în Search Console și în Bing Webmaster Tools.

## 8. Plan pe etape

1. **Săptămânile 1–2:**
   - Unealta de verificare a diacriticelor.
   - Paginile „Despre noi” și „Presă”.
   - Trimiterea mesajelor 6.1 și 6.2.
   - Profilurile sociale cu link.
2. **Săptămânile 3–6:**
   - Calculatorul de oră de postare și calculatorul de durată.
   - Ghidurile despre monetizare, predici și podcast.
   - Pagina de comparație cu ClipYo.
   - 3–5 utilizatori reali care să vorbească despre produs.
3. **Lunile 2–3:**
   - Transcriere video în text.
   - Alternativă la CapCut.
   - Primele studii de caz: „Biserica X a făcut N clipuri pe lună”, doar cu acordul lor.
4. **Lunile 4–12:**
   - Un studiu cu date proprii, de exemplu „Ce durată au clipurile care merg în România”, din date anonimizate și agregate, doar dacă termenii o permit. Studiile originale sunt cel mai citat tip de conținut.
   - Romania ScaleUp & StartUp Awards 2027.
   - Prezentări la evenimente tech din Timișoara.

## Surse

- Concurenți: https://clipyo.ro, https://clipyo.ro/llms.txt
- Shorts AI pe Profit.ro: https://profit.ro/profit-live/video-startup-dezvolta-instrumente-creare-editare-video-cristian-carp-fondator-shorts-discutii-multe-fonduri-investitii-pan-finalul-anului-putea-ajunge-organic-500-000-utilizatori-profit-live-tv-22680403
- StartupCafe, contact: https://startupcafe.ro/contact-htm
- Romanian Startups: https://www.romanianstartups.com/register/
- Romania Startup Awards: https://www.romania-insider.com/registrations-romania-startup-awards-2026
- Notabilitate Wikipedia: https://ro.wikipedia.org/wiki/Wikipedia:Notabilitate
