import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const instagramReelsLength: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.instagramRecord, SOURCES.instagramSize],
  tools: ['long-video-to-shorts', 'ai-video-clipper'],
  related: ['video-length', 'best-time-to-post-instagram', 'tiktok-video-length'],
  copy: {
    en: {
      navLabel: 'How long a reel can be',
      metaTitle: 'How long can an Instagram reel be? 20 minutes, but 3 matter',
      metaDescription:
        'An Instagram reel can last up to 20 minutes, but reels over 3 minutes are not recommended to new audiences. How to choose the length and split long videos.',
      title: 'How long can an Instagram reel be?',
      answer:
        'An Instagram reel can last up to 20 minutes. Instagram says that reels longer than 3 minutes are not recommended to people who do not follow you, so keep a reel under 3 minutes if you want new viewers to find it.',
      table: {
        caption: 'Instagram reel length',
        columns: ['Length', 'Who can see it', 'Good for'],
        rows: [
          ['Up to 3 minutes', 'Followers and new audiences', 'Reaching people who do not know you yet'],
          ['3 to 20 minutes', 'Mostly your followers', 'Tutorials and talks for an existing audience'],
          ['Over 20 minutes', 'Not possible as a reel', 'Split it into several reels']
        ]
      },
      sections: [
        {
          title: 'Why 3 minutes is the real limit',
          paragraphs: [
            'Instagram allows long reels, but recommendations decide how many new people see a reel. A reel over 3 minutes is not recommended to new audiences, so it mostly reaches people who already follow you.',
            'If your goal is growth, treat 3 minutes as the ceiling. If your goal is to serve the audience you already have, a longer reel can still be useful.'
          ]
        },
        {
          title: 'How to choose the length of a reel',
          points: [
            'One reel, one idea. If you explain two things, post two reels.',
            'Open with the result or the question, not with an introduction.',
            'Cut pauses, repeated sentences and the long goodbye before you cut content.',
            'Look at the reels you already posted and note where viewers leave.'
          ]
        },
        {
          title: 'Turning a long video into reels',
          paragraphs: [
            'A long recording, such as a podcast, a talk or a live stream, usually contains several moments that stand on their own. Each of them can become a reel of under a minute or two.',
            'Several short reels from one recording give you more chances to be recommended than one long reel that only your followers will see.'
          ]
        },
        {
          title: 'Before you post',
          steps: [
            'Export the reel vertically, in 9:16, so it fills the phone screen.',
            'Keep text and faces away from the bottom of the frame, where the caption and buttons sit.',
            'Add captions for people who watch without sound.',
            'Choose a cover that shows what the reel is about.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Can I post a 10-minute reel?',
          answer: 'Yes. Reels can last up to 20 minutes, but a 10-minute reel will mostly be shown to your followers, not to new people.'
        },
        {
          question: 'Is a short reel always better?',
          answer: 'No. The right length is the one people watch to the end. A 90-second reel that holds attention beats a 15-second one that people skip.'
        },
        {
          question: 'Does the same length work on Facebook?',
          answer: 'Under 90 seconds is the safe choice, because some publishing tools that post reels to a Facebook Page accept only 3 to 90 seconds.'
        }
      ]
    },
    ro: {
      navLabel: 'Cât poate dura un Reel',
      metaTitle: 'Cât poate dura un Reel pe Instagram? 20 de minute, dar contează 3',
      metaDescription:
        'Un Reel pe Instagram poate dura până la 20 de minute, dar cele de peste 3 minute nu sunt recomandate oamenilor noi. Cum alegi durata și cum împarți clipurile lungi.',
      title: 'Cât poate dura un Reel pe Instagram?',
      answer:
        'Un Reel pe Instagram poate dura până la 20 de minute. Instagram spune că Reel-urile mai lungi de 3 minute nu sunt recomandate oamenilor care nu te urmăresc, așa că ține clipul sub 3 minute dacă vrei să te găsească spectatori noi.',
      table: {
        caption: 'Durata unui Reel pe Instagram',
        columns: ['Durată', 'Cine îl poate vedea', 'Bun pentru'],
        rows: [
          ['Până la 3 minute', 'Urmăritorii și oameni noi', 'Să ajungi la cei care nu te cunosc încă'],
          ['Între 3 și 20 de minute', 'Mai ales urmăritorii', 'Tutoriale și discursuri pentru publicul tău'],
          ['Peste 20 de minute', 'Nu se poate ca Reel', 'Împarte-l în mai multe Reel-uri']
        ]
      },
      sections: [
        {
          title: 'De ce limita reală e de 3 minute',
          paragraphs: [
            'Instagram permite Reel-uri lungi, dar recomandările decid câți oameni noi văd un clip. Un Reel de peste 3 minute nu e recomandat publicului nou, așa că ajunge mai ales la cei care te urmăresc deja.',
            'Dacă vrei să crești, consideră 3 minute plafonul. Dacă vrei să servești publicul pe care îl ai deja, un Reel mai lung poate fi totuși util.'
          ]
        },
        {
          title: 'Cum alegi durata unui Reel',
          points: [
            'Un Reel, o idee. Dacă explici două lucruri, postează două Reel-uri.',
            'Începe cu rezultatul sau cu întrebarea, nu cu o introducere.',
            'Taie pauzele, frazele repetate și rămas-bunul lung înainte să tai din conținut.',
            'Uită-te la Reel-urile postate deja și notează unde pleacă spectatorii.'
          ]
        },
        {
          title: 'Cum faci Reel-uri dintr-un video lung',
          paragraphs: [
            'O înregistrare lungă, cum ar fi un podcast, o predică, un discurs sau un live, conține de obicei mai multe momente care stau singure în picioare. Fiecare poate deveni un Reel de un minut sau două.',
            'Mai multe Reel-uri scurte dintr-o singură înregistrare îți dau mai multe șanse să fii recomandat decât un Reel lung pe care îl văd doar urmăritorii.'
          ]
        },
        {
          title: 'Înainte să postezi',
          steps: [
            'Exportă Reel-ul vertical, în 9:16, ca să umple ecranul telefonului.',
            'Ține textul și fețele departe de partea de jos a cadrului, unde stau descrierea și butoanele.',
            'Adaugă subtitrări pentru cei care se uită fără sunet.',
            'Alege o copertă care arată despre ce e clipul.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Pot posta un Reel de 10 minute?',
          answer: 'Da. Reel-urile pot avea până la 20 de minute, dar unul de 10 minute va fi arătat mai ales urmăritorilor, nu oamenilor noi.'
        },
        {
          question: 'Un Reel scurt e mereu mai bun?',
          answer: 'Nu. Durata potrivită e cea pe care oamenii o văd până la capăt. Un Reel de 90 de secunde care ține atenția bate unul de 15 secunde pe care lumea îl sare.'
        },
        {
          question: 'Aceeași durată merge și pe Facebook?',
          answer: 'Sub 90 de secunde e alegerea sigură, pentru că unele unelte care publică Reel-uri pe o pagină de Facebook acceptă doar între 3 și 90 de secunde.'
        }
      ]
    },
    es: {
      navLabel: 'Cuánto puede durar un reel',
      metaTitle: '¿Cuánto puede durar un reel de Instagram? 20 minutos, pero importan 3',
      metaDescription:
        'Un reel de Instagram puede durar hasta 20 minutos, pero los de más de 3 minutos no se recomiendan a público nuevo. Cómo elegir la duración y dividir videos largos.',
      title: '¿Cuánto puede durar un reel de Instagram?',
      answer:
        'Un reel de Instagram puede durar hasta 20 minutos. Instagram indica que los reels de más de 3 minutos no se recomiendan a personas que no te siguen, así que mantén el reel por debajo de 3 minutos si quieres que te encuentren espectadores nuevos.',
      table: {
        caption: 'Duración de un reel de Instagram',
        columns: ['Duración', 'Quién puede verlo', 'Sirve para'],
        rows: [
          ['Hasta 3 minutos', 'Seguidores y público nuevo', 'Llegar a quien todavía no te conoce'],
          ['De 3 a 20 minutos', 'Sobre todo tus seguidores', 'Tutoriales y charlas para tu público actual'],
          ['Más de 20 minutos', 'No es posible como reel', 'Divídelo en varios reels']
        ]
      },
      sections: [
        {
          title: 'Por qué el límite real son 3 minutos',
          paragraphs: [
            'Instagram permite reels largos, pero las recomendaciones deciden cuántas personas nuevas ven un reel. Un reel de más de 3 minutos no se recomienda a público nuevo, así que llega sobre todo a quien ya te sigue.',
            'Si tu objetivo es crecer, toma 3 minutos como techo. Si quieres atender al público que ya tienes, un reel más largo puede seguir siendo útil.'
          ]
        },
        {
          title: 'Cómo elegir la duración de un reel',
          points: [
            'Un reel, una idea. Si explicas dos cosas, publica dos reels.',
            'Empieza por el resultado o la pregunta, no por una introducción.',
            'Corta pausas, frases repetidas y la despedida larga antes de cortar contenido.',
            'Revisa los reels que ya publicaste y anota dónde se van los espectadores.'
          ]
        },
        {
          title: 'Cómo sacar reels de un video largo',
          paragraphs: [
            'Una grabación larga, como un pódcast, una charla o un directo, suele tener varios momentos que se entienden solos. Cada uno puede convertirse en un reel de uno o dos minutos.',
            'Varios reels cortos de una sola grabación te dan más oportunidades de ser recomendado que un reel largo que solo verán tus seguidores.'
          ]
        },
        {
          title: 'Antes de publicar',
          steps: [
            'Exporta el reel en vertical, en 9:16, para que ocupe toda la pantalla del móvil.',
            'Deja el texto y las caras lejos de la parte inferior, donde están la descripción y los botones.',
            'Añade subtítulos para quien mira sin sonido.',
            'Elige una portada que muestre de qué trata el reel.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Puedo publicar un reel de 10 minutos?',
          answer: 'Sí. Los reels pueden durar hasta 20 minutos, pero uno de 10 minutos se mostrará sobre todo a tus seguidores, no a personas nuevas.'
        },
        {
          question: '¿Un reel corto siempre es mejor?',
          answer: 'No. La duración correcta es la que la gente ve hasta el final. Un reel de 90 segundos que mantiene la atención supera a uno de 15 segundos que se salta.'
        },
        {
          question: '¿La misma duración sirve en Facebook?',
          answer: 'Menos de 90 segundos es la opción segura, porque algunas herramientas que publican reels en una página de Facebook solo aceptan de 3 a 90 segundos.'
        }
      ]
    }
  }
}
