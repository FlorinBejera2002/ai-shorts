import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const sermonClips: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.youtubeThreeMinutes, SOURCES.instagramRecord, SOURCES.tiktokLength],
  tools: ['for/churches-and-speakers', 'auto-captions', 'schedule-social-posts'],
  freeTools: ['romanian-diacritics'],
  related: ['clips-from-live-streams', 'romanian-captions', 'how-often-to-post', 'podcast-clips'],
  copy: {
    en: {
      navLabel: 'Short clips from sermons',
      metaTitle: 'How to make short clips from a sermon, step by step',
      metaDescription:
        'Turn a recorded sermon into short vertical clips for Reels, TikTok and Shorts: which moments to pick, how long to make them, captions, consent and a weekly plan.',
      title: 'How to make short clips from a sermon',
      answer:
        'Record the whole sermon, pick three to six moments that make sense on their own, cut each to 30–90 seconds, crop it vertically around the speaker, add captions and post one clip every day or two during the week.',
      table: {
        caption: 'Moments that work as clips',
        columns: ['Moment', 'Why it works', 'Typical length'],
        rows: [
          ['A short story or example', 'It has a beginning and an end, so it needs no context', '45–90 seconds'],
          ['One clear idea, said in a sentence or two', 'Easy to remember and to share', '20–45 seconds'],
          ['A verse explained simply', 'Answers a question people already have', '30–60 seconds'],
          ['A direct question to the listener', 'Starts conversations in the comments', '15–30 seconds'],
          ['The closing prayer or blessing', 'Fits a calm post at the end of the week', '30–60 seconds']
        ]
      },
      sections: [
        {
          title: 'Choose moments that stand on their own',
          paragraphs: [
            'Someone scrolling past has not heard the rest of the sermon. A good clip starts with a sentence that makes sense without anything before it and ends when the thought is complete. If you need to explain what came before, it is the wrong moment.',
            'Listen for stories, sharp sentences and answers to common questions. Most sermons of 30–45 minutes contain three to six such moments.'
          ]
        },
        {
          title: 'Step by step',
          steps: [
            'Record the sermon with clear sound; a microphone close to the speaker matters more than the camera.',
            'Note the minutes of the strongest moments during or right after the service.',
            'Cut each moment so it starts on the first sentence of the idea, without "as I said earlier".',
            'Crop to 9:16 and keep the speaker in the frame when they move.',
            'Add captions; many people watch with the sound off. Check names, Bible references and the Romanian letters.',
            'Write a short title on the clip or in the description that says what the clip is about.',
            'Schedule the clips over the week instead of posting them all on Sunday.'
          ]
        },
        {
          title: 'Consent, music and faces',
          points: [
            'Ask the speaker before posting, and agree on which topics stay out of clips.',
            'Avoid close shots of people in the congregation, especially children, unless they have agreed.',
            'Worship songs are often protected by copyright. Cut the singing out of the clip or check that your licence covers posting it online.'
          ]
        },
        {
          title: 'How long and how often',
          paragraphs: [
            'Instagram, TikTok and YouTube all accept vertical clips of several minutes, but short clips of 30–90 seconds are easier to watch to the end. Keep longer clips for strong stories.',
            'One clip a day, or every other day, keeps the sermon present during the week and gives people who missed the service a reason to come back to the full recording.'
          ]
        }
      ],
      faqs: [
        {
          question: 'How many clips can I get from one sermon?',
          answer: 'Usually three to six good clips from a sermon of 30–45 minutes. Choose fewer, stronger clips rather than many weak ones.'
        },
        {
          question: 'Do I need a professional camera?',
          answer: 'No. A phone on a stand and a clip-on microphone are enough. Clear sound matters more than image quality.'
        },
        {
          question: 'Can Sneep Cut find the moments for me?',
          answer: 'Yes. Sneep Cut transcribes the sermon, suggests the strongest moments, crops them vertically, adds captions and schedules them to Instagram, Facebook, TikTok and YouTube Shorts. You review each clip before it is posted.'
        }
      ]
    },
    ro: {
      navLabel: 'Clipuri scurte din predici',
      metaTitle: 'Cum faci clipuri scurte din predici, pas cu pas',
      metaDescription:
        'Transformă o predică înregistrată în clipuri verticale pentru Reels, TikTok și Shorts: ce momente alegi, cât de lungi le faci, subtitrări, acord și un plan pe săptămână.',
      title: 'Cum faci clipuri scurte din predici',
      answer:
        'Înregistrează toată predica, alege trei până la șase momente care se înțeleg singure, taie-le la 30–90 de secunde, încadrează-le vertical pe vorbitor, adaugă subtitrări și postează câte un clip la una-două zile, pe parcursul săptămânii.',
      table: {
        caption: 'Momente care merg ca clipuri',
        columns: ['Momentul', 'De ce merge', 'Durata obișnuită'],
        rows: [
          ['O poveste sau un exemplu scurt', 'Are început și sfârșit, deci nu cere context', '45–90 de secunde'],
          ['O idee clară, spusă în una-două fraze', 'Se ține minte și se distribuie ușor', '20–45 de secunde'],
          ['Un verset explicat simplu', 'Răspunde la o întrebare pe care oamenii o au deja', '30–60 de secunde'],
          ['O întrebare directă către ascultător', 'Pornește discuții în comentarii', '15–30 de secunde'],
          ['Rugăciunea de final sau binecuvântarea', 'Se potrivește la o postare liniștită la final de săptămână', '30–60 de secunde']
        ]
      },
      sections: [
        {
          title: 'Alege momente care se înțeleg singure',
          paragraphs: [
            'Cine dă scroll nu a auzit restul predicii. Un clip bun începe cu o frază care are sens fără ce a fost înainte și se termină când gândul e complet. Dacă trebuie să explici ce s-a spus înainte, momentul nu e potrivit.',
            'Ascultă după povești, fraze puternice și răspunsuri la întrebări frecvente. Cele mai multe predici de 30–45 de minute au între trei și șase astfel de momente.'
          ]
        },
        {
          title: 'Pas cu pas',
          steps: [
            'Înregistrează predica cu sunet clar; un microfon aproape de vorbitor contează mai mult decât camera.',
            'Notează minutele celor mai bune momente în timpul slujbei sau imediat după.',
            'Taie fiecare moment astfel încât să înceapă cu prima frază a ideii, fără „cum spuneam mai devreme”.',
            'Încadrează la 9:16 și păstrează vorbitorul în cadru când se mișcă.',
            'Adaugă subtitrări, pentru că mulți se uită fără sunet. Verifică numele, trimiterile biblice și diacriticele.',
            'Scrie un titlu scurt pe clip sau în descriere, care spune despre ce e clipul.',
            'Programează clipurile pe parcursul săptămânii, în loc să le postezi pe toate duminică.'
          ]
        },
        {
          title: 'Acord, muzică și chipuri',
          points: [
            'Întreabă vorbitorul înainte să postezi și stabiliți ce subiecte nu intră în clipuri.',
            'Evită cadrele apropiate cu oameni din sală, mai ales cu copii, dacă nu și-au dat acordul.',
            'Cântările de laudă sunt adesea protejate de drepturi de autor. Scoate cântarea din clip sau verifică dacă licența voastră acoperă postarea online.'
          ]
        },
        {
          title: 'Cât de lungi și cât de des',
          paragraphs: [
            'Instagram, TikTok și YouTube acceptă clipuri verticale de câteva minute, dar clipurile de 30–90 de secunde sunt mai ușor de urmărit până la capăt. Păstrează clipurile mai lungi pentru poveștile puternice.',
            'Un clip pe zi sau la două zile ține predica prezentă toată săptămâna și le dă celor care au lipsit un motiv să revină la înregistrarea completă.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Câte clipuri pot scoate dintr-o predică?',
          answer: 'De obicei trei până la șase clipuri bune dintr-o predică de 30–45 de minute. Alege mai puține clipuri, dar mai puternice, decât multe slabe.'
        },
        {
          question: 'Am nevoie de o cameră profesională?',
          answer: 'Nu. Un telefon pe un suport și un microfon cu clips sunt suficiente. Sunetul clar contează mai mult decât calitatea imaginii.'
        },
        {
          question: 'Poate Sneep Cut să găsească momentele în locul meu?',
          answer: 'Da. Sneep Cut transcrie predica, propune cele mai bune momente, le încadrează vertical, adaugă subtitrări și le programează pe Instagram, Facebook, TikTok și YouTube Shorts. Tu verifici fiecare clip înainte să fie postat.'
        }
      ]
    },
    es: {
      navLabel: 'Clips cortos de sermones',
      metaTitle: 'Cómo hacer clips cortos de un sermón, paso a paso',
      metaDescription:
        'Convierte un sermón grabado en clips verticales para Reels, TikTok y Shorts: qué momentos elegir, qué duración darles, subtítulos, permisos y un plan semanal.',
      title: 'Cómo hacer clips cortos de un sermón',
      answer:
        'Graba el sermón completo, elige de tres a seis momentos que se entiendan solos, córtalos a 30–90 segundos, encuádralos en vertical sobre quien habla, añade subtítulos y publica un clip cada uno o dos días durante la semana.',
      table: {
        caption: 'Momentos que funcionan como clips',
        columns: ['Momento', 'Por qué funciona', 'Duración habitual'],
        rows: [
          ['Una historia o un ejemplo breve', 'Tiene principio y final, así que no necesita contexto', '45–90 segundos'],
          ['Una idea clara, dicha en una o dos frases', 'Se recuerda y se comparte con facilidad', '20–45 segundos'],
          ['Un versículo explicado con sencillez', 'Responde a una pregunta que la gente ya tiene', '30–60 segundos'],
          ['Una pregunta directa al oyente', 'Abre conversaciones en los comentarios', '15–30 segundos'],
          ['La oración final o la bendición', 'Encaja en una publicación tranquila al final de la semana', '30–60 segundos']
        ]
      },
      sections: [
        {
          title: 'Elige momentos que se entiendan solos',
          paragraphs: [
            'Quien pasa por el feed no ha oído el resto del sermón. Un buen clip empieza con una frase que tiene sentido sin lo anterior y termina cuando la idea está completa. Si hace falta explicar lo que se dijo antes, no es el momento adecuado.',
            'Busca historias, frases contundentes y respuestas a preguntas frecuentes. La mayoría de los sermones de 30–45 minutos tienen entre tres y seis momentos así.'
          ]
        },
        {
          title: 'Paso a paso',
          steps: [
            'Graba el sermón con buen sonido; un micrófono cerca de quien habla importa más que la cámara.',
            'Anota los minutos de los mejores momentos durante el culto o justo después.',
            'Corta cada momento para que empiece en la primera frase de la idea, sin «como decía antes».',
            'Encuadra en 9:16 y mantén a quien habla en el plano cuando se mueve.',
            'Añade subtítulos, porque mucha gente ve los videos sin sonido. Revisa nombres y citas bíblicas.',
            'Escribe un título corto en el clip o en la descripción que diga de qué trata.',
            'Programa los clips a lo largo de la semana en lugar de publicarlos todos el domingo.'
          ]
        },
        {
          title: 'Permisos, música y rostros',
          points: [
            'Pide permiso a quien predica antes de publicar y acordad qué temas no entran en los clips.',
            'Evita los primeros planos de personas de la congregación, sobre todo de niños, si no han dado su consentimiento.',
            'Los cantos de alabanza suelen tener derechos de autor. Quita el canto del clip o comprueba que vuestra licencia cubre la publicación en internet.'
          ]
        },
        {
          title: 'Cuánto deben durar y cada cuánto publicar',
          paragraphs: [
            'Instagram, TikTok y YouTube aceptan clips verticales de varios minutos, pero los de 30–90 segundos se ven más fácilmente hasta el final. Guarda los clips largos para las historias más fuertes.',
            'Un clip al día, o cada dos días, mantiene el sermón presente toda la semana y da a quien faltó un motivo para volver a la grabación completa.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Cuántos clips puedo sacar de un sermón?',
          answer: 'Normalmente de tres a seis buenos clips de un sermón de 30–45 minutos. Mejor pocos clips fuertes que muchos flojos.'
        },
        {
          question: '¿Necesito una cámara profesional?',
          answer: 'No. Un móvil en un soporte y un micrófono de solapa son suficientes. Un sonido claro importa más que la calidad de imagen.'
        },
        {
          question: '¿Puede Sneep Cut encontrar los momentos por mí?',
          answer: 'Sí. Sneep Cut transcribe el sermón, propone los mejores momentos, los encuadra en vertical, añade subtítulos y los programa en Instagram, Facebook, TikTok y YouTube Shorts. Tú revisas cada clip antes de publicarlo.'
        }
      ]
    }
  }
}
