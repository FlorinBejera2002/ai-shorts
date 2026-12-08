import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const youtubeShortsLength: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.youtubeThreeMinutes, SOURCES.youtubeUpload],
  tools: ['youtube-to-shorts', 'long-video-to-shorts'],
  related: ['video-length', 'youtube-video-to-shorts', 'best-time-to-post-youtube'],
  copy: {
    en: {
      navLabel: 'How long a YouTube Short can be',
      metaTitle: 'How long can a YouTube Short be? The 3-minute rule explained',
      metaDescription:
        'A YouTube Short can be up to 3 minutes long if it is vertical or square. What changes after one minute, why music claims matter and when a video stays regular.',
      title: 'How long can a YouTube Short be?',
      answer:
        'A YouTube Short can be up to 3 minutes long, as long as the video is vertical or square. Since 15 October 2024 this applies to regular channels. A Short over one minute with an active copyright claim is blocked worldwide.',
      table: {
        caption: 'When a YouTube upload becomes a Short',
        columns: ['Video', 'Result', 'Worth knowing'],
        rows: [
          ['Vertical or square, up to 1 minute', 'Short', 'Music claims do not block it'],
          ['Vertical or square, 1 to 3 minutes', 'Short', 'An active copyright claim blocks it everywhere'],
          ['Vertical or square, over 3 minutes', 'Regular video', 'Cut it into several Shorts'],
          ['Horizontal 16:9, any length', 'Regular video', 'Reframe it to 9:16 to make a Short']
        ]
      },
      sections: [
        {
          title: 'From 60 seconds to 3 minutes',
          paragraphs: [
            'For years a Short could last at most 60 seconds. Since 15 October 2024, square and vertical videos of up to three minutes uploaded by regular channels count as Shorts.',
            'Videos uploaded before that date keep the format they had. A vertical three-minute video uploaded earlier stays a regular video.'
          ]
        },
        {
          title: 'The one-minute line for music',
          paragraphs: [
            'If a Short is longer than one minute and has an active Content ID claim, YouTube blocks it worldwide. A song playing in the background of a talk or a live stream is enough to trigger a claim.',
            'For Shorts between one and three minutes, use your own voice, your own music or music you have the rights to. If you cannot remove the music, keep the Short under a minute.'
          ]
        },
        {
          title: 'How to pick the length of a Short',
          points: [
            'Start with the strongest sentence. People decide in the first seconds whether they keep watching.',
            'Use the full three minutes only when the idea needs it, such as a short explanation or a story.',
            'Cut where the idea ends, not where the recording ends.',
            'Compare the retention of Shorts of different lengths in YouTube Studio.'
          ]
        },
        {
          title: 'Uploading a Short from a computer',
          steps: [
            'Export the clip in 9:16 or 1:1, up to three minutes.',
            'In YouTube Studio, click Create, then Upload videos, and choose the file.',
            'Add a title that says what the viewer will learn or see.',
            'Publish now or set a date and time to schedule it.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Why is my 2-minute vertical video not a Short?',
          answer: 'Check the format and the upload date. It has to be vertical or square, and videos uploaded before 15 October 2024 keep the old 60-second rule.'
        },
        {
          question: 'Can I add music to a 3-minute Short?',
          answer: 'Only music that will not get a copyright claim. A Short over one minute with an active claim is blocked worldwide.'
        },
        {
          question: 'Is a 3-minute Short better than a 30-second one?',
          answer: 'Not by itself. A longer Short only helps if viewers keep watching, so let the idea decide the length.'
        }
      ]
    },
    ro: {
      navLabel: 'Cât poate dura un YouTube Short',
      metaTitle: 'Cât poate dura un YouTube Short? Regula de 3 minute pe scurt',
      metaDescription:
        'Un YouTube Short poate avea până la 3 minute dacă e vertical sau pătrat. Ce se schimbă după un minut, de ce contează muzica și când rămâne video obișnuit.',
      title: 'Cât poate dura un YouTube Short?',
      answer:
        'Un YouTube Short poate dura până la 3 minute, cu condiția ca videoclipul să fie vertical sau pătrat. De la 15 octombrie 2024 regula se aplică și canalelor obișnuite. Un Short de peste un minut cu o revendicare activă de drepturi de autor e blocat în toată lumea.',
      table: {
        caption: 'Când un videoclip încărcat pe YouTube devine Short',
        columns: ['Videoclip', 'Rezultat', 'Bine de știut'],
        rows: [
          ['Vertical sau pătrat, până la 1 minut', 'Short', 'Revendicările pe muzică nu îl blochează'],
          ['Vertical sau pătrat, între 1 și 3 minute', 'Short', 'O revendicare activă îl blochează peste tot'],
          ['Vertical sau pătrat, peste 3 minute', 'Video obișnuit', 'Taie-l în mai multe Shorts'],
          ['Orizontal 16:9, orice durată', 'Video obișnuit', 'Reîncadrează-l în 9:16 ca să faci un Short']
        ]
      },
      sections: [
        {
          title: 'De la 60 de secunde la 3 minute',
          paragraphs: [
            'Ani la rând, un Short putea avea cel mult 60 de secunde. De la 15 octombrie 2024, videoclipurile pătrate și verticale de până la trei minute încărcate de canale obișnuite sunt considerate Shorts.',
            'Videoclipurile încărcate înainte de această dată își păstrează formatul. Un video vertical de trei minute încărcat mai devreme rămâne video obișnuit.'
          ]
        },
        {
          title: 'Pragul de un minut pentru muzică',
          paragraphs: [
            'Dacă un Short are peste un minut și o revendicare Content ID activă, YouTube îl blochează în toată lumea. O melodie pe fundal într-o predică, un discurs sau un live e suficientă pentru o revendicare.',
            'Pentru Shorts între unu și trei minute, folosește vocea ta, muzica ta sau muzică pentru care ai drepturi. Dacă nu poți scoate muzica, ține clipul sub un minut.'
          ]
        },
        {
          title: 'Cum alegi durata unui Short',
          points: [
            'Începe cu cea mai puternică frază. Oamenii decid în primele secunde dacă se uită mai departe.',
            'Folosește toate cele trei minute doar când ideea are nevoie, de exemplu pentru o explicație scurtă sau o poveste.',
            'Taie acolo unde se termină ideea, nu acolo unde se termină înregistrarea.',
            'Compară în YouTube Studio cât rețin spectatorii Shorts de durate diferite.'
          ]
        },
        {
          title: 'Cum încarci un Short de pe calculator',
          steps: [
            'Exportă clipul în 9:16 sau 1:1, de cel mult trei minute.',
            'În YouTube Studio, apasă „Creează”, apoi încarcă videoclipul și alege fișierul.',
            'Pune un titlu care spune ce va afla sau va vedea spectatorul.',
            'Publică acum sau alege o dată și o oră ca să-l programezi.'
          ]
        }
      ],
      faqs: [
        {
          question: 'De ce videoclipul meu vertical de 2 minute nu e Short?',
          answer: 'Verifică formatul și data încărcării. Trebuie să fie vertical sau pătrat, iar videoclipurile încărcate înainte de 15 octombrie 2024 păstrează vechea regulă de 60 de secunde.'
        },
        {
          question: 'Pot pune muzică într-un Short de 3 minute?',
          answer: 'Doar muzică pentru care nu vei primi o revendicare de drepturi de autor. Un Short de peste un minut cu o revendicare activă e blocat în toată lumea.'
        },
        {
          question: 'Un Short de 3 minute e mai bun decât unul de 30 de secunde?',
          answer: 'Nu în sine. Un Short mai lung ajută doar dacă spectatorii se uită mai departe, așa că lasă ideea să decidă durata.'
        }
      ]
    },
    es: {
      navLabel: 'Cuánto puede durar un YouTube Short',
      metaTitle: '¿Cuánto puede durar un YouTube Short? La regla de 3 minutos',
      metaDescription:
        'Un YouTube Short puede durar hasta 3 minutos si es vertical o cuadrado. Qué cambia después de un minuto, por qué importa la música y cuándo sigue siendo un video normal.',
      title: '¿Cuánto puede durar un YouTube Short?',
      answer:
        'Un YouTube Short puede durar hasta 3 minutos, siempre que el video sea vertical o cuadrado. Desde el 15 de octubre de 2024 esto se aplica a los canales normales. Un Short de más de un minuto con un reclamo de derechos de autor activo se bloquea en todo el mundo.',
      table: {
        caption: 'Cuándo un video subido a YouTube se convierte en Short',
        columns: ['Video', 'Resultado', 'Conviene saber'],
        rows: [
          ['Vertical o cuadrado, hasta 1 minuto', 'Short', 'Los reclamos por música no lo bloquean'],
          ['Vertical o cuadrado, de 1 a 3 minutos', 'Short', 'Un reclamo activo lo bloquea en todas partes'],
          ['Vertical o cuadrado, más de 3 minutos', 'Video normal', 'Córtalo en varios Shorts'],
          ['Horizontal 16:9, cualquier duración', 'Video normal', 'Reencuádralo en 9:16 para hacer un Short']
        ]
      },
      sections: [
        {
          title: 'De 60 segundos a 3 minutos',
          paragraphs: [
            'Durante años un Short podía durar como máximo 60 segundos. Desde el 15 de octubre de 2024, los videos cuadrados y verticales de hasta tres minutos subidos por canales normales cuentan como Shorts.',
            'Los videos subidos antes de esa fecha conservan su formato. Un video vertical de tres minutos subido antes sigue siendo un video normal.'
          ]
        },
        {
          title: 'El límite de un minuto para la música',
          paragraphs: [
            'Si un Short dura más de un minuto y tiene un reclamo de Content ID activo, YouTube lo bloquea en todo el mundo. Una canción de fondo en una charla o un directo basta para provocar un reclamo.',
            'Para Shorts de entre uno y tres minutos, usa tu voz, tu música o música de la que tengas los derechos. Si no puedes quitar la música, mantén el Short por debajo de un minuto.'
          ]
        },
        {
          title: 'Cómo elegir la duración de un Short',
          points: [
            'Empieza por la frase más fuerte. La gente decide en los primeros segundos si sigue mirando.',
            'Usa los tres minutos completos solo cuando la idea lo necesite, como una explicación breve o una historia.',
            'Corta donde termina la idea, no donde termina la grabación.',
            'Compara en YouTube Studio la retención de Shorts de distintas duraciones.'
          ]
        },
        {
          title: 'Subir un Short desde la computadora',
          steps: [
            'Exporta el clip en 9:16 o 1:1, de hasta tres minutos.',
            'En YouTube Studio, haz clic en Crear, luego en Subir videos, y elige el archivo.',
            'Pon un título que diga qué va a aprender o ver el espectador.',
            'Publica ahora o elige fecha y hora para programarlo.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Por qué mi video vertical de 2 minutos no es un Short?',
          answer: 'Revisa el formato y la fecha de subida. Tiene que ser vertical o cuadrado, y los videos subidos antes del 15 de octubre de 2024 mantienen la regla antigua de 60 segundos.'
        },
        {
          question: '¿Puedo poner música en un Short de 3 minutos?',
          answer: 'Solo música que no reciba un reclamo de derechos de autor. Un Short de más de un minuto con un reclamo activo se bloquea en todo el mundo.'
        },
        {
          question: '¿Un Short de 3 minutos es mejor que uno de 30 segundos?',
          answer: 'No por sí solo. Un Short más largo solo ayuda si los espectadores siguen mirando, así que deja que la idea decida la duración.'
        }
      ]
    }
  }
}
