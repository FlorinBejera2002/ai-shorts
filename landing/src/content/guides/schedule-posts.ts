import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const schedulePosts: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.instagramSchedule, SOURCES.facebookReelsApi, SOURCES.tiktokSchedule, SOURCES.youtubeSchedule],
  tools: ['schedule-social-posts', 'for/agencies'],
  related: ['schedule-tiktok-videos', 'best-time-to-post', 'how-often-to-post'],
  copy: {
    en: {
      navLabel: 'Schedule Reels, TikToks and Shorts',
      metaTitle: 'How to schedule Reels, TikToks and Shorts (2026 steps)',
      metaDescription:
        'Schedule videos from Instagram, TikTok and YouTube without extra tools: exact steps, how far ahead you can go and what each network does not allow.',
      title: 'How to schedule Reels, TikToks and YouTube Shorts',
      answer:
        'Instagram lets you schedule reels from the app up to 30 days ahead, TikTok from the desktop website up to 10 days ahead, and YouTube from Studio when you upload. All three are free.',
      table: {
        caption: 'What each network allows',
        columns: ['Network', 'Where', 'How far ahead', 'Conditions'],
        rows: [
          ['Instagram', 'In the app', 'Up to 30 days, 25 posts a day', 'Public account'],
          ['TikTok', 'On the desktop website', '15 minutes to 10 days', 'Business account or at least 10,000 followers'],
          ['YouTube', 'In YouTube Studio', 'A date and time you choose', 'The video stays private until then']
        ]
      },
      sections: [
        {
          title: 'On Instagram',
          steps: [
            'Tap Create, then Reel, and choose the video.',
            'Add the caption and the cover, then tap More options.',
            'Turn on Schedule this reel, choose the date and time and confirm.',
            'To change it later, open the menu on your profile and tap Scheduled content.'
          ],
          paragraphs: ['Scheduled reels cannot have product tags, collaborators, sponsored labels or fundraisers.']
        },
        {
          title: 'On TikTok',
          steps: [
            'Log in on the TikTok website, on a computer, and click Upload.',
            'Upload the video and fill in the description.',
            'Turn on the schedule switch, then choose the date and time.',
            'Click Schedule.'
          ],
          paragraphs: ['A scheduled TikTok cannot be edited. If you notice a mistake, delete it and upload it again. The time follows the time zone of your computer.']
        },
        {
          title: 'On YouTube',
          steps: [
            'In YouTube Studio, click Create, then Upload videos. A vertical or square file of up to three minutes becomes a Short.',
            'Fill in the details and go to the visibility step.',
            'Choose Schedule, then the date, the time and the time zone.',
            'Confirm. The video stays private until the chosen moment.'
          ]
        },
        {
          title: 'When one calendar is worth it',
          paragraphs: [
            'The built-in options work well for one account and a few posts a week. They become slow when the same clip goes to four networks, because you upload it, describe it and choose the time four times, and no screen shows the whole week.',
            'In Sneep Cut you connect Instagram, Facebook, TikTok and YouTube, choose the networks for a post and set the time once. The content calendar that shows the week is included in Pro, Agency and the publishing-only plans.'
          ]
        },
        {
          title: 'Check before you leave them scheduled',
          points: [
            'The cover and the first line of text, on every network.',
            'Links and account names, letter by letter.',
            'The date, if the clip talks about an event or an offer.',
            'Whether something serious happened in the meantime that makes the post out of place.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Do scheduled posts get fewer views?',
          answer: 'None of the official pages used for this guide mention such a penalty. What matters is that you answer comments after the post appears, even if you did not press the button yourself.'
        },
        {
          question: 'Can I schedule TikToks from my phone?',
          answer: 'TikTok’s help page describes scheduling on the desktop website and says that it does not work in the mobile browser.'
        },
        {
          question: 'Does the computer have to stay on?',
          answer: 'No. After you schedule, the post is kept by the network or by the tool you use and is published without you.'
        }
      ]
    },
    ro: {
      navLabel: 'Programează Reels, TikTok și Shorts',
      metaTitle: 'Programare postări pe Instagram, TikTok și YouTube: pașii (2026)',
      metaDescription:
        'Programează videoclipuri direct din Instagram, TikTok și YouTube: pașii exacți, cu câte zile înainte poți programa și ce nu permite fiecare rețea.',
      title: 'Cum programezi Reels, TikTok-uri și YouTube Shorts',
      answer:
        'Pe Instagram programezi din aplicație, cu până la 30 de zile înainte. Pe TikTok, de pe site, de pe calculator, cu până la 10 zile înainte. Pe YouTube, din Studio, când încarci videoclipul. Toate trei sunt gratuite.',
      table: {
        caption: 'Ce permite fiecare rețea',
        columns: ['Rețea', 'De unde', 'Cu cât înainte', 'Condiții'],
        rows: [
          ['Instagram', 'Din aplicație', 'Până la 30 de zile, 25 de postări pe zi', 'Cont public'],
          ['TikTok', 'De pe site, pe calculator', 'Între 15 minute și 10 zile', 'Cont de business sau cel puțin 10.000 de urmăritori'],
          ['YouTube', 'Din YouTube Studio', 'La data și ora alese', 'Videoclipul rămâne privat până atunci']
        ]
      },
      sections: [
        {
          title: 'Pe Instagram',
          steps: [
            'Apasă pe butonul de creare, apoi pe Reel, și alege videoclipul.',
            'Adaugă descrierea și coperta, apoi apasă „Mai multe opțiuni”.',
            'Pornește programarea, alege data și ora și confirmă.',
            'Ca să schimbi ceva mai târziu, deschide meniul din profil și intră la conținutul programat.'
          ],
          paragraphs: ['Un Reel programat nu poate avea etichete de produse, colaboratori, marcaj de sponsorizare sau strângere de fonduri.']
        },
        {
          title: 'Pe TikTok',
          steps: [
            'Intră în cont pe site-ul TikTok, de pe calculator, și apasă pe încărcare.',
            'Încarcă videoclipul și completează descrierea.',
            'Pornește comutatorul de programare și alege data și ora.',
            'Apasă pe programare.'
          ],
          paragraphs: ['Un TikTok programat nu poate fi editat. Dacă vezi o greșeală, îl ștergi și îl încarci din nou. Ora e cea a calculatorului tău.']
        },
        {
          title: 'Pe YouTube',
          steps: [
            'În YouTube Studio, apasă „Creează”, apoi încarcă videoclipul. Un fișier vertical sau pătrat de cel mult trei minute devine Short.',
            'Completează detaliile și mergi la pasul de vizibilitate.',
            'Alege programarea, apoi data, ora și fusul orar.',
            'Confirmă. Videoclipul rămâne privat până la momentul ales.'
          ]
        },
        {
          title: 'Când merită un singur calendar',
          paragraphs: [
            'Opțiunile din aplicații merg bine pentru un cont și câteva postări pe săptămână. Devin lente când același clip merge pe patru rețele: îl încarci, îl descrii și alegi ora de patru ori, iar niciun ecran nu arată toată săptămâna.',
            'În Sneep Cut conectezi Instagram, Facebook, TikTok și YouTube, alegi rețelele pentru postare și setezi ora o singură dată. Calendarul de conținut care arată săptămâna este inclus în Pro, Agency și în planurile doar pentru publicare.'
          ]
        },
        {
          title: 'Verifică înainte să le lași programate',
          points: [
            'Coperta și primul rând de text, pe fiecare rețea.',
            'Linkurile și numele de conturi, literă cu literă.',
            'Data, dacă clipul vorbește despre un eveniment sau o ofertă.',
            'Dacă s-a întâmplat între timp ceva grav, care face postarea nepotrivită.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Postările programate au mai puține vizualizări?',
          answer: 'Niciuna dintre paginile oficiale folosite pentru ghid nu menționează o astfel de penalizare. Contează să răspunzi la comentarii după ce apare postarea, chiar dacă nu ai apăsat tu butonul.'
        },
        {
          question: 'Pot programa pe TikTok de pe telefon?',
          answer: 'Pagina de ajutor TikTok descrie programarea de pe site, pe calculator, și spune că nu funcționează în browserul de pe telefon.'
        },
        {
          question: 'Trebuie să rămână calculatorul pornit?',
          answer: 'Nu. După programare, postarea e păstrată de rețea sau de unealta pe care o folosești și se publică fără tine.'
        }
      ]
    },
    es: {
      navLabel: 'Programar Reels, TikToks y Shorts',
      metaTitle: 'Cómo programar Reels, TikToks y Shorts paso a paso (2026)',
      metaDescription:
        'Programa videos desde Instagram, TikTok y YouTube: los pasos exactos, con cuántos días de antelación puedes hacerlo y qué no permite cada red.',
      title: 'Cómo programar Reels, TikToks y Shorts de YouTube',
      answer:
        'En Instagram se programa desde la aplicación, con hasta 30 días de antelación. En TikTok, desde la web en una computadora, con hasta 10 días. En YouTube, desde Studio al subir el video. Las tres opciones son gratuitas.',
      table: {
        caption: 'Qué permite cada red',
        columns: ['Red', 'Desde dónde', 'Antelación', 'Condiciones'],
        rows: [
          ['Instagram', 'La aplicación', 'Hasta 30 días, 25 publicaciones al día', 'Cuenta pública'],
          ['TikTok', 'La web, en computadora', 'De 15 minutos a 10 días', 'Cuenta de empresa o al menos 10.000 seguidores'],
          ['YouTube', 'YouTube Studio', 'La fecha y hora que elijas', 'El video queda privado hasta entonces']
        ]
      },
      sections: [
        {
          title: 'En Instagram',
          steps: [
            'Toca Crear, luego Reel, y elige el video.',
            'Añade el texto y la portada y toca «Más opciones».',
            'Activa la programación, elige fecha y hora y confirma.',
            'Para cambiarlo después, abre el menú de tu perfil y entra en el contenido programado.'
          ],
          paragraphs: ['Un Reel programado no admite etiquetas de productos, colaboradores, etiqueta de patrocinio ni recaudación de fondos.']
        },
        {
          title: 'En TikTok',
          steps: [
            'Entra en tu cuenta en la web de TikTok, desde una computadora, y haz clic en subir.',
            'Sube el video y completa la descripción.',
            'Activa el interruptor de programar y elige la fecha y la hora.',
            'Haz clic en programar.'
          ],
          paragraphs: ['Un TikTok programado no se puede editar. Si ves un error, bórralo y súbelo de nuevo. La hora es la de tu computadora.']
        },
        {
          title: 'En YouTube',
          steps: [
            'En YouTube Studio, haz clic en Crear y sube el video. Un archivo vertical o cuadrado de hasta tres minutos se convierte en Short.',
            'Completa los detalles y ve al paso de visibilidad.',
            'Elige Programar y después la fecha, la hora y la zona horaria.',
            'Confirma. El video queda privado hasta ese momento.'
          ]
        },
        {
          title: 'Cuándo compensa tener un solo calendario',
          paragraphs: [
            'Las opciones de cada aplicación van bien para una cuenta y unas pocas publicaciones por semana. Se hacen lentas cuando el mismo clip va a cuatro redes: lo subes, lo describes y eliges la hora cuatro veces, y ninguna pantalla muestra la semana completa.',
            'En Sneep Cut conectas Instagram, Facebook, TikTok y YouTube, eliges las redes de cada publicación y pones la hora una sola vez. El calendario de contenido que muestra la semana está incluido en Pro, Agency y los planes solo para publicar.'
          ]
        },
        {
          title: 'Revisa antes de dejarlas programadas',
          points: [
            'La portada y la primera línea de texto, en cada red.',
            'Los enlaces y los nombres de cuentas, letra por letra.',
            'La fecha, si el clip habla de un evento o una oferta.',
            'Si ha ocurrido algo grave que haga inoportuna la publicación.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Las publicaciones programadas tienen menos vistas?',
          answer: 'Ninguna de las páginas oficiales usadas en esta guía menciona esa penalización. Lo importante es responder a los comentarios cuando se publique, aunque no hayas pulsado tú el botón.'
        },
        {
          question: '¿Puedo programar en TikTok desde el móvil?',
          answer: 'La página de ayuda de TikTok describe la programación en la web para computadora e indica que no funciona en el navegador del móvil.'
        },
        {
          question: '¿Tiene que quedarse encendida la computadora?',
          answer: 'No. Después de programar, la red o la herramienta que uses guarda la publicación y la publica sin ti.'
        }
      ]
    }
  }
}
