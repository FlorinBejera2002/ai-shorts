import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const bestTimeToPostYoutube: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.bufferTimeYoutube, SOURCES.youtubeAudience, SOURCES.youtubeSchedule],
  tools: ['youtube-to-shorts', 'schedule-social-posts'],
  related: ['youtube-shorts-length', 'youtube-video-to-shorts', 'best-time-to-post'],
  copy: {
    en: {
      navLabel: 'Best time to post YouTube Shorts',
      metaTitle: 'Best time to post YouTube Shorts and videos, by day (2026)',
      metaDescription:
        'Shorts do best in the evening, around 19:00 to 21:00, and on Fridays. Long videos peak on Sunday at 10:00. Hours for every day, from about 1.8 million videos.',
      title: 'The best time to post YouTube Shorts and long videos',
      answer:
        'In Buffer’s study of about 1.8 million YouTube videos, Shorts did best in the evening, mostly between 19:00 and 21:00, with Friday as the strongest day. Long videos peaked on Sunday at 10:00.',
      table: {
        caption: 'Best hour of each day, in your audience’s local time',
        columns: ['Day', 'Shorts', 'Long videos'],
        rows: [
          ['Monday', '20:00', '9:00'],
          ['Tuesday', '20:00', '9:00'],
          ['Wednesday', '19:00', '7:00'],
          ['Thursday', '19:00', '17:00'],
          ['Friday', '16:00', '12:00'],
          ['Saturday', '19:00', '12:00'],
          ['Sunday', '19:00', '10:00']
        ]
      },
      sections: [
        {
          title: 'Shorts and long videos follow different hours',
          paragraphs: [
            'Buffer analysed Shorts and long videos separately. For Shorts, the evening slots won on almost every day, and Friday, Saturday and Thursday were the best days, while Monday and Tuesday were the weakest.',
            'Long videos did best in the morning and around noon. Sunday at 10:00 was the strongest single slot, followed by Tuesday and Monday, while Thursday and Wednesday were weaker.'
          ]
        },
        {
          title: 'A Short keeps getting views for days',
          paragraphs: [
            'Shorts can be recommended again days or weeks after you post them, so the hour matters less than for a long video that collects most of its views early.',
            'For long videos, Buffer suggests publishing one to two hours before your audience’s peak, so the video is already processed and ready when people arrive.'
          ]
        },
        {
          title: 'Check when your own viewers are on YouTube',
          steps: [
            'Open YouTube Studio and go to Analytics.',
            'Open the Audience tab and find the chart showing when your viewers are on YouTube.',
            'Pick the darkest bars for the days you plan to post.',
            'Schedule the upload for that hour and compare the first 48 hours with your usual results.'
          ],
          paragraphs: ['The chart covers about the last 28 days and includes viewers of your Shorts.']
        },
        {
          title: 'What matters more than the hour',
          points: [
            'For Shorts, the first second and a clear topic.',
            'For long videos, the title and the thumbnail.',
            'A steady rhythm your viewers can expect.',
            'Clips from your long videos that send Shorts viewers to the full episode.'
          ]
        }
      ],
      faqs: [
        {
          question: 'What is the best day to post YouTube Shorts?',
          answer: 'Friday in Buffer’s data, followed by Saturday and Thursday. Monday and Tuesday were the weakest days for Shorts.'
        },
        {
          question: 'Should Shorts and long videos go out at the same time?',
          answer: 'Not necessarily. Long videos did best in the morning and around noon, Shorts in the evening.'
        },
        {
          question: 'Can I schedule a YouTube Short?',
          answer: 'Yes. In YouTube Studio, choose Schedule in the visibility step and set the date and time.'
        }
      ]
    },
    ro: {
      navLabel: 'Când să postezi YouTube Shorts',
      metaTitle: 'Când să postezi YouTube Shorts și videoclipuri, pe zile (2026)',
      metaDescription:
        'Shorts merg cel mai bine seara, în jur de 19:00–21:00, și vinerea. Videoclipurile lungi au vârf duminică la 10:00. Orele pe zile, din circa 1,8 milioane de videoclipuri.',
      title: 'Când să postezi YouTube Shorts și videoclipuri lungi',
      answer:
        'În studiul Buffer pe circa 1,8 milioane de videoclipuri YouTube, Shorts au mers cel mai bine seara, mai ales între 19:00 și 21:00, iar vinerea a fost cea mai bună zi. Videoclipurile lungi au avut vârful duminică la 10:00.',
      table: {
        caption: 'Cea mai bună oră din fiecare zi, la ora locală a publicului',
        columns: ['Ziua', 'Shorts', 'Videoclipuri lungi'],
        rows: [
          ['Luni', '20:00', '9:00'],
          ['Marți', '20:00', '9:00'],
          ['Miercuri', '19:00', '7:00'],
          ['Joi', '19:00', '17:00'],
          ['Vineri', '16:00', '12:00'],
          ['Sâmbătă', '19:00', '12:00'],
          ['Duminică', '19:00', '10:00']
        ]
      },
      sections: [
        {
          title: 'Shorts și videoclipurile lungi au ore diferite',
          paragraphs: [
            'Buffer a analizat separat Shorts și videoclipurile lungi. La Shorts au câștigat orele de seară în aproape toate zilele, iar vinerea, sâmbăta și joia au fost cele mai bune zile, în timp ce lunea și marțea au fost cele mai slabe.',
            'Videoclipurile lungi au mers cel mai bine dimineața și în jurul prânzului. Duminică la 10:00 a fost cel mai bun interval, urmat de marți și luni, iar joia și miercurea au fost mai slabe.'
          ]
        },
        {
          title: 'Un Short strânge vizualizări zile întregi',
          paragraphs: [
            'Shorts pot fi recomandate din nou la zile sau săptămâni după publicare, așa că ora contează mai puțin decât la un videoclip lung, care strânge majoritatea vizualizărilor la început.',
            'Pentru videoclipurile lungi, Buffer recomandă să publici cu una–două ore înainte de vârful publicului, ca videoclipul să fie deja procesat când vin oamenii.'
          ]
        },
        {
          title: 'Vezi când sunt spectatorii tăi pe YouTube',
          steps: [
            'Deschide YouTube Studio și intră la statistici.',
            'Deschide fila despre public și găsește graficul care arată când sunt spectatorii tăi pe YouTube.',
            'Alege barele cele mai închise la culoare pentru zilele în care vrei să postezi.',
            'Programează încărcarea la ora aceea și compară primele 48 de ore cu rezultatele tale obișnuite.'
          ],
          paragraphs: ['Graficul acoperă cam ultimele 28 de zile și include și spectatorii Shorts-urilor tale.']
        },
        {
          title: 'Ce contează mai mult decât ora',
          points: [
            'La Shorts, prima secundă și un subiect clar.',
            'La videoclipurile lungi, titlul și imaginea de previzualizare.',
            'Un ritm constant, pe care spectatorii îl pot aștepta.',
            'Clipuri din videoclipurile lungi, care trimit spectatorii Shorts către episodul complet.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Care e cea mai bună zi pentru YouTube Shorts?',
          answer: 'Vinerea, în datele Buffer, urmată de sâmbătă și joi. Lunea și marțea au fost cele mai slabe zile pentru Shorts.'
        },
        {
          question: 'Shorts și videoclipurile lungi trebuie postate la aceeași oră?',
          answer: 'Nu neapărat. Videoclipurile lungi au mers cel mai bine dimineața și la prânz, Shorts seara.'
        },
        {
          question: 'Pot programa un YouTube Short?',
          answer: 'Da. În YouTube Studio, la pasul de vizibilitate, alegi programarea și setezi data și ora.'
        }
      ]
    },
    es: {
      navLabel: 'Mejor hora para publicar YouTube Shorts',
      metaTitle: 'Mejor hora para publicar Shorts y videos en YouTube (2026)',
      metaDescription:
        'Los Shorts funcionan mejor por la noche, hacia las 19:00–21:00, y los viernes. Los videos largos tienen su pico el domingo a las 10:00. Según 1,8 millones de videos.',
      title: 'La mejor hora para publicar YouTube Shorts y videos largos',
      answer:
        'En el estudio de Buffer sobre unos 1,8 millones de videos de YouTube, los Shorts funcionaron mejor por la noche, sobre todo entre las 19:00 y las 21:00, y el viernes fue el mejor día. Los videos largos tuvieron su pico el domingo a las 10:00.',
      table: {
        caption: 'Mejor hora de cada día, en la hora local de tu público',
        columns: ['Día', 'Shorts', 'Videos largos'],
        rows: [
          ['Lunes', '20:00', '9:00'],
          ['Martes', '20:00', '9:00'],
          ['Miércoles', '19:00', '7:00'],
          ['Jueves', '19:00', '17:00'],
          ['Viernes', '16:00', '12:00'],
          ['Sábado', '19:00', '12:00'],
          ['Domingo', '19:00', '10:00']
        ]
      },
      sections: [
        {
          title: 'Los Shorts y los videos largos siguen horarios distintos',
          paragraphs: [
            'Buffer analizó por separado los Shorts y los videos largos. En los Shorts ganaron las franjas de la noche casi todos los días, y el viernes, el sábado y el jueves fueron los mejores días, mientras que el lunes y el martes fueron los más flojos.',
            'Los videos largos funcionaron mejor por la mañana y hacia el mediodía. El domingo a las 10:00 fue la mejor franja, seguido del martes y el lunes, mientras que el jueves y el miércoles quedaron por debajo.'
          ]
        },
        {
          title: 'Un Short sigue sumando vistas durante días',
          paragraphs: [
            'Los Shorts pueden recomendarse de nuevo días o semanas después de publicarlos, así que la hora importa menos que en un video largo, que reúne la mayoría de sus vistas al principio.',
            'Para los videos largos, Buffer sugiere publicar una o dos horas antes del pico de tu público, para que el video ya esté procesado cuando llegue la gente.'
          ]
        },
        {
          title: 'Mira cuándo están tus espectadores en YouTube',
          steps: [
            'Abre YouTube Studio y entra en las estadísticas.',
            'Abre la pestaña de audiencia y busca el gráfico que muestra cuándo están tus espectadores en YouTube.',
            'Elige las barras más oscuras de los días en que quieres publicar.',
            'Programa la subida a esa hora y compara las primeras 48 horas con tus resultados habituales.'
          ],
          paragraphs: ['El gráfico cubre más o menos los últimos 28 días e incluye a quienes ven tus Shorts.']
        },
        {
          title: 'Lo que importa más que la hora',
          points: [
            'En los Shorts, el primer segundo y un tema claro.',
            'En los videos largos, el título y la miniatura.',
            'Un ritmo constante que tus espectadores puedan esperar.',
            'Clips de tus videos largos que lleven a los espectadores de Shorts al episodio completo.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Cuál es el mejor día para publicar YouTube Shorts?',
          answer: 'El viernes, según los datos de Buffer, seguido del sábado y el jueves. El lunes y el martes fueron los días más flojos para los Shorts.'
        },
        {
          question: '¿Shorts y videos largos deben salir a la misma hora?',
          answer: 'No necesariamente. Los videos largos funcionaron mejor por la mañana y al mediodía; los Shorts, por la noche.'
        },
        {
          question: '¿Puedo programar un YouTube Short?',
          answer: 'Sí. En YouTube Studio, en el paso de visibilidad, eliges programar y fijas la fecha y la hora.'
        }
      ]
    }
  }
}
