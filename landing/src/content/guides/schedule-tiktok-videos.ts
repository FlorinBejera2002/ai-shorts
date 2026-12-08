import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const scheduleTiktokVideos: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.tiktokSchedule, SOURCES.tiktokScheduler],
  tools: ['schedule-social-posts', 'for/creators'],
  related: ['schedule-posts', 'best-time-to-post-tiktok', 'tiktok-video-length'],
  copy: {
    en: {
      navLabel: 'Schedule TikTok videos',
      metaTitle: 'How to schedule TikTok videos (free, from a computer)',
      metaDescription:
        'Schedule TikTok videos for free from the TikTok website on a computer, from 15 minutes to 10 days ahead. Who can do it, the steps and what you cannot change later.',
      title: 'How to schedule TikTok videos',
      answer:
        'Open the TikTok website on a computer, click Upload, choose the video, turn on the schedule option and pick a date and time between 15 minutes and 10 days ahead. Scheduling is free. TikTok lists it for Business accounts and for accounts with at least 10,000 followers.',
      table: {
        caption: 'TikTok scheduling at a glance',
        columns: ['Question', 'Answer'],
        rows: [
          ['Where', 'TikTok website on a computer'],
          ['How far ahead', '15 minutes to 10 days'],
          ['Who', 'Business accounts or at least 10,000 followers'],
          ['Time zone', 'The time zone of your computer'],
          ['Price', 'Free']
        ]
      },
      sections: [
        {
          title: 'Steps to schedule a TikTok',
          steps: [
            'Sign in on the TikTok website from a computer.',
            'Click Upload and choose the video file.',
            'Write the caption, add hashtags and choose the cover.',
            'Turn on the option to schedule the video.',
            'Pick the date and time, then click Schedule.'
          ]
        },
        {
          title: 'What to check before you schedule',
          points: [
            'The time follows your computer’s time zone. If your audience is in another country, convert the time first.',
            'After you schedule a video, you cannot edit it. To change the caption or the cover, delete it and schedule it again.',
            'Check the video and the caption once more, because a mistake goes live without you watching.'
          ]
        },
        {
          title: 'Choosing the time',
          paragraphs: [
            'Scheduling only helps if the time suits your audience. TikTok Studio shows when your followers are active, and that matters more than any general list of best times.',
            'If your account is new and you have no data yet, start with a time from a large study, then compare results after a few weeks.'
          ]
        },
        {
          title: 'Scheduling TikTok together with other networks',
          paragraphs: [
            'TikTok’s own scheduler only works for TikTok. If the same clip also goes to Instagram, Facebook and YouTube, a scheduling tool lets you set all four from one place, with a time for each network.',
            'That is most useful when one long recording becomes several clips that you want to spread across a week.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Can I schedule TikToks from the phone app?',
          answer: 'TikTok’s help page describes scheduling on the TikTok website on a computer. Use a computer to be sure the option is there.'
        },
        {
          question: 'Why do I not see the schedule option?',
          answer: 'Check the account type. TikTok lists scheduling for Business accounts and accounts with at least 10,000 followers, and only on the website.'
        },
        {
          question: 'Can I edit a scheduled TikTok?',
          answer: 'No. Delete the scheduled video and schedule it again with the changes.'
        }
      ]
    },
    ro: {
      navLabel: 'Programează clipuri pe TikTok',
      metaTitle: 'Cum programezi clipuri pe TikTok (gratuit, de pe calculator)',
      metaDescription:
        'Programează gratuit clipuri pe TikTok de pe site, de pe calculator, cu 15 minute până la 10 zile înainte. Cine poate, pașii și ce nu mai poți schimba după.',
      title: 'Cum programezi clipuri pe TikTok',
      answer:
        'Deschide site-ul TikTok pe calculator, apasă „Încarcă”, alege videoclipul, activează opțiunea de programare și alege data și ora, între 15 minute și 10 zile înainte. Programarea e gratuită. TikTok o oferă conturilor de business și conturilor cu cel puțin 10.000 de urmăritori.',
      table: {
        caption: 'Programarea pe TikTok pe scurt',
        columns: ['Întrebare', 'Răspuns'],
        rows: [
          ['Unde', 'Pe site-ul TikTok, pe calculator'],
          ['Cu cât timp înainte', 'Între 15 minute și 10 zile'],
          ['Cine', 'Conturi de business sau cel puțin 10.000 de urmăritori'],
          ['Fusul orar', 'Fusul orar al calculatorului'],
          ['Preț', 'Gratuit']
        ]
      },
      sections: [
        {
          title: 'Pașii ca să programezi un TikTok',
          steps: [
            'Conectează-te pe site-ul TikTok de pe calculator.',
            'Apasă „Încarcă” și alege fișierul video.',
            'Scrie descrierea, adaugă hashtaguri și alege coperta.',
            'Activează opțiunea de programare a videoclipului.',
            'Alege data și ora, apoi confirmă programarea.'
          ]
        },
        {
          title: 'Ce verifici înainte să programezi',
          points: [
            'Ora urmează fusul orar al calculatorului. Dacă publicul tău e în altă țară, convertește ora înainte.',
            'După ce programezi un clip, nu îl mai poți edita. Ca să schimbi descrierea sau coperta, șterge-l și programează-l din nou.',
            'Verifică încă o dată clipul și descrierea, pentru că o greșeală apare online fără să fii de față.'
          ]
        },
        {
          title: 'Cum alegi ora',
          paragraphs: [
            'Programarea ajută doar dacă ora se potrivește publicului tău. TikTok Studio arată când sunt activi urmăritorii tăi, iar asta contează mai mult decât orice listă generală cu orele cele mai bune.',
            'Dacă ai un cont nou și nu ai încă date, pornește de la o oră dintr-un studiu mare, apoi compară rezultatele după câteva săptămâni.'
          ]
        },
        {
          title: 'TikTok programat împreună cu alte rețele',
          paragraphs: [
            'Programatorul TikTok merge doar pentru TikTok. Dacă același clip merge și pe Instagram, Facebook și YouTube, o unealtă de programare îți permite să le setezi pe toate patru dintr-un singur loc, cu o oră pentru fiecare rețea.',
            'Asta e cel mai util când o înregistrare lungă devine mai multe clipuri pe care vrei să le împarți pe o săptămână.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Pot programa TikTok-uri din aplicația de pe telefon?',
          answer: 'Pagina de ajutor TikTok descrie programarea pe site-ul TikTok, pe calculator. Folosește calculatorul ca să fii sigur că ai opțiunea.'
        },
        {
          question: 'De ce nu văd opțiunea de programare?',
          answer: 'Verifică tipul contului. TikTok oferă programarea conturilor de business și celor cu cel puțin 10.000 de urmăritori, și doar pe site.'
        },
        {
          question: 'Pot edita un TikTok programat?',
          answer: 'Nu. Șterge clipul programat și programează-l din nou cu modificările.'
        }
      ]
    },
    es: {
      navLabel: 'Programar videos de TikTok',
      metaTitle: 'Cómo programar videos de TikTok (gratis, desde la computadora)',
      metaDescription:
        'Programa videos de TikTok gratis desde la web en una computadora, de 15 minutos a 10 días antes. Quién puede hacerlo, los pasos y lo que no puedes cambiar después.',
      title: 'Cómo programar videos de TikTok',
      answer:
        'Abre la web de TikTok en una computadora, haz clic en Subir, elige el video, activa la opción de programar y elige fecha y hora entre 15 minutos y 10 días después. Programar es gratis. TikTok lo ofrece a cuentas de empresa y a cuentas con al menos 10.000 seguidores.',
      table: {
        caption: 'Programar en TikTok de un vistazo',
        columns: ['Pregunta', 'Respuesta'],
        rows: [
          ['Dónde', 'En la web de TikTok, en una computadora'],
          ['Con cuánta antelación', 'De 15 minutos a 10 días'],
          ['Quién', 'Cuentas de empresa o al menos 10.000 seguidores'],
          ['Zona horaria', 'La zona horaria de tu computadora'],
          ['Precio', 'Gratis']
        ]
      },
      sections: [
        {
          title: 'Pasos para programar un TikTok',
          steps: [
            'Inicia sesión en la web de TikTok desde una computadora.',
            'Haz clic en Subir y elige el archivo de video.',
            'Escribe la descripción, añade hashtags y elige la portada.',
            'Activa la opción para programar el video.',
            'Elige fecha y hora y confirma la programación.'
          ]
        },
        {
          title: 'Qué revisar antes de programar',
          points: [
            'La hora sigue la zona horaria de tu computadora. Si tu público está en otro país, convierte la hora antes.',
            'Después de programar un video no puedes editarlo. Para cambiar la descripción o la portada, bórralo y prográmalo de nuevo.',
            'Revisa una vez más el video y la descripción, porque un error se publica sin que estés mirando.'
          ]
        },
        {
          title: 'Cómo elegir la hora',
          paragraphs: [
            'Programar solo ayuda si la hora encaja con tu público. TikTok Studio muestra cuándo están activos tus seguidores, y eso importa más que cualquier lista general de mejores horas.',
            'Si tu cuenta es nueva y aún no tienes datos, empieza con una hora de un estudio grande y compara los resultados después de unas semanas.'
          ]
        },
        {
          title: 'Programar TikTok junto con otras redes',
          paragraphs: [
            'El programador de TikTok solo sirve para TikTok. Si el mismo clip va también a Instagram, Facebook y YouTube, una herramienta de programación te permite configurar las cuatro desde un solo lugar, con una hora para cada red.',
            'Es lo más útil cuando una grabación larga se convierte en varios clips que quieres repartir a lo largo de la semana.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Puedo programar TikToks desde la app del móvil?',
          answer: 'La página de ayuda de TikTok describe la programación en la web de TikTok, en una computadora. Usa una computadora para asegurarte de tener la opción.'
        },
        {
          question: '¿Por qué no veo la opción de programar?',
          answer: 'Revisa el tipo de cuenta. TikTok ofrece la programación a cuentas de empresa y a cuentas con al menos 10.000 seguidores, y solo en la web.'
        },
        {
          question: '¿Puedo editar un TikTok programado?',
          answer: 'No. Borra el video programado y prográmalo de nuevo con los cambios.'
        }
      ]
    }
  }
}
