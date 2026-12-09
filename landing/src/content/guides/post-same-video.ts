import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const postSameVideo: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.instagramRecord, SOURCES.facebookReelsApi, SOURCES.tiktokLength, SOURCES.youtubeThreeMinutes],
  tools: ['schedule-social-posts', 'youtube-to-shorts'],
  related: ['video-sizes', 'video-length', 'schedule-posts', 'tiktok-monetization-romania'],
  copy: {
    en: {
      navLabel: 'Post the same video on several networks',
      metaTitle: 'Can you post the same video on Instagram, TikTok, YouTube?',
      metaDescription:
        'Yes, the same clip can go on Instagram, Facebook, TikTok and YouTube Shorts. What to keep, what to change on each network and what to check first.',
      title: 'Can you post the same video on Instagram, TikTok and YouTube?',
      answer:
        'Yes. The same 9:16 clip can go on Instagram, Facebook, TikTok and YouTube Shorts, because most people do not follow you on all of them. Upload the clean original file everywhere, without the logo of another app, and change the text for each network.',
      table: {
        caption: 'What to keep and what to change',
        columns: ['Part of the post', 'Same everywhere?', 'Why'],
        rows: [
          ['The video file', 'Yes', '1080 × 1920 and under 90 seconds is accepted by all four'],
          ['Captions inside the video', 'Yes', 'They look the same everywhere'],
          ['Post text', 'No', 'The space and the habits differ'],
          ['Title', 'Only on YouTube', 'Shorts have a title that also helps in search'],
          ['Cover', 'Check each one', 'Each profile crops it differently'],
          ['Music from the app', 'No', 'A song available in one app may be missing or not allowed in another']
        ]
      },
      sections: [
        {
          title: 'Start from a clean file',
          paragraphs: [
            'The common mistake is to download the video from one app and upload it to the next. The file comes with a logo, a user name moving across the screen and lower quality after a second compression.',
            'Export the clip once from your editor, keep that file and upload it to every network.'
          ]
        },
        {
          title: 'What to change on each network',
          points: [
            'Instagram: the first line of the description has to say what the clip is about, because the rest is hidden.',
            'Facebook: a little more context helps, for people who do not know you.',
            'TikTok: a short description, with the words people would search for.',
            'YouTube Shorts: a clear title that says what the viewer finds out.'
          ]
        },
        {
          title: 'In what order to post',
          steps: [
            'Publish first where you have the most active audience.',
            'See which questions appear in the first comments.',
            'Use those words in the text for the other networks.',
            'Publish on the others the same day or over the next few days.'
          ]
        },
        {
          title: 'When a different version is better',
          points: [
            'The clip refers to a feature of one app, such as “see the link in the bio”.',
            'It is longer than three minutes and has to fit YouTube Shorts as well.',
            'It uses a trend or a sound known only on one network.',
            'The audiences speak different languages.'
          ]
        },
        {
          title: 'With Sneep Cut',
          paragraphs: ['You choose the clip once, tick Instagram, Facebook, TikTok and YouTube Shorts and publish now or at a set time. You do not download the clip from one app to upload it to another.']
        }
      ],
      faqs: [
        {
          question: 'Will I be penalised for duplicate content?',
          answer: 'The help pages used for this guide set no rule against publishing your own video on several networks. Posting the same clip again and again on one account is another matter and tires your followers.'
        },
        {
          question: 'Can I post the same video on two accounts of the same network?',
          answer: 'You can, but it rarely makes sense. If the accounts have different audiences, change the beginning and the text for each one.'
        },
        {
          question: 'Should I post everywhere at the same moment?',
          answer: 'You do not have to. Different hours let you answer comments on each network and choose the time that suits each audience.'
        }
      ]
    },
    ro: {
      navLabel: 'Același video pe mai multe rețele',
      metaTitle: 'Poți posta același video pe Instagram, TikTok și YouTube?',
      metaDescription:
        'Da, același clip poate merge pe Instagram, Facebook, TikTok și YouTube Shorts. Ce păstrezi, ce schimbi pe fiecare rețea și ce verifici înainte.',
      title: 'Poți posta același video pe Instagram, TikTok și YouTube?',
      answer:
        'Da. Același clip 9:16 poate merge pe Instagram, Facebook, TikTok și YouTube Shorts, pentru că cei mai mulți oameni nu te urmăresc pe toate. Încarcă peste tot fișierul original, fără logoul altei aplicații, și schimbă textul pentru fiecare rețea.',
      table: {
        caption: 'Ce păstrezi și ce schimbi',
        columns: ['Partea din postare', 'La fel peste tot?', 'De ce'],
        rows: [
          ['Fișierul video', 'Da', '1080 × 1920 și sub 90 de secunde e acceptat de toate patru'],
          ['Subtitrările din video', 'Da', 'Arată la fel peste tot'],
          ['Textul postării', 'Nu', 'Spațiul și obiceiurile diferă'],
          ['Titlul', 'Doar pe YouTube', 'Shorts au un titlu care ajută și la căutare'],
          ['Coperta', 'Verific-o pe fiecare', 'Fiecare profil o taie altfel'],
          ['Muzica din aplicație', 'Nu', 'O melodie dintr-o aplicație poate lipsi sau poate să nu fie permisă în alta']
        ]
      },
      sections: [
        {
          title: 'Pornește de la un fișier curat',
          paragraphs: [
            'Greșeala obișnuită e să descarci videoclipul dintr-o aplicație și să-l încarci în alta. Fișierul vine cu un logo, cu numele contului care se plimbă pe ecran și cu o calitate mai slabă după a doua comprimare.',
            'Exportă clipul o singură dată din programul de editare, păstrează fișierul și încarcă-l pe fiecare rețea.'
          ]
        },
        {
          title: 'Ce schimbi pe fiecare rețea',
          points: [
            'Instagram: primul rând din descriere trebuie să spună despre ce e clipul, fiindcă restul e ascuns.',
            'Facebook: ajută puțin mai mult context, pentru oamenii care nu te cunosc.',
            'TikTok: o descriere scurtă, cu cuvintele pe care le-ar căuta cineva.',
            'YouTube Shorts: un titlu clar, care spune ce află privitorul.'
          ]
        },
        {
          title: 'În ce ordine postezi',
          steps: [
            'Publică întâi acolo unde ai publicul cel mai activ.',
            'Vezi ce întrebări apar în primele comentarii.',
            'Folosește cuvintele acelea în textul pentru celelalte rețele.',
            'Publică pe celelalte în aceeași zi sau în zilele următoare.'
          ]
        },
        {
          title: 'Când e mai bună o versiune diferită',
          points: [
            'Clipul se referă la ceva dintr-o singură aplicație, de exemplu „vezi linkul din bio”.',
            'Durează peste trei minute și trebuie să meargă și ca YouTube Short.',
            'Folosește o modă sau un sunet cunoscut doar pe o rețea.',
            'Publicul vorbește limbi diferite.'
          ]
        },
        {
          title: 'Cu Sneep Cut',
          paragraphs: ['Alegi clipul o dată, bifezi Instagram, Facebook, TikTok și YouTube Shorts și publici acum sau la ora dorită. Nu mai descarci clipul dintr-o aplicație ca să-l încarci în alta.']
        }
      ],
      faqs: [
        {
          question: 'Sunt penalizat pentru conținut duplicat?',
          answer: 'Paginile de ajutor folosite pentru ghid nu pun nicio regulă împotriva publicării propriului video pe mai multe rețele. Să postezi același clip iar și iar pe un singur cont e altceva și îți obosește urmăritorii.'
        },
        {
          question: 'Pot posta același video pe două conturi de pe aceeași rețea?',
          answer: 'Poți, dar rareori are sens. Dacă cele două conturi au public diferit, schimbă începutul și textul pentru fiecare.'
        },
        {
          question: 'Postez peste tot în același moment?',
          answer: 'Nu e nevoie. La ore diferite poți răspunde la comentarii pe fiecare rețea și alegi momentul potrivit fiecărui public.'
        }
      ]
    },
    es: {
      navLabel: 'Publicar el mismo video en varias redes',
      metaTitle: '¿Puedes publicar el mismo video en Instagram y TikTok?',
      metaDescription:
        'Sí, el mismo clip puede ir a Instagram, Facebook, TikTok y YouTube Shorts. Qué mantener, qué cambiar en cada red y qué revisar antes de publicar.',
      title: '¿Se puede publicar el mismo video en Instagram, TikTok y YouTube?',
      answer:
        'Sí. El mismo clip 9:16 puede ir a Instagram, Facebook, TikTok y YouTube Shorts, porque la mayoría de la gente no te sigue en todas. Sube en todas el archivo original, sin el logotipo de otra aplicación, y cambia el texto en cada red.',
      table: {
        caption: 'Qué mantener y qué cambiar',
        columns: ['Parte de la publicación', '¿Igual en todas?', 'Por qué'],
        rows: [
          ['El archivo de video', 'Sí', '1080 × 1920 y menos de 90 segundos vale en las cuatro'],
          ['Subtítulos dentro del video', 'Sí', 'Se ven igual en todas partes'],
          ['Texto de la publicación', 'No', 'Cambian el espacio y las costumbres'],
          ['Título', 'Solo en YouTube', 'Los Shorts tienen un título que también ayuda en la búsqueda'],
          ['Portada', 'Revísala en cada una', 'Cada perfil la recorta de otra forma'],
          ['Música de la aplicación', 'No', 'Una canción de una aplicación puede faltar o no estar permitida en otra']
        ]
      },
      sections: [
        {
          title: 'Parte de un archivo limpio',
          paragraphs: [
            'El error habitual es descargar el video de una aplicación y subirlo a otra. El archivo llega con un logotipo, el nombre de la cuenta moviéndose por la pantalla y menos calidad tras una segunda compresión.',
            'Exporta el clip una sola vez desde tu editor, guarda ese archivo y súbelo a cada red.'
          ]
        },
        {
          title: 'Qué cambiar en cada red',
          points: [
            'Instagram: la primera línea de la descripción debe decir de qué trata el clip, porque el resto queda oculto.',
            'Facebook: ayuda dar algo más de contexto a quien no te conoce.',
            'TikTok: una descripción corta, con las palabras que alguien buscaría.',
            'YouTube Shorts: un título claro que diga qué va a descubrir el espectador.'
          ]
        },
        {
          title: 'En qué orden publicar',
          steps: [
            'Publica primero donde tu público sea más activo.',
            'Mira qué preguntas aparecen en los primeros comentarios.',
            'Usa esas palabras en el texto de las demás redes.',
            'Publica en las otras el mismo día o en los días siguientes.'
          ]
        },
        {
          title: 'Cuándo conviene otra versión',
          points: [
            'El clip habla de algo propio de una aplicación, como «mira el enlace de la bio».',
            'Dura más de tres minutos y también tiene que servir como Short de YouTube.',
            'Usa una tendencia o un sonido conocido solo en una red.',
            'Los públicos hablan idiomas distintos.'
          ]
        },
        {
          title: 'Con Sneep Cut',
          paragraphs: ['Eliges el clip una vez, marcas Instagram, Facebook, TikTok y YouTube Shorts y publicas ahora o a la hora que quieras. No tienes que descargar el clip de una aplicación para subirlo a otra.']
        }
      ],
      faqs: [
        {
          question: '¿Me penalizan por contenido duplicado?',
          answer: 'Las páginas de ayuda usadas en esta guía no ponen ninguna regla contra publicar tu propio video en varias redes. Repetir el mismo clip una y otra vez en una cuenta es otra cosa y cansa a tus seguidores.'
        },
        {
          question: '¿Puedo publicar el mismo video en dos cuentas de la misma red?',
          answer: 'Puedes, pero pocas veces tiene sentido. Si las cuentas tienen públicos distintos, cambia el comienzo y el texto de cada una.'
        },
        {
          question: '¿Publico en todas a la vez?',
          answer: 'No hace falta. Con horas distintas puedes responder comentarios en cada red y elegir el momento adecuado para cada público.'
        }
      ]
    }
  }
}
