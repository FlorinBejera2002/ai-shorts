import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const bestTimeToPostTiktok: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.bufferTimeTiktok, SOURCES.sproutTimeTiktok, SOURCES.tiktokStudio],
  tools: ['schedule-social-posts', 'for/creators'],
  related: ['best-time-to-post', 'schedule-tiktok-videos', 'tiktok-video-length'],
  copy: {
    en: {
      navLabel: 'Best time to post on TikTok',
      metaTitle: 'Best time to post on TikTok, for every day (2026)',
      metaDescription:
        'The three best hours for each day of the week on TikTok, from 7.1 million posts, why another study disagrees and how to find the hours of your own audience.',
      title: 'The best time to post on TikTok, day by day',
      answer:
        'In Buffer’s study of 7.1 million TikTok posts, the single best slot was Sunday at 9:00, and Saturday was the strongest day. Each day has its own best hour, listed below in your audience’s local time.',
      table: {
        caption: 'Best hours on TikTok, in your audience’s local time',
        columns: ['Day', 'Best hour', 'Also good'],
        rows: [
          ['Monday', '13:00', '11:00, 8:00'],
          ['Tuesday', '6:00', '22:00, 7:00'],
          ['Wednesday', '22:00', '6:00, 21:00'],
          ['Thursday', '13:00', '22:00, 6:00'],
          ['Friday', '18:00', '22:00, 20:00'],
          ['Saturday', '17:00', '16:00, 15:00'],
          ['Sunday', '9:00', '13:00, 12:00']
        ]
      },
      sections: [
        {
          title: 'What the numbers measure',
          paragraphs: [
            'Buffer compared the median engagement rate of more than 7.1 million TikTok videos, carousels and photo posts. The hours are already adjusted to local time, so 9:00 means 9:00 where your viewers live.',
            'Saturday came first, followed by Monday. Wednesday and Thursday were quieter overall, and the early afternoon, between 12:00 and 17:00, was generally weaker on weekdays.'
          ]
        },
        {
          title: 'Another study says almost the opposite',
          paragraphs: [
            'Sprout Social looked at about 2 billion engagements from 307,000 profiles between November 2025 and February 2026. It recommends Tuesday to Thursday between 14:00 and 18:00 and suggests avoiding the weekend.',
            'Both can be right. They measure different accounts, different periods and different definitions of engagement. That is the best argument for treating any table as a first guess and testing it on your own account.'
          ]
        },
        {
          title: 'Find your own hours in TikTok Studio',
          steps: [
            'Open TikTok Studio, go to Analytics and choose the Viewers tab.',
            'Note the hours and days when most of your viewers are active.',
            'Pick two slots: one from the table above and one from your data.',
            'Post similar videos in both slots for four weeks.',
            'Compare views and watch time 48 hours after each post, then keep the winner.'
          ]
        },
        {
          title: 'Timing is a boost, not a fix',
          points: [
            'A strong first second matters more than the hour.',
            'A rhythm you can keep beats a perfect hour you miss.',
            'Answering the first comments helps the video in its first hours.',
            'Scheduling the week in advance keeps the hours steady when you are busy.'
          ]
        }
      ],
      faqs: [
        {
          question: 'What is the best day to post on TikTok?',
          answer: 'Saturday in Buffer’s data, with Sunday at 9:00 as the strongest single hour. Sprout Social found the middle of the week stronger, so test both.'
        },
        {
          question: 'Is it bad to post on TikTok in the afternoon?',
          answer: 'Not bad, but Buffer found weekday afternoons between 12:00 and 17:00 generally weaker than mornings and evenings.'
        },
        {
          question: 'Which time zone should I use?',
          answer: 'The one where most of your viewers live. TikTok Studio shows where your viewers are.'
        }
      ]
    },
    ro: {
      navLabel: 'Când să postezi pe TikTok',
      metaTitle: 'Când să postezi pe TikTok: cele mai bune ore, pe zile (2026)',
      metaDescription:
        'Cele mai bune trei ore pentru fiecare zi pe TikTok, din 7,1 milioane de postări, de ce alt studiu spune altceva și cum găsești orele publicului tău.',
      title: 'Când să postezi pe TikTok: cele mai bune ore, zi de zi',
      answer:
        'În studiul Buffer pe 7,1 milioane de postări TikTok, cea mai bună oră a fost duminică la 9:00, iar sâmbăta a fost cea mai bună zi. Fiecare zi are ora ei, trecută mai jos la ora locală a publicului tău.',
      table: {
        caption: 'Cele mai bune ore pe TikTok, la ora locală a publicului',
        columns: ['Ziua', 'Cea mai bună oră', 'Tot bune'],
        rows: [
          ['Luni', '13:00', '11:00, 8:00'],
          ['Marți', '6:00', '22:00, 7:00'],
          ['Miercuri', '22:00', '6:00, 21:00'],
          ['Joi', '13:00', '22:00, 6:00'],
          ['Vineri', '18:00', '22:00, 20:00'],
          ['Sâmbătă', '17:00', '16:00, 15:00'],
          ['Duminică', '9:00', '13:00, 12:00']
        ]
      },
      sections: [
        {
          title: 'Ce măsoară cifrele',
          paragraphs: [
            'Buffer a comparat rata medie de interacțiune a peste 7,1 milioane de videoclipuri, carusele și postări cu poze de pe TikTok. Orele sunt deja ajustate la ora locală, deci 9:00 înseamnă 9:00 acolo unde stau cei care te urmăresc.',
            'Pe primul loc a fost sâmbăta, urmată de luni. Miercurea și joia au fost mai liniștite, iar în zilele lucrătoare intervalul 12:00–17:00 a fost în general mai slab.'
          ]
        },
        {
          title: 'Alt studiu spune aproape contrariul',
          paragraphs: [
            'Sprout Social a analizat circa 2 miliarde de interacțiuni de la 307.000 de profiluri, între noiembrie 2025 și februarie 2026. Recomandă marți–joi, între 14:00 și 18:00, și sugerează să eviți weekendul.',
            'Pot avea dreptate amândouă. Măsoară conturi diferite, perioade diferite și definesc diferit interacțiunea. Tocmai de aceea orice tabel e doar un punct de plecare pe care îl testezi pe contul tău.'
          ]
        },
        {
          title: 'Găsește-ți orele în TikTok Studio',
          steps: [
            'Deschide TikTok Studio, intră la statistici și alege fila despre spectatori.',
            'Notează orele și zilele în care cei mai mulți spectatori sunt activi.',
            'Alege două intervale: unul din tabelul de mai sus și unul din datele tale.',
            'Postează clipuri asemănătoare în ambele intervale, timp de patru săptămâni.',
            'Compară vizualizările și timpul de vizionare la 48 de ore după fiecare postare și păstrează intervalul câștigător.'
          ]
        },
        {
          title: 'Ora ajută, dar nu salvează un clip slab',
          points: [
            'Prima secundă contează mai mult decât ora.',
            'Un ritm pe care îl poți ține bate o oră perfectă pe care o ratezi.',
            'Răspunsurile la primele comentarii ajută clipul în primele ore.',
            'Dacă programezi săptămâna din timp, orele rămân constante și când ești ocupat.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Care e cea mai bună zi pentru postat pe TikTok?',
          answer: 'Sâmbăta, în datele Buffer, iar duminică la 9:00 a fost cea mai bună oră. Sprout Social a găsit mijlocul săptămânii mai bun, așa că testează ambele variante.'
        },
        {
          question: 'E rău să postez pe TikTok după-amiaza?',
          answer: 'Nu e rău, dar Buffer a găsit după-amiezile din zilele lucrătoare, între 12:00 și 17:00, în general mai slabe decât diminețile și serile.'
        },
        {
          question: 'Ce fus orar folosesc?',
          answer: 'Pe cel în care stau cei mai mulți dintre spectatorii tăi. TikTok Studio îți arată unde se află.'
        }
      ]
    },
    es: {
      navLabel: 'Mejor hora para publicar en TikTok',
      metaTitle: 'Mejor hora para publicar en TikTok, día por día (2026)',
      metaDescription:
        'Las tres mejores horas de cada día en TikTok, según 7,1 millones de publicaciones, por qué otro estudio no coincide y cómo encontrar las horas de tu público.',
      title: 'La mejor hora para publicar en TikTok, día por día',
      answer:
        'En el estudio de Buffer sobre 7,1 millones de publicaciones de TikTok, la mejor franja fue el domingo a las 9:00 y el sábado fue el mejor día. Cada día tiene su mejor hora, que verás abajo en la hora local de tu público.',
      table: {
        caption: 'Mejores horas en TikTok, en la hora local de tu público',
        columns: ['Día', 'Mejor hora', 'También buenas'],
        rows: [
          ['Lunes', '13:00', '11:00, 8:00'],
          ['Martes', '6:00', '22:00, 7:00'],
          ['Miércoles', '22:00', '6:00, 21:00'],
          ['Jueves', '13:00', '22:00, 6:00'],
          ['Viernes', '18:00', '22:00, 20:00'],
          ['Sábado', '17:00', '16:00, 15:00'],
          ['Domingo', '9:00', '13:00, 12:00']
        ]
      },
      sections: [
        {
          title: 'Qué miden las cifras',
          paragraphs: [
            'Buffer comparó la tasa media de interacción de más de 7,1 millones de videos, carruseles y publicaciones con fotos de TikTok. Las horas ya están ajustadas a la hora local, así que 9:00 significa 9:00 donde viven tus seguidores.',
            'El sábado quedó primero, seguido del lunes. El miércoles y el jueves fueron más tranquilos, y entre semana la franja de 12:00 a 17:00 fue en general más floja.'
          ]
        },
        {
          title: 'Otro estudio dice casi lo contrario',
          paragraphs: [
            'Sprout Social analizó unos 2000 millones de interacciones de 307.000 perfiles entre noviembre de 2025 y febrero de 2026. Recomienda de martes a jueves, entre las 14:00 y las 18:00, y sugiere evitar el fin de semana.',
            'Los dos pueden tener razón. Miden cuentas distintas, periodos distintos y definen la interacción de otra forma. Por eso cualquier tabla es solo un punto de partida que debes probar en tu propia cuenta.'
          ]
        },
        {
          title: 'Encuentra tus horas en TikTok Studio',
          steps: [
            'Abre TikTok Studio, entra en las estadísticas y elige la pestaña de espectadores.',
            'Anota las horas y los días en que más espectadores están activos.',
            'Elige dos franjas: una de la tabla y otra de tus datos.',
            'Publica videos parecidos en las dos franjas durante cuatro semanas.',
            'Compara visualizaciones y tiempo de reproducción 48 horas después de cada publicación y quédate con la ganadora.'
          ]
        },
        {
          title: 'La hora ayuda, pero no salva un video flojo',
          points: [
            'El primer segundo importa más que la hora.',
            'Un ritmo que puedes mantener gana a una hora perfecta que te saltas.',
            'Responder a los primeros comentarios ayuda al video en sus primeras horas.',
            'Si programas la semana con antelación, las horas se mantienen aunque estés ocupado.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Cuál es el mejor día para publicar en TikTok?',
          answer: 'El sábado, según los datos de Buffer, con el domingo a las 9:00 como mejor hora. Sprout Social encontró mejor la mitad de la semana, así que prueba las dos opciones.'
        },
        {
          question: '¿Es malo publicar en TikTok por la tarde?',
          answer: 'No es malo, pero Buffer vio que las tardes entre semana, de 12:00 a 17:00, rinden en general menos que las mañanas y las noches.'
        },
        {
          question: '¿Qué zona horaria uso?',
          answer: 'La de la mayoría de tus espectadores. TikTok Studio te muestra dónde están.'
        }
      ]
    }
  }
}
