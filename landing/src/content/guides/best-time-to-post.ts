import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const bestTimeToPost: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.bufferTimeInstagram, SOURCES.bufferTimeTiktok, SOURCES.tiktokStudio],
  tools: ['schedule-social-posts', 'for/creators'],
  related: ['best-time-to-post-instagram', 'best-time-to-post-tiktok', 'best-time-to-post-youtube', 'how-often-to-post'],
  copy: {
    en: {
      navLabel: 'Best time to post on Instagram and TikTok',
      metaTitle: 'Best time to post on Instagram and TikTok, by day (2026)',
      metaDescription:
        'The hours with the best results for each day of the week, from studies of 9.6 million Instagram and 7.1 million TikTok posts, and how to find yours.',
      title: 'The best time to post on Instagram and TikTok',
      answer:
        'In the studies Buffer published in 2026, the strongest hours were Thursday at 9:00 and Wednesday at 12:00 and 18:00 on Instagram, and Sunday at 9:00 and Monday at 13:00 on TikTok. Use them as a starting point, then follow your own data.',
      table: {
        caption: 'Best hour of each day, in your audience’s local time',
        columns: ['Day', 'Instagram', 'TikTok'],
        rows: [
          ['Monday', '19:00', '13:00'],
          ['Tuesday', '19:00', '6:00'],
          ['Wednesday', '12:00', '22:00'],
          ['Thursday', '9:00', '13:00'],
          ['Friday', '22:00', '18:00'],
          ['Saturday', '21:00', '17:00'],
          ['Sunday', '21:00', '9:00']
        ]
      },
      sections: [
        {
          title: 'Where the hours come from',
          paragraphs: [
            'Buffer compared the engagement of 9.6 million Instagram posts and 7.1 million TikTok posts. On Instagram, Wednesday was the strongest day and Friday and Saturday the weakest. On TikTok, Saturday came first, followed by Monday and Sunday.',
            'The Instagram figures include photos, carousels and reels together, so they are not hours measured only for reels.'
          ]
        },
        {
          title: 'Why other lists show different hours',
          paragraphs: [
            'Every study looks at other accounts, countries and ways of measuring success. Buffer itself writes that no hour works for every account and that good timing does not save a weak post.',
            'That is why two lists can contradict each other and still both be correct for the accounts they measured.'
          ]
        },
        {
          title: 'Find your own hours in four weeks',
          steps: [
            'Look at when your audience is active. On TikTok, the activity times are in TikTok Studio, under Analytics, in the Viewers tab.',
            'Choose two hours: one from the table and one from your own data.',
            'Post similar clips at both hours for four weeks, on the same days.',
            'Compare the results after the same amount of time, for example 48 hours after each post.',
            'Keep the better hour and test another one against it.'
          ]
        },
        {
          title: 'What matters more than the hour',
          points: [
            'The first seconds of the clip.',
            'A subject your followers already respond to.',
            'A rhythm you can keep up for months.',
            'Being there to answer the first comments.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Is there a best time to post on Sunday?',
          answer: 'In Buffer’s data, Sunday at 9:00 was the strongest slot of the whole week on TikTok. On Instagram, the best Sunday hour was 21:00.'
        },
        {
          question: 'Which time zone should I use?',
          answer: 'The one where most of your followers live, not necessarily yours.'
        },
        {
          question: 'Should I delete a post that started badly and publish it again?',
          answer: 'Give it a few days first. If the subject is good, make a new version with a different beginning instead of the same file at another hour.'
        }
      ]
    },
    ro: {
      navLabel: 'Când să postezi pe Instagram și TikTok',
      metaTitle: 'Când să postezi pe Instagram și TikTok, pe zile (2026)',
      metaDescription:
        'Orele cu cele mai bune rezultate pentru fiecare zi, din studii pe 9,6 milioane de postări Instagram și 7,1 milioane TikTok, și cum le găsești pe ale tale.',
      title: 'Când e cel mai bine să postezi pe Instagram și TikTok',
      answer:
        'În studiile publicate de Buffer în 2026, cele mai bune ore au fost joi la 9:00 și miercuri la 12:00 și 18:00 pe Instagram, iar pe TikTok duminică la 9:00 și luni la 13:00. Pornește de la ele, apoi urmează datele tale.',
      table: {
        caption: 'Cea mai bună oră din fiecare zi, la ora locală a publicului tău',
        columns: ['Ziua', 'Instagram', 'TikTok'],
        rows: [
          ['Luni', '19:00', '13:00'],
          ['Marți', '19:00', '6:00'],
          ['Miercuri', '12:00', '22:00'],
          ['Joi', '9:00', '13:00'],
          ['Vineri', '22:00', '18:00'],
          ['Sâmbătă', '21:00', '17:00'],
          ['Duminică', '21:00', '9:00']
        ]
      },
      sections: [
        {
          title: 'De unde vin orele',
          paragraphs: [
            'Buffer a comparat interacțiunile la 9,6 milioane de postări pe Instagram și 7,1 milioane pe TikTok. Pe Instagram, miercuri a fost cea mai bună zi, iar vineri și sâmbătă cele mai slabe. Pe TikTok, pe primul loc a fost sâmbăta, urmată de luni și duminică.',
            'Cifrele pentru Instagram cuprind la un loc poze, carusele și Reels, deci nu sunt ore măsurate doar pentru Reels.'
          ]
        },
        {
          title: 'Sunt valabile și în România?',
          paragraphs: [
            'Studiile nu sunt făcute pe România. Buffer spune că orele sunt ajustate ca să poată fi folosite la ora locală, deci joi la 9:00 înseamnă 9:00 la București, dacă publicul tău e aici.',
            'Programul oamenilor diferă însă de la o țară la alta și de la un public la altul. Elevii, părinții și cei care lucrează în ture nu stau pe telefon la aceleași ore.'
          ]
        },
        {
          title: 'Găsește-ți orele în patru săptămâni',
          steps: [
            'Vezi când e activ publicul tău. Pe TikTok, orele de activitate sunt în TikTok Studio, la statistici, în fila despre spectatori.',
            'Alege două ore: una din tabel și una din datele tale.',
            'Postează clipuri asemănătoare la ambele ore timp de patru săptămâni, în aceleași zile.',
            'Compară rezultatele după același interval, de exemplu la 48 de ore de la fiecare postare.',
            'Păstrează ora mai bună și testează alta împotriva ei.'
          ]
        },
        {
          title: 'Ce contează mai mult decât ora',
          points: [
            'Primele secunde ale clipului.',
            'Un subiect la care urmăritorii tăi reacționează deja.',
            'Un ritm pe care îl poți ține luni întregi.',
            'Să fii acolo ca să răspunzi la primele comentarii.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Când să postez pe TikTok duminica?',
          answer: 'În datele Buffer, duminică la 9:00 a fost cel mai bun moment din toată săptămâna pe TikTok, urmat în aceeași zi de ora 13:00.'
        },
        {
          question: 'Când să postez pe Instagram sâmbăta?',
          answer: 'Ora 21:00 a ieșit cel mai bine, dar sâmbăta a fost printre cele mai slabe zile pe Instagram. Dacă poți alege, păstrează clipul important pentru miercuri sau joi.'
        },
        {
          question: 'Șterg o postare care a pornit prost și o public din nou?',
          answer: 'Las-o întâi câteva zile. Dacă subiectul e bun, fă o versiune nouă, cu alt început, în loc să pui același fișier la altă oră.'
        }
      ]
    },
    es: {
      navLabel: 'Mejor hora para publicar en Instagram y TikTok',
      metaTitle: 'Mejor hora para publicar en Instagram y TikTok (2026)',
      metaDescription:
        'Las horas con mejores resultados de cada día, según estudios de 9,6 millones de publicaciones de Instagram y 7,1 millones de TikTok, y cómo hallar las tuyas.',
      title: 'La mejor hora para publicar en Instagram y TikTok',
      answer:
        'En los estudios que Buffer publicó en 2026, las mejores horas fueron el jueves a las 9:00 y el miércoles a las 12:00 y las 18:00 en Instagram, y el domingo a las 9:00 y el lunes a las 13:00 en TikTok. Úsalas como punto de partida y sigue después tus propios datos.',
      table: {
        caption: 'La mejor hora de cada día, en la hora local de tu público',
        columns: ['Día', 'Instagram', 'TikTok'],
        rows: [
          ['Lunes', '19:00', '13:00'],
          ['Martes', '19:00', '6:00'],
          ['Miércoles', '12:00', '22:00'],
          ['Jueves', '9:00', '13:00'],
          ['Viernes', '22:00', '18:00'],
          ['Sábado', '21:00', '17:00'],
          ['Domingo', '21:00', '9:00']
        ]
      },
      sections: [
        {
          title: 'De dónde salen las horas',
          paragraphs: [
            'Buffer comparó la interacción de 9,6 millones de publicaciones de Instagram y 7,1 millones de TikTok. En Instagram, el miércoles fue el mejor día y el viernes y el sábado, los peores. En TikTok ganó el sábado, seguido del lunes y el domingo.',
            'Los datos de Instagram reúnen fotos, carruseles y Reels, así que no son horas medidas solo para Reels.'
          ]
        },
        {
          title: 'Por qué otras listas dan horas distintas',
          paragraphs: [
            'Cada estudio analiza otras cuentas, otros países y otra forma de medir el éxito. El propio Buffer dice que ninguna hora sirve para todas las cuentas y que publicar a buena hora no salva un contenido flojo.',
            'Además, los horarios cambian entre España y América Latina. Usa la hora del lugar donde vive la mayoría de tus seguidores, no la tuya.'
          ]
        },
        {
          title: 'Encuentra tus horas en cuatro semanas',
          steps: [
            'Mira cuándo está activo tu público. En TikTok, las horas de actividad están en TikTok Studio, en las estadísticas, en la pestaña de espectadores.',
            'Elige dos horas: una de la tabla y otra de tus datos.',
            'Publica clips parecidos a las dos horas durante cuatro semanas, los mismos días.',
            'Compara los resultados tras el mismo tiempo, por ejemplo, a las 48 horas de cada publicación.',
            'Quédate con la mejor y prueba otra contra ella.'
          ]
        },
        {
          title: 'Lo que importa más que la hora',
          points: [
            'Los primeros segundos del clip.',
            'Un tema al que tus seguidores ya responden.',
            'Un ritmo que puedas mantener durante meses.',
            'Estar ahí para responder los primeros comentarios.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Cuál es la mejor hora para publicar el domingo?',
          answer: 'En los datos de Buffer, el domingo a las 9:00 fue el mejor momento de toda la semana en TikTok. En Instagram, la mejor hora del domingo fue las 21:00.'
        },
        {
          question: '¿Qué zona horaria uso?',
          answer: 'La del lugar donde vive la mayoría de tus seguidores, que no siempre es la tuya.'
        },
        {
          question: '¿Borro una publicación que empezó mal y la subo otra vez?',
          answer: 'Dale primero unos días. Si el tema es bueno, haz una versión nueva con otro comienzo en lugar de subir el mismo archivo a otra hora.'
        }
      ]
    }
  }
}
