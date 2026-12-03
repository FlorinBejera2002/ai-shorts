import { roAlternatives } from './ro-alternatives'
import { roUseCases } from './ro-use-cases'
import type { FeaturePagesCopy } from './types'

export const ro: FeaturePagesCopy = {
  footerTitle: 'Unelte',
  useCasesTitle: 'Pentru cine',
  alternativesTitle: 'Comparații',
  highlightsLabel: 'Pe scurt',
  relatedTitle: 'Mai multe din Sneep Cut',
  faqTitle: 'Întrebări frecvente',
  pages: {
    'ai-video-clipper': {
      navLabel: 'Clipuri video cu AI',
      metaTitle: 'Clipuri video cu AI — găsește cele mai bune momente | Sneep Cut',
      metaDescription:
        'Sneep Cut face clipuri video cu AI: transcrie videoclipul, alege cele mai puternice momente și le transformă în clipuri verticale cu subtitrări.',
      eyebrow: 'Clipuri video cu AI',
      title: 'Clipuri video cu AI, din momentele care merită postate',
      lead:
        'Încarci un video lung, iar Sneep Cut îl ascultă, alege părțile care se înțeleg singure și le transformă în clipuri verticale cu subtitrări, gata de verificat și publicat.',
      imageAlt: 'Ana arată un video pe telefon din care ies trei clipuri, iar Radu ține banda de film',
      highlights: [
        {
          title: 'Momente, nu tăieturi la întâmplare',
          text: 'AI-ul citește transcrierea și alege fragmente cu un început și un final clar, ca fiecare clip să aibă sens fără restul videoclipului.'
        },
        {
          title: 'Vertical din start',
          text: 'Clipurile sunt încadrate 9:16, cu vorbitorul în cadru. Ai și formatele pătrat 1:1 și orizontal 16:9 când ai nevoie.'
        },
        {
          title: 'Subtitrări incluse',
          text: 'Fiecare clip primește subtitrări sincronizate și editabile, cu stiluri gândite pentru rețelele sociale.'
        },
        {
          title: 'Tu ai ultimul cuvânt',
          text: 'Verifici fiecare clip, ajustezi ce vrei, apoi îl descarci sau îl programezi pe rețele.'
        }
      ],
      sections: [
        {
          title: 'Ce face un instrument de clipuri video cu AI',
          paragraphs: [
            'Să faci clipuri scurte de mână înseamnă să vezi toată înregistrarea, să notezi minutele, să tai, să reîncadrezi și să scrii subtitrările. Pentru un interviu de 40 de minute, asta poate însemna o după-amiază întreagă pentru trei sau patru clipuri.',
            'Un instrument de clipuri video cu AI face prima trecere în locul tău. Sneep Cut transcrie sunetul, caută pasajele care se țin ca o poveste (o idee clară, o opinie puternică, un sfat practic) și le pregătește ca clipuri separate. Pornești de la o listă scurtă, nu de la o linie de timp goală.'
          ]
        },
        {
          title: 'Cum alege Sneep Cut momentele',
          paragraphs: [
            'Selecția se face pe baza a ceea ce se spune în video. Sneep Cut folosește transcrierea ca să găsească fragmente care încep și se termină curat, astfel încât un clip să nu înceapă în mijlocul unei propoziții și să nu se oprească înainte de poantă.',
            'Poți alege câte clipuri vrei și poți adăuga o scurtă descriere a ce să caute, de exemplu „doar sfaturi practice” sau „momentele despre prețuri”. Descrierea orientează selecția spre subiectele care contează pentru publicul tău.'
          ]
        },
        {
          title: 'De la selecție la clipul final',
          paragraphs: [
            'Fiecare moment ales este reîncadrat pentru video vertical și primește subtitrări sincronizate cuvânt cu cuvânt. Cu un kit de brand, culorile, fonturile și watermark-ul tău se aplică automat, așa că toate clipurile arată ca venind de pe același canal.',
            'Cele mai multe videoclipuri sunt procesate în 2–5 minute, iar progresul se vede în timp real. Când clipurile sunt gata, le verifici, schimbi ce nu-ți place, le exporți sau le publici pe Instagram, Facebook, TikTok și YouTube Shorts.'
          ]
        },
        {
          title: 'Pentru cine este',
          paragraphs: [
            'Sneep Cut funcționează cel mai bine cu videoclipuri în care se vorbește: interviuri, podcasturi, webinarii, cursuri, predici, conferințe și vloguri. Creatorii îl folosesc ca să posteze constant fără să-și petreacă fiecare seară editând, iar agențiile ca să transforme înregistrările lungi ale clienților într-un flux constant de clipuri.',
            'Poți începe gratuit, cu selecția automată a momentelor, subtitrări și export 9:16, și treci pe un plan plătit când ai nevoie de mai multe clipuri pe proiect sau de export Full HD.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Ce fel de videoclipuri merg cel mai bine?',
          answer:
            'Videoclipurile în care se vorbește: interviuri, podcasturi, prezentări, lecții și vloguri. AI-ul alege momentele după ce se spune, așa că un sunet clar dă cele mai bune rezultate.'
        },
        {
          question: 'Câte clipuri primesc dintr-un video?',
          answer:
            'Alegi tu câte clipuri vrei. Planul gratuit permite până la 5 clipuri pe proiect, iar planul Creator până la 15.'
        },
        {
          question: 'Pot modifica un clip ales de AI?',
          answer:
            'Da. Fiecare clip poate fi verificat și ajustat înainte să-l descarci sau să-l publici. Nimic nu se postează fără confirmarea ta.'
        },
        {
          question: 'Ce formate de fișier pot încărca?',
          answer: 'MP4, MOV, WebM și MKV. Poți alege și videoclipuri de pe canalul tău de YouTube sau poți lipi linkul unui videoclip de pe YouTube.'
        }
      ]
    },
    'long-video-to-shorts': {
      navLabel: 'Clipuri scurte din video lung',
      metaTitle: 'Transformă videoclipurile lungi în clipuri scurte | Sneep Cut',
      metaDescription:
        'Transformă un video lung în mai multe clipuri scurte pentru Reels, TikTok și YouTube Shorts: momente alese, încadrare verticală și subtitrări.',
      eyebrow: 'Clipuri scurte din video lung',
      title: 'Un singur video lung, o săptămână de clipuri scurte',
      lead:
        'Un interviu, un podcast sau un webinar ascunde multe videoclipuri scurte. Sneep Cut le găsește, le taie în format vertical și le adaugă subtitrări, ca o singură înregistrare să-ți alimenteze rețelele zile întregi.',
      imageAlt: 'Radu taie o bandă de film, iar Ana aranjează clipurile pe un raft',
      highlights: [
        {
          title: 'Mai multe clipuri dintr-un video',
          text: 'Ceri câte clipuri ai nevoie: până la 5 pe proiect pe planul gratuit și până la 15 pe Creator.'
        },
        {
          title: 'Gata pentru orice rețea',
          text: '9:16 pentru Reels, TikTok și Shorts la 1080 × 1920, plus 1:1 și 16:9 când o postare le cere.'
        },
        {
          title: 'Procesare în lot',
          text: 'Planurile plătite procesează mai multe videoclipuri deodată: până la 5 pe Creator și 20 pe Pro.'
        }
      ],
      sections: [
        {
          title: 'De ce să refolosești videoclipurile lungi',
          paragraphs: [
            'Videoclipurile scurte verticale sunt formatul pe care rețelele sociale îl promovează cel mai mult, dar să filmezi ceva nou în fiecare zi e greu de susținut. Conținutul lung pe care îl ai deja, de la transmisiuni live la discuții cu clienții, e plin de momente care funcționează și singure.',
            'Refolosirea înseamnă că fiecare înregistrare lucrează mai mult pentru tine. Un episod de 45 de minute poate deveni o săptămână întreagă de postări pe Instagram, TikTok, Facebook și YouTube Shorts, fără să filmezi nimic nou.'
          ]
        },
        {
          title: 'Cum funcționează transformarea',
          paragraphs: [
            'Încarci fișierul sau alegi un video de pe canalul tău de YouTube. Sneep Cut îl transcrie, alege momentele, le încadrează vertical cu subiectul în cadru și adaugă subtitrări. Cele mai multe videoclipuri sunt gata în 2–5 minute.',
            'Fiecare clip are un început și un final curat, așa că poate fi postat fără context. Poți adăuga o scurtă descriere ca să orientezi selecția, de exemplu spre sfaturi, povești sau răspunsuri la întrebări frecvente.'
          ]
        },
        {
          title: 'Același stil pe toate clipurile',
          paragraphs: [
            'Clipurile din același video ar trebui să arate ca o serie. Un kit de brand aplică automat culorile, fonturile și watermark-ul tău pe fiecare clip, iar stilul subtitrărilor rămâne același pe tot lotul.',
            'Dacă lucrezi pentru mai multe branduri, fiecare își poate păstra stilul, așa că o agenție poate trece de la un client la altul fără să refacă setările.'
          ]
        },
        {
          title: 'Ce înregistrări dau cele mai bune clipuri',
          paragraphs: [
            'Cu cât un video se bazează mai mult pe vorbire, cu atât are mai multe momente bune. Interviurile și podcasturile merg foarte bine, pentru că invitații răspund la câte o întrebare, iar fiecare răspuns e adesea un clip în sine. Webinariile și cursurile îți dau sfaturi practice, iar conferințele și predicile îți dau idei puternice, ușor de citat.',
            'Un sunet clar contează mai mult decât o imagine perfectă. O înregistrare cu un microfon bun și puțin zgomot de fundal dă o transcriere mai exactă, iar asta înseamnă momente alese mai bine și subtitrări mai corecte. Înregistrările cu pauze lungi, doar muzică sau mai mulți oameni care vorbesc peste alții îi dau AI-ului mai puțin material.',
            'Un obicei simplu ajută mult: când înregistrezi, răspunde în propoziții complete și reia întrebarea în răspuns. Acele pasaje se transformă cel mai ușor în clipuri care au sens fără restul videoclipului.'
          ]
        },
        {
          title: 'De la clipuri la postări',
          paragraphs: [
            'După verificare, poți descărca clipurile sau le poți publica direct. Conectezi Instagram, Facebook, TikTok și YouTube, apoi postezi imediat sau împarți clipurile pe toată săptămâna din calendarul de conținut.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Cât de lung poate fi videoclipul original?',
          answer:
            'Sneep Cut este gândit pentru înregistrări lungi, ca interviurile, podcasturile și webinariile. Cât video poți procesa depinde de consumul lunar inclus în planul tău, afișat în aplicație.'
        },
        {
          question: 'Cât de lungi sunt clipurile generate?',
          answer:
            'Fiecare clip urmează un moment complet din video, așa că durata depinde de conținut. Clipurile obișnuite se încadrează în limitele Reels, TikTok și YouTube Shorts.'
        },
        {
          question: 'Pot procesa mai multe videoclipuri deodată?',
          answer: 'Da, pe planurile plătite: până la 5 videoclipuri pe lot pe Creator și până la 20 pe Pro.'
        },
        {
          question: 'La ce rezoluție se exportă clipurile?',
          answer: '720p pe planul gratuit și Full HD 1080p pe Creator și planurile superioare.'
        }
      ]
    },
    'auto-captions': {
      navLabel: 'Subtitrări automate',
      metaTitle: 'Subtitrări automate pentru videoclipuri scurte | Sneep Cut',
      metaDescription:
        'Adaugă subtitrări automate, sincronizate cuvânt cu cuvânt, pe videoclipurile tale scurte. Sneep Cut transcrie vorbirea și stilizează textul pentru rețele.',
      eyebrow: 'Subtitrări automate',
      title: 'Subtitrări automate, sincronizate cuvânt cu cuvânt',
      lead:
        'Mulți oameni se uită la videoclipuri scurte fără sonor. Sneep Cut transcrie videoclipul și adaugă subtitrări potrivite pe fiecare cuvânt, cu stiluri ușor de citit pe telefon.',
      imageAlt: 'Un cadru video vertical cu subtitrări mari peste vorbitor',
      highlights: [
        {
          title: 'Transcriere sincronizată',
          text: 'Subtitrările urmăresc vorbirea cuvânt cu cuvânt, nu apar ca blocuri lungi de text.'
        },
        {
          title: 'Accent dinamic',
          text: 'Cuvintele importante pot fi evidențiate, ca mesajul să se înțeleagă dintr-o privire.'
        },
        {
          title: 'Editabile',
          text: 'Corectezi un nume sau un termen tehnic în text, iar subtitrările se actualizează.'
        },
        {
          title: 'Stilul tău',
          text: 'Alegi un stil de subtitrare sau folosești fonturile și culorile din kitul de brand.'
        }
      ],
      sections: [
        {
          title: 'De ce contează subtitrările la videoclipurile scurte',
          paragraphs: [
            'Într-un feed, un video are o secundă-două să atragă atenția, de multe ori pe un telefon pus pe silențios. Subtitrările îi lasă pe oameni să înțeleagă ce spui fără să pornească sunetul și fac videoclipurile accesibile și persoanelor cu deficiențe de auz.',
            'Subtitrările țin și atenția pe ecran. Când cuvintele apar în ritmul vorbirii, privitorii continuă să citească, iar asta îi ajută să rămână până la finalul clipului.'
          ]
        },
        {
          title: 'Cum funcționează subtitrările automate în Sneep Cut',
          paragraphs: [
            'Când încarci un video, Sneep Cut transcrie sunetul și păstrează momentul exact al fiecărui cuvânt. Subtitrările sunt generate din această transcriere și puse pe fiecare clip, așa că sunt deja sincronizate când clipul e gata.',
            'Transcrierea urmează limba vorbită în video, așa că poți subtitra conținut în română, engleză și alte limbi fără un instrument separat.'
          ]
        },
        {
          title: 'Stiluri gândite pentru rețelele sociale',
          paragraphs: [
            'Stilurile de subtitrare sunt făcute pentru video vertical: text mare, cu contrast bun, care rămâne lizibil pe un ecran mic și nu acoperă vorbitorul. Planurile plătite includ mai multe stiluri.',
            'Cu un kit de brand, subtitrările folosesc automat fonturile și culorile tale, ca fiecare clip să se potrivească cu restul conținutului.'
          ]
        },
        {
          title: 'Sfaturi pentru subtitrări corecte',
          paragraphs: [
            'Subtitrările automate sunt atât de bune cât e sunetul din care provin. Un microfon aproape de vorbitor, o cameră liniștită și o singură persoană care vorbește odată dau cea mai exactă transcriere. Muzica de fundal peste voce face cuvintele mai greu de recunoscut, așa că ține-o încet sau adaug-o după înregistrare.',
            'Înainte să publici, citește o dată subtitrările. Numele de persoane și branduri, denumirile de produse și termenii de specialitate sunt cuvintele care au cel mai des nevoie de o corectură, iar corectarea lor în text durează câteva secunde.',
            'Ține subtitrările scurte pe ecran. Câteva cuvinte odată se urmăresc mai ușor pe telefon decât propozițiile întregi și lasă fața vorbitorului la vedere.'
          ]
        },
        {
          title: 'Parte din tot fluxul de lucru',
          paragraphs: [
            'Subtitrările nu sunt un pas separat de export. Se creează odată cu selecția clipurilor și încadrarea verticală și vin cu clipul când îl descarci sau îl publici pe Instagram, Facebook, TikTok și YouTube Shorts.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Pot edita subtitrările generate?',
          answer: 'Da. Poți corecta orice cuvânt înainte de export, de exemplu nume, branduri sau termeni tehnici.'
        },
        {
          question: 'Ce limbi sunt suportate?',
          answer:
            'Subtitrările urmează limba vorbită în video. Interfața Sneep Cut este disponibilă în română, engleză și spaniolă.'
        },
        {
          question: 'Subtitrările sunt incluse în planul gratuit?',
          answer: 'Da. Subtitrările automate fac parte din toate planurile, inclusiv cel gratuit. Planurile plătite adaugă mai multe stiluri.'
        },
        {
          question: 'Subtitrările sunt integrate în video?',
          answer:
            'Da, subtitrările fac parte din clipul exportat, așa că apar pe orice rețea, inclusiv pe cele care nu citesc fișiere de subtitrare.'
        }
      ]
    },
    'youtube-to-shorts': {
      navLabel: 'Din YouTube în Shorts',
      metaTitle: 'Transformă videoclipurile de pe YouTube în Shorts | Sneep Cut',
      metaDescription:
        'Alege videoclipuri de pe canalul tău de YouTube și transformă-le în Shorts, Reels și TikTok-uri, cu momente alese de AI, încadrare verticală și subtitrări.',
      eyebrow: 'Din YouTube în Shorts',
      title: 'Transformă videoclipurile de pe canalul tău de YouTube în Shorts',
      lead:
        'Canalul tău are deja ore de material bun. Alegi videoclipurile pe care le vrei, iar Sneep Cut transformă cele mai bune momente în clipuri verticale pentru YouTube Shorts, Reels și TikTok.',
      imageAlt: 'Ana pune un video într-un laptop, iar Radu îi arată telefonul',
      highlights: [
        {
          title: 'Alegi direct de pe canal',
          text: 'Conectezi canalul și alegi până la 10 videoclipuri odată. Fără descărcări și reîncărcări.'
        },
        {
          title: 'Momentele sunt alese pentru tine',
          text: 'AI-ul găsește părțile din fiecare video care funcționează ca Shorts de sine stătătoare.'
        },
        {
          title: 'Înapoi pe YouTube și mai departe',
          text: 'Publici clipurile ca Shorts, dar și pe Instagram, Facebook și TikTok.'
        }
      ],
      sections: [
        {
          title: 'De ce să transformi videoclipurile lungi în Shorts',
          paragraphs: [
            'Shorts-urile ajung la oameni care nu ți-au văzut niciodată canalul. Un Short bun e o mostră din ce oferă videoclipurile tale lungi și le dă noilor privitori un motiv să se aboneze și să vadă mai mult.',
            'Arhiva canalului e cel mai simplu loc de unde să începi. Videoclipurile publicate acum câteva luni conțin încă sfaturi, povești și opinii care pot funcționa din nou ca clipuri scurte.'
          ]
        },
        {
          title: 'Cum funcționează cu canalul tău',
          paragraphs: [
            'Îți conectezi canalul de YouTube și alegi videoclipurile pe care vrei să le folosești, până la 10 odată. Pentru un singur videoclip poți și să-i lipești linkul, dacă este public sau nelistat. Folosește doar videoclipuri care îți aparțin sau pentru care ai permisiune.',
            'Fiecare video ales trece prin același proces ca o încărcare: transcriere, selecția momentelor, încadrare verticală cu vorbitorul în cadru și subtitrări sincronizate.'
          ]
        },
        {
          title: 'Shorts care arată ca restul canalului tău',
          paragraphs: [
            'Un kit de brand păstrează culorile, fonturile și watermark-ul tău pe fiecare Short, ca privitorii să-ți recunoască conținutul în feed. Stilurile de subtitrare sunt făcute pentru video vertical și rămân lizibile pe telefon.'
          ]
        },
        {
          title: 'Unde găsești Shorts în arhiva canalului',
          paragraphs: [
            'Începe cu videoclipurile care au mers deja bine. Subiectele lor au interes dovedit, iar o versiune scurtă poate duce acel interes la oameni care n-au văzut originalul.',
            'Caută videoclipuri cu liste, pași și răspunsuri: „trei greșeli”, „cum fac eu”, o întrebare de la un abonat. Fiecare punct dintr-o listă sau fiecare răspuns e adesea un Short complet. Videoclipurile de tip întrebări și răspunsuri și transmisiunile live sunt și ele pline de răspunsuri scurte și directe.',
            'Conținutul care nu se învechește e alegerea cea mai sigură. Un sfat care e valabil și azi face un Short bun chiar dacă videoclipul original are doi ani, în timp ce știrile și videoclipurile legate de un anumit moment e mai bine să rămână cum sunt.'
          ]
        },
        {
          title: 'Publici peste tot dintr-un singur loc',
          paragraphs: [
            'Când clipurile sunt gata, le verifici și le publici înapoi pe YouTube ca Shorts. Aceleași clipuri pot merge pe Instagram Reels, Facebook și TikTok, imediat sau programat.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Pot lipi un link de YouTube?',
          answer:
            'Da. Lipești linkul unui singur videoclip public sau nelistat. Videoclipurile private, playlisturile și transmisiunile aflate în direct nu sunt acceptate. Folosește doar videoclipuri care îți aparțin sau pentru care ai permisiune.'
        },
        {
          question: 'Câte videoclipuri pot alege odată?',
          answer: 'Până la 10 videoclipuri de pe canalul tău într-o singură selecție.'
        },
        {
          question: 'Trebuie să-mi descarc mai întâi videoclipurile?',
          answer: 'Nu. Le alegi de pe canal direct din Sneep Cut sau lipești un link. Dacă preferi, poți încărca și fișiere de pe calculator.'
        },
        {
          question: 'Pot publica Shorts-urile direct pe YouTube?',
          answer: 'Da. Îți conectezi contul de YouTube și publici imediat sau programezi Shorts-urile pentru mai târziu.'
        }
      ]
    },
    'schedule-social-posts': {
      navLabel: 'Programarea postărilor',
      metaTitle: 'Programează Reels, TikTok și Shorts dintr-un loc | Sneep Cut',
      metaDescription:
        'Publică și programează clipurile pe Instagram, Facebook, TikTok și YouTube Shorts dintr-un singur calendar, imediat după ce le creezi în Sneep Cut.',
      eyebrow: 'Programarea postărilor',
      title: 'Programează clipurile pe toate rețelele dintr-un singur calendar',
      lead:
        'Să creezi clipurile e doar jumătate din treabă. Sneep Cut te lasă să le publici sau să le programezi pe Instagram, Facebook, TikTok și YouTube Shorts din același loc în care le-ai făcut.',
      imageAlt: 'Ana trimite avioane de hârtie din telefon, Radu se uită după ele',
      highlights: [
        {
          title: 'Patru rețele',
          text: 'Instagram, Facebook, TikTok și YouTube Shorts, conectate o singură dată.'
        },
        {
          title: 'Acum sau mai târziu',
          text: 'Publici imediat sau alegi ziua și ora pentru fiecare postare.'
        },
        {
          title: 'Un singur calendar',
          text: 'Vezi toată săptămâna de postări dintr-o privire și le muți când se schimbă planurile.'
        }
      ],
      sections: [
        {
          title: 'De ce să programezi în loc să postezi de mână',
          paragraphs: [
            'Să postezi constant contează mai mult decât să postezi mult. Când clipurile sunt programate din timp, o săptămână aglomerată nu-ți strică ritmul, iar fiecare rețea primește conținut la orele potrivite pentru publicul tău.',
            'De mână, asta înseamnă să descarci fiecare clip, să deschizi patru aplicații și să scrii aceeași postare de patru ori. Programarea dintr-un singur loc elimină munca repetitivă.'
          ]
        },
        {
          title: 'De la clip la postare programată',
          paragraphs: [
            'Când clipurile sunt gata, alegi unde merge fiecare și când. Scrii textul postării, alegi rețelele și fie publici imediat, fie setezi o dată și o oră.',
            'Pentru că programarea stă lângă crearea clipurilor, nu există un pas de export și reîncărcare între ele: clipul pe care l-ai aprobat e clipul care se postează.'
          ]
        },
        {
          title: 'Planifici săptămâna în calendarul de conținut',
          paragraphs: [
            'Calendarul de conținut, inclus în Pro, Agency și în planurile doar pentru publicare, arată fiecare postare programată pe zile, pe toate rețelele. Poți împărți clipurile dintr-un video lung pe toată săptămâna, poți umple golurile și poți muta o postare când apare ceva mai urgent.',
            'Agențiile și echipele pot ține fiecare brand în propriul proiect de publicare, cu propriile conturi conectate, și văd ce se publică și când.'
          ]
        },
        {
          title: 'Un plan simplu pe o săptămână, dintr-un singur video',
          paragraphs: [
            'O singură înregistrare lungă ajunge pentru o săptămână întreagă. Fă cinci sau șase clipuri din ea, apoi programează câte un clip pe zi în loc să le postezi pe toate deodată. Fiecare clip își are momentul lui în feed, iar publicul te vede în fiecare zi.',
            'Postează același clip pe mai multe rețele deodată. Ține textul postării scurt și direct: pe telefon, cei mai mulți oameni decid în prima secundă dacă se mai uită, iar mesajul trebuie să-l ducă clipul.',
            'Păstrează un ritm fix, de exemplu un video lung nou în fiecare luni și clipurile lui de marți până duminică. Când filmarea și postarea urmează același plan în fiecare săptămână, constanța nu mai depinde de cât de ocupat ești.'
          ]
        },
        {
          title: 'Conturi conectate în siguranță',
          paragraphs: [
            'Fiecare rețea se conectează prin autentificarea ei oficială și o poți deconecta oricând. Datele sunt criptate în tranzit și la stocare, iar datele tale le poți exporta sau șterge oricând vrei.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Pe ce rețele pot publica?',
          answer: 'Instagram, Facebook, TikTok și YouTube Shorts.'
        },
        {
          question: 'Pot publica clipuri pe care nu le-am făcut în Sneep Cut?',
          answer: 'Da. Clipurile făcute în Sneep Cut ajung direct în postare, iar când creezi o postare poți încărca și fișierele tale.'
        },
        {
          question: 'Ce plan include calendarul de conținut?',
          answer: 'Calendarul de conținut este inclus în Pro, Agency și în planurile doar pentru publicare, potrivite dacă ai deja videoclipurile. Pe pagina de prețuri vezi tot ce include fiecare plan.'
        },
        {
          question: 'Pot modifica o postare programată?',
          answer: 'Da. Poți edita, reprograma sau anula o postare înainte să fie publicată.'
        }
      ]
    },
    ...roUseCases,
    ...roAlternatives
  }
}
