import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const youtubeVideoToShorts: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.youtubeEditIntoShort, SOURCES.youtubeRemix, SOURCES.youtubeThreeMinutes],
  tools: ['youtube-to-shorts', 'long-video-to-shorts'],
  related: ['youtube-shorts-length', 'horizontal-to-vertical', 'best-time-to-post-youtube'],
  copy: {
    en: {
      navLabel: 'Turn a YouTube video into a Short',
      metaTitle: 'How to turn a YouTube video into a Short (built-in and faster ways)',
      metaDescription:
        'Use YouTube’s Edit into a Short to cut up to 60 seconds from your own video, fix the missing button, and see when a clipping tool saves you time.',
      title: 'How to turn a YouTube video into a Short',
      answer:
        'Open your video in the YouTube app, tap Remix, then Edit into a Short. Select up to 60 seconds, add up to 60 more seconds recorded with the camera if you want, and publish. It works with your own public long videos that have no third-party claims.',
      table: {
        caption: 'Ways to make a Short from a long video',
        columns: ['Method', 'Maximum from the video', 'Best for'],
        rows: [
          ['Edit into a Short (your video)', '60 seconds', 'One quick clip from your own video'],
          ['Cut (someone else’s video)', '1 to 5 seconds', 'Reacting to another video'],
          ['Sound (someone else’s video)', 'Up to 90 seconds of audio', 'Reusing a sound'],
          ['Editing the file yourself', 'Up to 3 minutes', 'Several clips, captions and reframing']
        ]
      },
      sections: [
        {
          title: 'Edit into a Short, step by step',
          steps: [
            'Open your long video in the YouTube app on your phone.',
            'Tap Remix under the video, then Edit into a Short.',
            'Drag the edges to choose the segment, up to 60 seconds.',
            'Optionally record up to 60 more seconds with the camera.',
            'Add text, filters or music, then tap Next and upload.'
          ]
        },
        {
          title: 'When the option is missing',
          paragraphs: [
            'Edit into a Short works only with your own public long videos. Private and unlisted videos, and videos with third-party claims, do not show it.',
            'If the video is public and the option is still missing, open YouTube Studio, go to Content, open the video, click Show more and turn on the Shorts remixing setting that allows people to sample this content.'
          ]
        },
        {
          title: 'The limits of the built-in tool',
          points: [
            'You get one segment of up to 60 seconds per Short, even though a Short can last 3 minutes.',
            'A horizontal video stays horizontal inside a vertical frame unless you reframe it yourself.',
            'You choose the moment by scrolling through the video, which is slow for a one-hour recording.',
            'Captions are not generated from what is said.'
          ]
        },
        {
          title: 'When a clipping tool saves time',
          paragraphs: [
            'For a podcast, a sermon or a webinar, the slow part is finding the good moments. A clipping tool transcribes the video, suggests the strongest moments, reframes them to 9:16 and adds captions, so you review clips instead of scrubbing a timeline.',
            'You then upload the clips as Shorts from YouTube Studio, where you can also schedule them.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Why do I not see Edit into a Short?',
          answer: 'The video has to be your own, public and free of third-party claims. If it is, turn on Shorts remixing for that video in YouTube Studio.'
        },
        {
          question: 'Does the Short link back to my long video?',
          answer: 'Yes. A Short made with Edit into a Short keeps a link to the original video, so viewers can go on to watch it.'
        },
        {
          question: 'Can I make a Short longer than 60 seconds from my video?',
          answer: 'Not with the built-in tool. Cut the clip yourself or with a clipping tool and upload it as a vertical video of up to 3 minutes.'
        }
      ]
    },
    ro: {
      navLabel: 'Din video YouTube în Short',
      metaTitle: 'Cum faci un Short dintr-un video YouTube: în aplicație sau mai rapid',
      metaDescription:
        'Folosește opțiunea YouTube de editare într-un Short ca să tai până la 60 de secunde din videoclipul tău, ce faci când lipsește butonul și când te ajută o unealtă.',
      title: 'Cum faci un Short dintr-un video YouTube',
      answer:
        'Deschide videoclipul în aplicația YouTube, apasă „Remixează”, apoi opțiunea de editare într-un Short. Alege până la 60 de secunde, adaugă dacă vrei încă până la 60 de secunde filmate cu camera și publică. Merge cu videoclipurile tale lungi, publice, fără revendicări ale altora.',
      table: {
        caption: 'Cum faci un Short dintr-un video lung',
        columns: ['Metodă', 'Maximum din video', 'Bună pentru'],
        rows: [
          ['Editare într-un Short (videoclipul tău)', '60 de secunde', 'Un clip rapid din videoclipul tău'],
          ['Taie (videoclipul altcuiva)', 'Între 1 și 5 secunde', 'O reacție la alt videoclip'],
          ['Sunet (videoclipul altcuiva)', 'Până la 90 de secunde de audio', 'Refolosirea unui sunet'],
          ['Editezi fișierul singur', 'Până la 3 minute', 'Mai multe clipuri, subtitrări și reîncadrare']
        ]
      },
      sections: [
        {
          title: 'Editarea într-un Short, pas cu pas',
          steps: [
            'Deschide videoclipul lung în aplicația YouTube de pe telefon.',
            'Apasă „Remixează” sub videoclip, apoi opțiunea de editare într-un Short.',
            'Trage de margini ca să alegi fragmentul, de cel mult 60 de secunde.',
            'Dacă vrei, filmează cu camera încă până la 60 de secunde.',
            'Adaugă text, filtre sau muzică, apoi apasă „Înainte” și încarcă.'
          ]
        },
        {
          title: 'Când lipsește opțiunea',
          paragraphs: [
            'Editarea într-un Short merge doar cu videoclipurile tale lungi și publice. Videoclipurile private, nelistate sau cu revendicări ale altora nu o afișează.',
            'Dacă videoclipul e public și opțiunea tot lipsește, deschide YouTube Studio, mergi la Conținut, deschide videoclipul, apasă „Afișează mai multe” și activează setarea de remixare în Shorts care le permite oamenilor să folosească fragmente din el.'
          ]
        },
        {
          title: 'Limitele uneltei din aplicație',
          points: [
            'Primești un singur fragment de cel mult 60 de secunde pe Short, deși un Short poate avea 3 minute.',
            'Un video orizontal rămâne orizontal într-un cadru vertical, dacă nu îl reîncadrezi singur.',
            'Alegi momentul derulând prin videoclip, ceea ce e lent pentru o înregistrare de o oră.',
            'Subtitrările nu se generează din ce se spune.'
          ]
        },
        {
          title: 'Când te ajută o unealtă de tăiere',
          paragraphs: [
            'La un podcast, o predică sau un webinar, partea lentă e să găsești momentele bune. O unealtă de tăiere transcrie videoclipul, propune cele mai bune momente, le reîncadrează în 9:16 și adaugă subtitrări, așa că verifici clipuri în loc să derulezi o cronologie.',
            'Apoi încarci clipurile ca Shorts din YouTube Studio, unde le poți și programa.'
          ]
        }
      ],
      faqs: [
        {
          question: 'De ce nu văd opțiunea de editare într-un Short?',
          answer: 'Videoclipul trebuie să fie al tău, public și fără revendicări ale altora. Dacă este, activează remixarea în Shorts pentru el în YouTube Studio.'
        },
        {
          question: 'Short-ul trimite spre videoclipul lung?',
          answer: 'Da. Un Short făcut din videoclipul tău păstrează un link spre original, așa că spectatorii pot merge să-l vadă.'
        },
        {
          question: 'Pot face din videoclipul meu un Short mai lung de 60 de secunde?',
          answer: 'Nu cu unealta din aplicație. Taie clipul singur sau cu o unealtă de tăiere și încarcă-l ca video vertical de cel mult 3 minute.'
        }
      ]
    },
    es: {
      navLabel: 'Convertir un video de YouTube en Short',
      metaTitle: 'Cómo convertir un video de YouTube en Short: en la app o más rápido',
      metaDescription:
        'Usa la opción de YouTube para editar en un Short y corta hasta 60 segundos de tu video, qué hacer si falta el botón y cuándo te ahorra tiempo una herramienta.',
      title: 'Cómo convertir un video de YouTube en Short',
      answer:
        'Abre tu video en la app de YouTube, toca Remezclar y luego la opción para editar en un Short. Selecciona hasta 60 segundos, añade si quieres hasta 60 segundos más grabados con la cámara y publica. Funciona con tus videos largos públicos que no tengan reclamos de terceros.',
      table: {
        caption: 'Formas de hacer un Short a partir de un video largo',
        columns: ['Método', 'Máximo del video', 'Sirve para'],
        rows: [
          ['Editar en un Short (tu video)', '60 segundos', 'Un clip rápido de tu propio video'],
          ['Cortar (video de otra persona)', 'De 1 a 5 segundos', 'Reaccionar a otro video'],
          ['Sonido (video de otra persona)', 'Hasta 90 segundos de audio', 'Reutilizar un sonido'],
          ['Editar el archivo tú mismo', 'Hasta 3 minutos', 'Varios clips, subtítulos y reencuadre']
        ]
      },
      sections: [
        {
          title: 'Editar en un Short, paso a paso',
          steps: [
            'Abre tu video largo en la app de YouTube del móvil.',
            'Toca Remezclar debajo del video y luego la opción para editar en un Short.',
            'Arrastra los bordes para elegir el fragmento, de hasta 60 segundos.',
            'Si quieres, graba con la cámara hasta 60 segundos más.',
            'Añade texto, filtros o música, toca Siguiente y sube el Short.'
          ]
        },
        {
          title: 'Cuando no aparece la opción',
          paragraphs: [
            'Editar en un Short solo funciona con tus propios videos largos públicos. Los videos privados, ocultos o con reclamos de terceros no la muestran.',
            'Si el video es público y la opción sigue sin aparecer, abre YouTube Studio, ve a Contenido, abre el video, haz clic en Mostrar más y activa el ajuste de remezclas de Shorts que permite a otros usar fragmentos de tu contenido.'
          ]
        },
        {
          title: 'Los límites de la herramienta de YouTube',
          points: [
            'Obtienes un solo fragmento de hasta 60 segundos por Short, aunque un Short puede durar 3 minutos.',
            'Un video horizontal sigue horizontal dentro de un cuadro vertical si no lo reencuadras tú.',
            'Eliges el momento desplazándote por el video, algo lento en una grabación de una hora.',
            'No se generan subtítulos a partir de lo que se dice.'
          ]
        },
        {
          title: 'Cuándo una herramienta de recorte ahorra tiempo',
          paragraphs: [
            'En un pódcast, un sermón o un webinar, lo lento es encontrar los buenos momentos. Una herramienta de recorte transcribe el video, propone los mejores momentos, los reencuadra en 9:16 y añade subtítulos, así que revisas clips en lugar de recorrer una línea de tiempo.',
            'Después subes los clips como Shorts desde YouTube Studio, donde también puedes programarlos.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Por qué no veo la opción para editar en un Short?',
          answer: 'El video tiene que ser tuyo, público y sin reclamos de terceros. Si lo es, activa las remezclas de Shorts para ese video en YouTube Studio.'
        },
        {
          question: '¿El Short enlaza a mi video largo?',
          answer: 'Sí. Un Short hecho a partir de tu video mantiene un enlace al original, así que los espectadores pueden ir a verlo.'
        },
        {
          question: '¿Puedo hacer un Short de más de 60 segundos con mi video?',
          answer: 'No con la herramienta de YouTube. Corta el clip tú mismo o con una herramienta de recorte y súbelo como video vertical de hasta 3 minutos.'
        }
      ]
    }
  }
}
