import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const clipsFromLiveStreams: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.youtubeThreeMinutes, SOURCES.instagramRecord],
  tools: ['youtube-to-shorts', 'long-video-to-shorts', 'for/churches-and-speakers'],
  related: ['horizontal-to-vertical', 'video-length', 'video-hooks', 'sermon-clips'],
  copy: {
    en: {
      navLabel: 'Make clips from a live stream',
      metaTitle: 'How to make clips from a live stream (YouTube, Twitch)',
      metaDescription:
        'Turn a finished live stream into short vertical clips: save the recording, mark the moments, crop, caption and post them over the following days.',
      title: 'How to make clips from a live stream',
      answer:
        'Save the full recording as soon as the stream ends, find the moments that make sense without the rest, crop them to 9:16, add captions and post them one by one over the following days.',
      sections: [
        {
          title: 'Before the stream',
          points: [
            'Record locally too, not only on the platform. The local file is usually sharper and you do not depend on how long the platform keeps the recording.',
            'Record your voice on a separate track from the music and the game, if your program allows it.',
            'Keep the camera image large enough to fill the upper half of a phone screen.'
          ]
        },
        {
          title: 'During the stream, leave yourself marks',
          paragraphs: [
            'Looking for a good minute in a three-hour recording is the slowest part. Write down the time when something happens, or ask someone from the chat or the team to do it.',
            'A simple line is enough: the hour, two words about the moment and why it worked.'
          ]
        },
        {
          title: 'After the stream, step by step',
          steps: [
            'Download or save the full recording the same day.',
            'Go to the marked times and find the sentence where the moment really begins.',
            'Cut the greeting, the waiting and the answers to messages that cannot be seen.',
            'Crop to 9:16. For gameplay, put the camera above and the game below.',
            'Add captions and, if needed, one line that says what is going on.',
            'Schedule the clips for the following days, not all in one evening.'
          ]
        },
        {
          title: 'Which moments work as clips',
          points: [
            'A question from the chat, read aloud, followed by a full answer.',
            'A short explanation that you repeat in every stream.',
            'A strong reaction, with the cause included in the clip.',
            'A story with a beginning and an end.',
            'A disagreement in which both sides can be heard.'
          ]
        },
        {
          title: 'Watch out for the music',
          paragraphs: ['Music played during the stream ends up in the clips. On YouTube, a Short longer than one minute with an active copyright claim is blocked everywhere. A separate voice track lets you leave the music out.']
        },
        {
          title: 'With Sneep Cut',
          paragraphs: ['After the stream has ended, upload the recording, pick it from your YouTube channel or paste its YouTube link if it is public or unlisted. Sneep Cut looks for the moments based on what is said, crops them vertically and adds captions. For Twitch or other platforms, download your recording and upload the file.']
        }
      ],
      faqs: [
        {
          question: 'Can I clip a stream that is still live?',
          answer: 'Not with Sneep Cut. It works with finished recordings, so wait for the stream to end and for the recording to become available.'
        },
        {
          question: 'Can I make clips from someone else’s stream?',
          answer: 'Only with their permission. A public stream is still the work of the person who made it.'
        },
        {
          question: 'How many clips can a stream give?',
          answer: 'It depends on how much is said in it. A conversation or a lesson usually gives more than hours of quiet gameplay.'
        }
      ]
    },
    ro: {
      navLabel: 'Clipuri dintr-o transmisiune live',
      metaTitle: 'Cum faci clipuri dintr-un live (YouTube, Twitch)',
      metaDescription:
        'Transformă un live încheiat în clipuri scurte verticale: salvezi înregistrarea, notezi momentele, încadrezi, pui subtitrări și postezi în zilele următoare.',
      title: 'Cum faci clipuri dintr-o transmisiune live',
      answer:
        'Salvează înregistrarea completă imediat ce se termină live-ul, găsește momentele care au sens fără restul, încadrează-le 9:16, pune subtitrări și postează-le pe rând în zilele următoare.',
      sections: [
        {
          title: 'Înainte de live',
          points: [
            'Înregistrează și local, nu doar pe platformă. Fișierul local e de obicei mai clar și nu depinzi de cât timp păstrează platforma înregistrarea.',
            'Înregistrează vocea pe o pistă separată de muzică și de joc, dacă programul tău permite.',
            'Ține imaginea camerei destul de mare încât să umple jumătatea de sus a unui ecran de telefon.'
          ]
        },
        {
          title: 'În timpul live-ului, lasă-ți semne',
          paragraphs: [
            'Căutarea unui minut bun într-o înregistrare de trei ore e partea cea mai lentă. Notează ora când se întâmplă ceva sau roagă pe cineva din chat ori din echipă să o facă.',
            'Ajunge un rând simplu: ora, două cuvinte despre moment și de ce a mers.'
          ]
        },
        {
          title: 'După live, pas cu pas',
          steps: [
            'Descarcă sau salvează înregistrarea completă în aceeași zi.',
            'Mergi la orele notate și găsește propoziția cu care începe de fapt momentul.',
            'Taie salutul, așteptarea și răspunsurile la mesaje care nu se văd.',
            'Încadrează 9:16. La jocuri, pune camera sus și jocul jos.',
            'Adaugă subtitrări și, dacă e nevoie, un rând care spune ce se întâmplă.',
            'Programează clipurile pentru zilele următoare, nu pe toate într-o seară.'
          ]
        },
        {
          title: 'Ce momente merg ca clipuri',
          points: [
            'O întrebare din chat, citită cu voce tare, urmată de un răspuns complet.',
            'O explicație scurtă pe care o repeți la fiecare live.',
            'O reacție puternică, cu tot cu ce a provocat-o.',
            'O poveste cu început și sfârșit.',
            'O contradicție în care se aud ambele părți.'
          ]
        },
        {
          title: 'Pentru biserici și conferințe',
          paragraphs: ['Dacă transmiteți slujba sau conferința, luați sunetul direct din pupitrul de sunet, nu din microfonul camerei. Un mesaj care se aude clar se taie mai ușor și se subtitrează mai corect decât unul cu ecou din sală.']
        },
        {
          title: 'Atenție la muzică',
          paragraphs: ['Muzica din live ajunge și în clipuri. Pe YouTube, un Short de peste un minut cu o revendicare activă de drepturi de autor e blocat peste tot. Cu vocea pe o pistă separată, poți lăsa muzica afară.']
        },
        {
          title: 'Cu Sneep Cut',
          paragraphs: ['După ce live-ul s-a încheiat, încarci înregistrarea, o alegi de pe canalul tău de YouTube sau îi lipești linkul de YouTube, dacă e publică sau nelistată. Sneep Cut caută momentele după ce se spune, le încadrează vertical și pune subtitrări. Pentru Twitch sau alte platforme, descarci înregistrarea ta și încarci fișierul.']
        }
      ],
      faqs: [
        {
          question: 'Pot face clipuri cât timp sunt încă live?',
          answer: 'Nu cu Sneep Cut. Lucrează cu înregistrări încheiate, așa că așteaptă să se termine live-ul și să apară înregistrarea.'
        },
        {
          question: 'Pot face clipuri din live-ul altcuiva?',
          answer: 'Doar cu permisiunea lui. Un live public rămâne munca celui care l-a făcut.'
        },
        {
          question: 'Câte clipuri ies dintr-un live?',
          answer: 'Depinde cât se vorbește în el. O discuție sau o lecție dă de obicei mai multe decât ore de joc în liniște.'
        }
      ]
    },
    es: {
      navLabel: 'Clips de una transmisión en directo',
      metaTitle: 'Cómo hacer clips de un directo (YouTube, Twitch, Kick)',
      metaDescription:
        'Convierte un directo terminado en clips verticales: guarda la grabación, marca los momentos, recorta, pon subtítulos y publica en los días siguientes.',
      title: 'Cómo hacer clips de una transmisión en directo',
      answer:
        'Guarda la grabación completa en cuanto termine el directo, busca los momentos que se entienden sin el resto, recórtalos a 9:16, ponles subtítulos y publícalos uno a uno en los días siguientes.',
      sections: [
        {
          title: 'Antes del directo',
          points: [
            'Graba también en tu equipo, no solo en la plataforma. El archivo local suele verse mejor y no dependes de cuánto tiempo guarde la plataforma la grabación.',
            'Graba tu voz en una pista separada de la música y del juego, si tu programa lo permite.',
            'Deja la imagen de la cámara con tamaño suficiente para llenar la mitad superior de un teléfono.'
          ]
        },
        {
          title: 'Durante el directo, deja marcas',
          paragraphs: [
            'Buscar un buen minuto en una grabación de tres horas es la parte más lenta. Apunta la hora cuando pase algo, o pide a alguien del chat o del equipo que lo haga.',
            'Basta una línea: la hora, dos palabras sobre el momento y por qué funcionó.'
          ]
        },
        {
          title: 'Después del directo, paso a paso',
          steps: [
            'Descarga o guarda la grabación completa el mismo día.',
            'Ve a las horas apuntadas y busca la frase con la que empieza de verdad el momento.',
            'Quita el saludo, las esperas y las respuestas a mensajes que no se ven.',
            'Recorta a 9:16. Si es una partida, pon la cámara arriba y el juego abajo.',
            'Añade subtítulos y, si hace falta, una línea que explique qué pasa.',
            'Programa los clips para los días siguientes, no todos en una noche.'
          ]
        },
        {
          title: 'Qué momentos funcionan como clips',
          points: [
            'Una pregunta del chat leída en voz alta y respondida por completo.',
            'Una explicación corta que repites en cada directo.',
            'Una reacción fuerte, junto con lo que la provocó.',
            'Una historia con principio y final.',
            'Un desacuerdo en el que se oye a las dos partes.'
          ]
        },
        {
          title: 'Cuidado con la música',
          paragraphs: ['La música del directo acaba también en los clips. En YouTube, un Short de más de un minuto con una reclamación de derechos activa queda bloqueado en todo el mundo. Con la voz en una pista separada puedes dejar fuera la música.']
        },
        {
          title: 'Con Sneep Cut',
          paragraphs: ['Cuando el directo haya terminado, sube la grabación, elígela de tu canal de YouTube o pega su enlace de YouTube si es pública u oculta. Sneep Cut busca los momentos según lo que se dice, los recorta en vertical y añade subtítulos. Para Twitch, Kick u otras plataformas, descarga tu grabación y sube el archivo.']
        }
      ],
      faqs: [
        {
          question: '¿Puedo hacer clips mientras sigo en directo?',
          answer: 'Con Sneep Cut no. Trabaja con grabaciones terminadas, así que espera a que acabe el directo y esté disponible la grabación.'
        },
        {
          question: '¿Puedo hacer clips del directo de otra persona?',
          answer: 'Solo con su permiso. Un directo público sigue siendo el trabajo de quien lo hizo.'
        },
        {
          question: '¿Cuántos clips salen de un directo?',
          answer: 'Depende de cuánto se hable. Una conversación o una clase suele dar más que horas de juego en silencio.'
        }
      ]
    }
  }
}
