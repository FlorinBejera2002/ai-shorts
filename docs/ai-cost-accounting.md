# Costuri AI în Admin

Deschide **Costuri AI** și selectează luna UTC. Datele încep după aplicarea migrării `20261205_ai_costs`. Apelurile și livrările anterioare nu se pot reconstrui din creditele utilizatorilor.

| Ecran | Ce măsoară |
| --- | --- |
| **Utilizatori** | Costul AI pe cont pentru luna selectată, inclusiv transcrieri, scenarii, asistent și Studio. Indicatorul „Cost AI / clip livrat” împarte costul generării din lună la numărul de prime livrări din aceeași lună. În acest raport intră și costurile procesărilor eșuate sau abandonate. |
| **Clipuri** | Costul de generare al fiecărui clip livrat. Procesarea partajată, inclusiv reîncercările, se împarte între toate clipurile livrate de procesare. Costul poate include apeluri dintr-o lună anterioară livrării. Reeditările apar în costurile utilizatorului. |
| **Apeluri** | Fiecare trimitere către OpenRouter sau Gemini. Inclusiv reîncercări, răspunsuri eșuate și apeluri a căror taxare nu s-a putut stabili. Sunt păstrate metadatele și identificatorii de facturare disponibili. |
| **Reconciliere** | Costul măsurat, totalul furnizorului și diferența. „Verifică apelurile” caută în OpenRouter costurile lipsă pentru apelurile cu ID de generație. |

Estimările Gemini folosesc tarifele Standard publice în USD și utilizarea returnată de API. Tarifele de cont, creditele și costurile fără metadate de utilizare pot schimba totalul de pe factură. Modelele pentru care lipsește un tarif sau o unitate de consum necesară rămân cu cost necunoscut. [Tarifele Gemini API](https://ai.google.dev/gemini-api/docs/pricing)

## Compararea cu facturarea furnizorilor

1. Pentru **OpenRouter**, exportă costul de utilizare din Activity pentru cheile Sneep Cut, în luna UTC selectată. Folosește costul de inferență dedus din sold. Achizițiile de credite și taxele de alimentare au o bază diferită. [OpenRouter Activity](https://openrouter.ai/activity)
2. Pentru **Gemini**, folosește raportul sau exportul Google Cloud Billing pentru proiectele Sneep Cut. Filtrează serviciul Gemini API și perioada după `usage_start_time` în UTC. Folosește costul net al serviciului, fără taxe. Pentru facturare în altă monedă, adună costul și creditele fiecărui rând și împarte la `currency_conversion_rate` înainte de a însuma valorile în USD. [Schema exportului Google Cloud Billing](https://docs.cloud.google.com/billing/docs/how-to/export-data-bigquery-tables/standard-usage)
3. În **Reconciliere**, deschide **Adaugă totalul** sau **Editează totalul** pentru furnizor. Salvează suma în USD și referința raportului. Diferența se recalculează din datele curente. Salvarea este înregistrată în jurnalul de audit.

O diferență sub 0,005 USD este tratată ca rotunjire. Apelurile fără cost rămân semnalate chiar dacă diferența este zero. Dacă luna este în curs sau raportul furnizorului a fost ajustat, actualizează totalul importat înainte să folosești cifrele. Reconcilierea la nivel de lună nu distribuie diferențele pe conturi sau clipuri.

Costurile de calcul local, randare, stocare și livrare au surse de facturare separate.
