import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const howOftenToPost: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.bufferFrequencyInstagram, SOURCES.bufferFrequencyTiktok],
  tools: ['for/creators', 'long-video-to-shorts'],
  related: ['best-time-to-post', 'schedule-posts', 'clips-from-live-streams'],
  copy: {
    en: {
      navLabel: 'How many Reels and TikToks to post a week',
      metaTitle: 'How many Reels and TikToks should you post a week? (Data)',
      metaDescription:
        'Three to five Instagram posts and two to five TikToks a week bring the clearest gain. See the data from 13 million posts and a plan you can keep.',
      title: 'How many Reels and TikToks should you post a week?',
      answer:
        'Aim for three to five posts a week on Instagram and two to five on TikTok. In Buffer’s data this is where the step up from once a week is clearest. Posting more can still help, but only if the quality holds.',
      table: {
        caption: 'What changes when you post more, according to Buffer',
        columns: ['Posts a week', 'Instagram, reach per post', 'TikTok, views per post'],
        rows: [
          ['3–5 (TikTok: 2–5)', 'About 12% more than with 1–2', 'Up to 17% more than with 1'],
          ['6–9 (TikTok: 6–10)', 'About 18% more', 'Up to 29% more'],
          ['10 or more (TikTok: 11 or more)', 'About 24% more', 'Up to 34% more']
        ]
      },
      sections: [
        {
          title: 'What the figures do not say',
          paragraphs: [
            'On TikTok, the typical post did not do better. The median stayed at around 500 views whether an account posted once or eleven times a week. The gain came from a few posts that did far better than the rest.',
            'In other words, posting more gives you more chances at a very good result. It does not make every clip stronger. Buffer also warns that accounts which post often may differ in other ways.'
          ]
        },
        {
          title: 'Choose a number you can keep',
          points: [
            'You are just starting: two clips a week, on fixed days, for two months.',
            'You already have long recordings: three to five clips a week, all cut from the same recording.',
            'You have a team or several clients: up to one a day, if someone checks each clip before it goes out.'
          ]
        },
        {
          title: 'A week from a single recording',
          steps: [
            'Monday: choose the recording and make five clips.',
            'Tuesday: publish the clearest one, the one that explains the subject on its own.',
            'Wednesday and Thursday: publish two that answer a question each.',
            'Saturday: publish a story or a lighter moment.',
            'Sunday: see which clip worked and keep the fifth for the week when you have no time.'
          ]
        },
        {
          title: 'Signs that you post too often',
          points: [
            'You publish clips you would not watch to the end yourself.',
            'You no longer have time to answer comments.',
            'The same idea appears three times in a week without anything new.',
            'You post for two weeks, then disappear for a month.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Is posting every day necessary?',
          answer: 'No. The clearest gain in the data comes between one and a few posts a week. Every day is worth it only if you can keep the level.'
        },
        {
          question: 'Is it better to post several clips at once or spread them out?',
          answer: 'Spread them out. Each clip gets its own attention, and you can learn from one before the next one goes out.'
        },
        {
          question: 'Do these figures apply to Facebook and YouTube?',
          answer: 'The studies used here cover only Instagram and TikTok. For Facebook and YouTube, start with the same rhythm and adjust it after a month of results.'
        }
      ]
    },
    ro: {
      navLabel: 'Câte Reels și TikTok-uri să postezi pe săptămână',
      metaTitle: 'Câte Reels și TikTok-uri să postezi pe săptămână?',
      metaDescription:
        'Trei–cinci postări pe Instagram și două–cinci pe TikTok pe săptămână aduc cel mai clar câștig. Vezi datele din 13 milioane de postări și un plan realist.',
      title: 'Câte Reels și TikTok-uri să postezi pe săptămână?',
      answer:
        'Țintește trei–cinci postări pe săptămână pe Instagram și două–cinci pe TikTok. În datele Buffer, aici se vede cel mai clar saltul față de o singură postare. Mai des poate ajuta, dar numai dacă se păstrează calitatea.',
      table: {
        caption: 'Ce se schimbă când postezi mai des, după Buffer',
        columns: ['Postări pe săptămână', 'Instagram, oameni atinși pe postare', 'TikTok, vizualizări pe postare'],
        rows: [
          ['3–5 (TikTok: 2–5)', 'Cu circa 12% mai mult decât la 1–2', 'Cu până la 17% mai mult decât la 1'],
          ['6–9 (TikTok: 6–10)', 'Cu circa 18% mai mult', 'Cu până la 29% mai mult'],
          ['10 sau mai multe (TikTok: 11 sau mai multe)', 'Cu circa 24% mai mult', 'Cu până la 34% mai mult']
        ]
      },
      sections: [
        {
          title: 'Ce nu spun cifrele',
          paragraphs: [
            'Pe TikTok, postarea obișnuită nu a mers mai bine. Mediana a rămas în jur de 500 de vizualizări, fie că un cont posta o dată, fie de unsprezece ori pe săptămână. Câștigul a venit din câteva postări care au mers mult peste restul.',
            'Altfel spus, dacă postezi mai des, ai mai multe șanse la un rezultat foarte bun. Nu devine fiecare clip mai puternic. Buffer avertizează și că cei care postează des pot fi diferiți și din alte motive.'
          ]
        },
        {
          title: 'Alege un număr pe care îl poți ține',
          points: [
            'Abia începi: două clipuri pe săptămână, în zile fixe, timp de două luni.',
            'Ai deja înregistrări lungi: trei–cinci clipuri pe săptămână, toate tăiate din aceeași înregistrare.',
            'Ai echipă sau mai mulți clienți: până la unul pe zi, dacă cineva verifică fiecare clip înainte să iasă.'
          ]
        },
        {
          title: 'O săptămână dintr-o singură înregistrare',
          steps: [
            'Luni: alegi înregistrarea și faci cinci clipuri.',
            'Marți: publici cel mai clar clip, cel care explică singur subiectul.',
            'Miercuri și joi: publici două clipuri care răspund fiecare la câte o întrebare.',
            'Sâmbătă: publici o poveste sau un moment mai relaxat.',
            'Duminică: vezi ce clip a mers și păstrezi al cincilea pentru o săptămână în care nu ai timp.'
          ]
        },
        {
          title: 'Semne că postezi prea des',
          points: [
            'Publici clipuri pe care nici tu nu le-ai urmări până la capăt.',
            'Nu mai ai timp să răspunzi la comentarii.',
            'Aceeași idee apare de trei ori într-o săptămână, fără nimic nou.',
            'Postezi două săptămâni, apoi dispari o lună.'
          ]
        }
      ],
      faqs: [
        {
          question: 'E nevoie să postez în fiecare zi?',
          answer: 'Nu. Cel mai clar câștig din date apare între una și câteva postări pe săptămână. În fiecare zi merită doar dacă poți păstra nivelul.'
        },
        {
          question: 'E mai bine să pun mai multe clipuri odată sau pe rând?',
          answer: 'Pe rând. Fiecare clip primește atenția lui, iar tu înveți din unul înainte să iasă următorul.'
        },
        {
          question: 'Cifrele sunt valabile și pentru Facebook și YouTube?',
          answer: 'Studiile folosite aici acoperă doar Instagram și TikTok. Pentru Facebook și YouTube, pornește cu același ritm și ajustează-l după o lună de rezultate.'
        }
      ]
    },
    es: {
      navLabel: 'Cuántos Reels y TikToks publicar por semana',
      metaTitle: '¿Cuántos Reels y TikToks publicar por semana? (Datos)',
      metaDescription:
        'De tres a cinco publicaciones en Instagram y de dos a cinco en TikTok dan la mejora más clara. Mira los datos de 13 millones de publicaciones y un plan.',
      title: '¿Cuántos Reels y TikToks conviene publicar por semana?',
      answer:
        'Apunta a entre tres y cinco publicaciones por semana en Instagram y entre dos y cinco en TikTok. En los datos de Buffer, ahí se ve más claro el salto frente a publicar una vez. Publicar más puede ayudar, pero solo si se mantiene la calidad.',
      table: {
        caption: 'Qué cambia al publicar más, según Buffer',
        columns: ['Publicaciones por semana', 'Instagram, alcance por publicación', 'TikTok, vistas por publicación'],
        rows: [
          ['3–5 (TikTok: 2–5)', 'Cerca de un 12 % más que con 1–2', 'Hasta un 17 % más que con 1'],
          ['6–9 (TikTok: 6–10)', 'Cerca de un 18 % más', 'Hasta un 29 % más'],
          ['10 o más (TikTok: 11 o más)', 'Cerca de un 24 % más', 'Hasta un 34 % más']
        ]
      },
      sections: [
        {
          title: 'Lo que las cifras no dicen',
          paragraphs: [
            'En TikTok, la publicación típica no funcionó mejor. La mediana se quedó en unas 500 vistas, tanto si una cuenta publicaba una vez como once veces por semana. La mejora vino de unas pocas publicaciones que superaron de lejos al resto.',
            'Es decir, publicar más te da más oportunidades de lograr un resultado muy bueno, pero no hace mejor cada clip. Buffer advierte además de que quienes publican mucho pueden ser diferentes por otros motivos.'
          ]
        },
        {
          title: 'Elige un número que puedas mantener',
          points: [
            'Estás empezando: dos clips por semana, en días fijos, durante dos meses.',
            'Ya tienes grabaciones largas: de tres a cinco clips por semana, todos de la misma grabación.',
            'Tienes equipo o varios clientes: hasta uno al día, si alguien revisa cada clip antes de publicarlo.'
          ]
        },
        {
          title: 'Una semana con una sola grabación',
          steps: [
            'Lunes: elige la grabación y haz cinco clips.',
            'Martes: publica el más claro, el que explica el tema por sí solo.',
            'Miércoles y jueves: publica dos que respondan a una pregunta cada uno.',
            'Sábado: publica una historia o un momento más ligero.',
            'Domingo: mira qué clip funcionó y guarda el quinto para la semana en que no tengas tiempo.'
          ]
        },
        {
          title: 'Señales de que publicas demasiado',
          points: [
            'Publicas clips que tú no verías hasta el final.',
            'Ya no tienes tiempo de responder los comentarios.',
            'La misma idea aparece tres veces en una semana sin nada nuevo.',
            'Publicas dos semanas y luego desapareces un mes.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Hace falta publicar todos los días?',
          answer: 'No. La mejora más clara de los datos está entre una y unas pocas publicaciones por semana. Todos los días solo compensa si puedes mantener el nivel.'
        },
        {
          question: '¿Es mejor subir varios clips a la vez o repartirlos?',
          answer: 'Repartirlos. Cada clip recibe su propia atención y aprendes de uno antes de publicar el siguiente.'
        },
        {
          question: '¿Sirven estas cifras para Facebook y YouTube?',
          answer: 'Los estudios usados aquí cubren solo Instagram y TikTok. En Facebook y YouTube, empieza con el mismo ritmo y ajústalo tras un mes de resultados.'
        }
      ]
    }
  }
}
