import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const bestTimeToPostInstagram: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.bufferTimeInstagram, SOURCES.instagramSchedule],
  tools: ['schedule-social-posts', 'for/creators'],
  related: ['best-time-to-post', 'instagram-reels-length', 'how-often-to-post'],
  copy: {
    en: {
      navLabel: 'Best time to post on Instagram',
      metaTitle: 'Best time to post on Instagram, for every day (2026)',
      metaDescription:
        'The three best hours for each day on Instagram, from 9.6 million posts. Wednesday and Thursday lead, Friday and Saturday trail. How to test your own hours.',
      title: 'The best time to post on Instagram, day by day',
      answer:
        'In Buffer’s study of 9.6 million Instagram posts, Wednesday was the strongest day and Friday and Saturday the weakest. Thursday morning around 9:00 and Wednesday at 12:00 were among the best slots of the week.',
      table: {
        caption: 'Best hours on Instagram, in your audience’s local time',
        columns: ['Day', 'Best hour', 'Also good'],
        rows: [
          ['Monday', '19:00', '18:00, 20:00'],
          ['Tuesday', '19:00', '15:00, 17:00'],
          ['Wednesday', '12:00', '18:00, 8:00'],
          ['Thursday', '9:00', '8:00, 7:00'],
          ['Friday', '22:00', '21:00, 6:00'],
          ['Saturday', '21:00', '22:00, 20:00'],
          ['Sunday', '21:00', '22:00, 20:00']
        ]
      },
      sections: [
        {
          title: 'What the study covered',
          paragraphs: [
            'Buffer measured the median engagement rate of 9.6 million Instagram posts published between January 2024 and December 2025 by more than 200,000 accounts. Engagement counted likes, comments, shares and saves, divided by followers.',
            'After Wednesday, Thursday and Tuesday did best. The hours are already adjusted to local time, so you do not need to convert them.'
          ]
        },
        {
          title: 'These are not hours for reels only',
          paragraphs: [
            'The figures mix photos, carousels and reels. Buffer itself notes that reels may peak at different times, because they also reach people who do not follow you.',
            'Use the table for the first weeks, then check the reach of your own reels, which matters more than any average.'
          ]
        },
        {
          title: 'Test your hours in four weeks',
          steps: [
            'Choose two slots for the same day: one from the table and one where your own posts did well before.',
            'Publish similar reels in both slots, on the same weekdays, for four weeks.',
            'Compare reach and shares after the same time, for example 48 hours.',
            'Keep the better slot and test the next one against it.'
          ],
          paragraphs: ['Instagram lets you schedule reels in the app, so you do not need to be online at the chosen time.']
        },
        {
          title: 'What matters more than the hour',
          points: [
            'A first second that tells people why to keep watching.',
            'Topics your followers already save and share.',
            'Posting on the days you can keep up every week.',
            'Being there for the first comments.'
          ]
        }
      ],
      faqs: [
        {
          question: 'What is the worst day to post on Instagram?',
          answer: 'Friday and Saturday had the lowest engagement in Buffer’s data. If you post then, try the evening, around 21:00 to 22:00.'
        },
        {
          question: 'Are the best times different for reels?',
          answer: 'They can be. The study mixes all post types, and reels also reach non-followers, so test reels separately.'
        },
        {
          question: 'Which time zone should I use?',
          answer: 'The one where most of your followers live. The hours in the table are already local times.'
        }
      ]
    },
    ro: {
      navLabel: 'Când să postezi pe Instagram',
      metaTitle: 'Când să postezi pe Instagram: cele mai bune ore, pe zile (2026)',
      metaDescription:
        'Cele mai bune trei ore pentru fiecare zi pe Instagram, din 9,6 milioane de postări. Miercurea și joia conduc, vinerea și sâmbăta sunt slabe. Cum îți testezi orele.',
      title: 'Când să postezi pe Instagram: cele mai bune ore, zi de zi',
      answer:
        'În studiul Buffer pe 9,6 milioane de postări Instagram, miercurea a fost cea mai bună zi, iar vinerea și sâmbăta cele mai slabe. Joi dimineață, în jur de 9:00, și miercuri la 12:00 au fost printre cele mai bune ore din săptămână.',
      table: {
        caption: 'Cele mai bune ore pe Instagram, la ora locală a publicului',
        columns: ['Ziua', 'Cea mai bună oră', 'Tot bune'],
        rows: [
          ['Luni', '19:00', '18:00, 20:00'],
          ['Marți', '19:00', '15:00, 17:00'],
          ['Miercuri', '12:00', '18:00, 8:00'],
          ['Joi', '9:00', '8:00, 7:00'],
          ['Vineri', '22:00', '21:00, 6:00'],
          ['Sâmbătă', '21:00', '22:00, 20:00'],
          ['Duminică', '21:00', '22:00, 20:00']
        ]
      },
      sections: [
        {
          title: 'Ce a analizat studiul',
          paragraphs: [
            'Buffer a măsurat rata medie de interacțiune pentru 9,6 milioane de postări Instagram publicate între ianuarie 2024 și decembrie 2025 de peste 200.000 de conturi. Au contat aprecierile, comentariile, distribuirile și salvările, raportate la numărul de urmăritori.',
            'După miercuri, cele mai bune au fost joia și marțea. Orele sunt deja ajustate la ora locală, deci nu trebuie să le convertești.'
          ]
        },
        {
          title: 'Nu sunt ore doar pentru Reels',
          paragraphs: [
            'Cifrele pun la un loc poze, carusele și Reels. Chiar Buffer notează că Reels pot avea alte ore de vârf, pentru că ajung și la oameni care nu te urmăresc.',
            'Folosește tabelul în primele săptămâni, apoi uită-te la reach-ul Reels-urilor tale, care contează mai mult decât orice medie.'
          ]
        },
        {
          title: 'Testează-ți orele în patru săptămâni',
          steps: [
            'Alege două intervale în aceeași zi: unul din tabel și unul în care postările tale au mers bine înainte.',
            'Publică Reels asemănătoare în ambele intervale, în aceleași zile ale săptămânii, timp de patru săptămâni.',
            'Compară reach-ul și distribuirile după același timp, de exemplu 48 de ore.',
            'Păstrează intervalul mai bun și testează-l pe următorul față de el.'
          ],
          paragraphs: ['Instagram îți permite să programezi Reels din aplicație, deci nu trebuie să fii online la ora aleasă.']
        },
        {
          title: 'Ce contează mai mult decât ora',
          points: [
            'O primă secundă care le spune oamenilor de ce să se uite mai departe.',
            'Subiecte pe care urmăritorii tăi deja le salvează și le distribuie.',
            'Postări în zilele pe care le poți ține în fiecare săptămână.',
            'Să fii prezent la primele comentarii.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Care e cea mai proastă zi pentru postat pe Instagram?',
          answer: 'Vinerea și sâmbăta au avut cele mai puține interacțiuni în datele Buffer. Dacă postezi atunci, încearcă seara, în jur de 21:00–22:00.'
        },
        {
          question: 'Sunt alte ore pentru Reels?',
          answer: 'Pot fi. Studiul pune la un loc toate tipurile de postări, iar Reels ajung și la cei care nu te urmăresc, așa că testează Reels separat.'
        },
        {
          question: 'Ce fus orar folosesc?',
          answer: 'Pe cel în care stau cei mai mulți urmăritori ai tăi. Orele din tabel sunt deja ore locale.'
        }
      ]
    },
    es: {
      navLabel: 'Mejor hora para publicar en Instagram',
      metaTitle: 'Mejor hora para publicar en Instagram, día por día (2026)',
      metaDescription:
        'Las tres mejores horas de cada día en Instagram, según 9,6 millones de publicaciones. Miércoles y jueves lideran; viernes y sábado quedan atrás. Cómo probar tus horas.',
      title: 'La mejor hora para publicar en Instagram, día por día',
      answer:
        'En el estudio de Buffer sobre 9,6 millones de publicaciones de Instagram, el miércoles fue el mejor día y el viernes y el sábado los peores. El jueves hacia las 9:00 y el miércoles a las 12:00 estuvieron entre las mejores franjas de la semana.',
      table: {
        caption: 'Mejores horas en Instagram, en la hora local de tu público',
        columns: ['Día', 'Mejor hora', 'También buenas'],
        rows: [
          ['Lunes', '19:00', '18:00, 20:00'],
          ['Martes', '19:00', '15:00, 17:00'],
          ['Miércoles', '12:00', '18:00, 8:00'],
          ['Jueves', '9:00', '8:00, 7:00'],
          ['Viernes', '22:00', '21:00, 6:00'],
          ['Sábado', '21:00', '22:00, 20:00'],
          ['Domingo', '21:00', '22:00, 20:00']
        ]
      },
      sections: [
        {
          title: 'Qué analizó el estudio',
          paragraphs: [
            'Buffer midió la tasa media de interacción de 9,6 millones de publicaciones de Instagram hechas entre enero de 2024 y diciembre de 2025 por más de 200.000 cuentas. Contaron los me gusta, comentarios, compartidos y guardados, divididos entre los seguidores.',
            'Después del miércoles, los mejores días fueron el jueves y el martes. Las horas ya están ajustadas a la hora local, así que no hace falta convertirlas.'
          ]
        },
        {
          title: 'No son horas solo para reels',
          paragraphs: [
            'Las cifras mezclan fotos, carruseles y reels. El propio Buffer señala que los reels pueden tener otros picos, porque también llegan a personas que no te siguen.',
            'Usa la tabla las primeras semanas y luego mira el alcance de tus propios reels, que importa más que cualquier promedio.'
          ]
        },
        {
          title: 'Prueba tus horas en cuatro semanas',
          steps: [
            'Elige dos franjas el mismo día: una de la tabla y otra en la que tus publicaciones ya funcionaron bien.',
            'Publica reels parecidos en las dos franjas, los mismos días de la semana, durante cuatro semanas.',
            'Compara el alcance y los compartidos al cabo del mismo tiempo, por ejemplo 48 horas.',
            'Quédate con la mejor franja y prueba la siguiente contra ella.'
          ],
          paragraphs: ['Instagram te deja programar reels desde la app, así que no necesitas estar conectado a la hora elegida.']
        },
        {
          title: 'Lo que importa más que la hora',
          points: [
            'Un primer segundo que diga por qué seguir mirando.',
            'Temas que tus seguidores ya guardan y comparten.',
            'Publicar los días que puedes mantener cada semana.',
            'Estar presente en los primeros comentarios.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Cuál es el peor día para publicar en Instagram?',
          answer: 'El viernes y el sábado tuvieron menos interacción en los datos de Buffer. Si publicas esos días, prueba por la noche, hacia las 21:00 o 22:00.'
        },
        {
          question: '¿Las mejores horas son distintas para los reels?',
          answer: 'Pueden serlo. El estudio mezcla todos los tipos de publicación y los reels también llegan a quien no te sigue, así que pruébalos por separado.'
        },
        {
          question: '¿Qué zona horaria uso?',
          answer: 'La de la mayoría de tus seguidores. Las horas de la tabla ya son horas locales.'
        }
      ]
    }
  }
}
