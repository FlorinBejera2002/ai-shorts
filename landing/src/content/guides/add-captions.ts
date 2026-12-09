import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const addCaptions: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.tiktokCaptions, SOURCES.youtubeCaptions],
  tools: ['auto-captions', 'ai-video-clipper'],
  freeTools: ['romanian-diacritics'],
  related: ['romanian-captions', 'video-sizes', 'video-hooks', 'srt-subtitles', 'transcribe-romanian-video'],
  copy: {
    en: {
      navLabel: 'Add captions to a video',
      metaTitle: 'How to add captions to a video for TikTok, Reels, Shorts',
      metaDescription:
        'Add automatic captions on TikTok and YouTube step by step, learn when to burn them into the video, and check them for mistakes before posting.',
      title: 'How to add captions to a video',
      answer:
        'You have two options: turn on the automatic captions of the network where you post, or put the text into the video itself before you upload it. The second option looks the same everywhere and needs to be done only once.',
      table: {
        caption: 'Captions from the app or inside the video',
        columns: ['What differs', 'From the app', 'Inside the video'],
        rows: [
          ['Look', 'Chosen by the app', 'Your font, colour and position'],
          ['Several networks', 'Set up again on each one', 'One file for all'],
          ['Corrections after posting', 'Usually possible', 'You have to upload again'],
          ['Viewer can turn them off', 'Yes', 'No']
        ]
      },
      sections: [
        {
          title: 'On TikTok',
          steps: [
            'Record or upload the video and go to the preview screen.',
            'Tap Captions on the side panel. The speech is turned into text.',
            'Read each line, correct it and save.',
            'On the post screen, under More options, use Select video language if the language was not recognised correctly.'
          ]
        },
        {
          title: 'On YouTube',
          paragraphs: ['YouTube can create automatic captions for regular videos and for Shorts, in languages that include English, Romanian and Spanish. They may appear some time after the upload.'],
          steps: ['Open YouTube Studio and choose Subtitles.', 'Choose the video and open its automatic captions.', 'Correct the text and publish the changes.']
        },
        {
          title: 'On Instagram',
          paragraphs: ['Captions for reels are managed in the mobile app, not on the computer, and the options depend on your phone and language. If you prepare videos on a computer, captions placed inside the video are the simpler way.']
        },
        {
          title: 'What to check before you post',
          points: [
            'Names of people, places and companies. These are the most common mistakes.',
            'Numbers, prices and dates.',
            'Words that sound alike and change the meaning of the sentence.',
            'The position: the text must not cover the mouth or sit under the app buttons.',
            'The speed: if you cannot read a line once without hurrying, split it.'
          ]
        },
        {
          title: 'With Sneep Cut',
          paragraphs: ['Sneep Cut writes the captions from the speech in your video, times them word by word and puts them on every clip it creates. You correct the text, choose the style and export a single file for all networks. Captions are included in the free plan too.']
        }
      ],
      faqs: [
        {
          question: 'Are captions and subtitles the same thing?',
          answer: 'Strictly speaking, captions write down what is heard, in the same language, and subtitles translate. In everyday speech both words are used for the text on the screen.'
        },
        {
          question: 'Can I use both kinds at the same time?',
          answer: 'Better not. If the text is already in the video, turn off the automatic captions so viewers do not see two versions on top of each other.'
        },
        {
          question: 'Why are my automatic captions wrong?',
          answer: 'Usually because of background noise, music over the voice, several people talking at once or a wrong language setting. Cleaner sound fixes more than any editor.'
        }
      ]
    },
    ro: {
      navLabel: 'Pune subtitrări pe un video',
      metaTitle: 'Cum pui subtitrări pe un video: TikTok, Reels, Shorts',
      metaDescription:
        'Subtitrări automate pe TikTok și YouTube, pas cu pas. Află când e mai bine să le pui direct în video și ce greșeli să cauți înainte să postezi.',
      title: 'Cum pui subtitrări pe un video',
      answer:
        'Ai două variante: pornești subtitrările automate ale rețelei pe care postezi sau pui textul direct în video, înainte să-l încarci. A doua arată la fel peste tot și se face o singură dată.',
      table: {
        caption: 'Subtitrări din aplicație sau direct în video',
        columns: ['Ce diferă', 'Din aplicație', 'Direct în video'],
        rows: [
          ['Aspect', 'Ales de aplicație', 'Fontul, culoarea și poziția ta'],
          ['Mai multe rețele', 'Le setezi din nou pe fiecare', 'Un singur fișier pentru toate'],
          ['Corecturi după postare', 'De obicei se poate', 'Trebuie să încarci din nou'],
          ['Privitorul le poate opri', 'Da', 'Nu']
        ]
      },
      sections: [
        {
          title: 'Pe TikTok',
          steps: [
            'Filmează sau încarcă videoclipul și mergi la ecranul de previzualizare.',
            'Apasă pe subtitrări (Captions) în panoul lateral. Vorbirea e transformată în text.',
            'Citește fiecare rând, corectează-l și salvează.',
            'Dacă limba nu a fost recunoscută bine, alege limba videoclipului din „Mai multe opțiuni”, pe ecranul de postare.'
          ]
        },
        {
          title: 'Pe YouTube',
          paragraphs: ['YouTube poate crea subtitrări automate pentru videoclipuri obișnuite și pentru Shorts, inclusiv în română, engleză și spaniolă. Pot apărea la ceva timp după încărcare.'],
          steps: ['Deschide YouTube Studio și alege „Subtitrări”.', 'Alege videoclipul și deschide subtitrările automate.', 'Corectează textul și publică modificările.']
        },
        {
          title: 'Pe Instagram',
          paragraphs: ['Subtitrările pentru Reels se administrează din aplicația de pe telefon, nu de pe calculator, iar opțiunile depind de telefon și de limbă. Dacă lucrezi pe calculator, e mai simplu să pui textul direct în video.']
        },
        {
          title: 'Ce verifici înainte să postezi',
          points: [
            'Numele de persoane, locuri și firme. Aici apar cele mai multe greșeli.',
            'Cifrele, prețurile și datele.',
            'Diacriticele și cuvintele care sună la fel, dar schimbă sensul.',
            'Poziția: textul să nu acopere gura și să nu stea sub butoanele aplicației.',
            'Viteza: dacă nu poți citi un rând o dată, fără grabă, împarte-l în două.'
          ]
        },
        {
          title: 'Cu Sneep Cut',
          paragraphs: ['Sneep Cut scrie subtitrările din vorbirea din video, le sincronizează cuvânt cu cuvânt și le pune pe fiecare clip pe care îl creează. Tu corectezi textul, alegi stilul și exporți un singur fișier pentru toate rețelele. Subtitrările sunt incluse și în planul gratuit.']
        }
      ],
      faqs: [
        {
          question: 'Există subtitrări automate în română?',
          answer: 'Da. Româna e pe lista de limbi pentru subtitrările automate YouTube, iar Sneep Cut urmează limba vorbită în video. Verifică totuși numele și diacriticele înainte să postezi.'
        },
        {
          question: 'Pot folosi ambele variante deodată?',
          answer: 'Mai bine nu. Dacă textul e deja în video, oprește subtitrările automate, ca oamenii să nu vadă două versiuni una peste alta.'
        },
        {
          question: 'De ce ies greșit subtitrările automate?',
          answer: 'De obicei din cauza zgomotului, a muzicii peste voce, a mai multor oameni care vorbesc deodată sau a limbii setate greșit. Un sunet curat rezolvă mai mult decât orice editor.'
        }
      ]
    },
    es: {
      navLabel: 'Poner subtítulos a un video',
      metaTitle: 'Cómo poner subtítulos a un video: TikTok, Reels, Shorts',
      metaDescription:
        'Subtítulos automáticos en TikTok y YouTube paso a paso. Aprende cuándo conviene incrustarlos en el video y qué errores revisar antes de publicar.',
      title: 'Cómo poner subtítulos a un video',
      answer:
        'Tienes dos opciones: activar los subtítulos automáticos de la red donde publicas o poner el texto dentro del video antes de subirlo. La segunda se ve igual en todas partes y solo se hace una vez.',
      table: {
        caption: 'Subtítulos de la aplicación o dentro del video',
        columns: ['Qué cambia', 'De la aplicación', 'Dentro del video'],
        rows: [
          ['Aspecto', 'Lo decide la aplicación', 'Tu tipografía, color y posición'],
          ['Varias redes', 'Se configuran en cada una', 'Un solo archivo para todas'],
          ['Corregir después de publicar', 'Normalmente se puede', 'Hay que volver a subir'],
          ['El espectador puede quitarlos', 'Sí', 'No']
        ]
      },
      sections: [
        {
          title: 'En TikTok',
          steps: [
            'Graba o sube el video y ve a la pantalla de vista previa.',
            'Toca Subtítulos en el panel lateral. La voz se convierte en texto.',
            'Lee cada línea, corrígela y guarda.',
            'Si el idioma no se reconoció bien, elígelo en «Más opciones», en la pantalla de publicación.'
          ]
        },
        {
          title: 'En YouTube',
          paragraphs: ['YouTube puede crear subtítulos automáticos para videos normales y para Shorts, en idiomas que incluyen español, inglés y rumano. Pueden tardar un poco en aparecer después de la subida.'],
          steps: ['Abre YouTube Studio y elige «Subtítulos».', 'Elige el video y abre sus subtítulos automáticos.', 'Corrige el texto y publica los cambios.']
        },
        {
          title: 'En Instagram',
          paragraphs: ['Los subtítulos de los Reels se gestionan en la aplicación del teléfono, no en la computadora, y las opciones dependen del teléfono y del idioma. Si preparas los videos en la computadora, es más sencillo poner el texto dentro del video.']
        },
        {
          title: 'Qué revisar antes de publicar',
          points: [
            'Nombres de personas, lugares y empresas. Ahí están casi todos los errores.',
            'Cifras, precios y fechas.',
            'Tildes y palabras que suenan igual pero cambian el sentido.',
            'La posición: el texto no debe tapar la boca ni quedar bajo los botones de la aplicación.',
            'La velocidad: si no puedes leer una línea una vez sin prisa, divídela.'
          ]
        },
        {
          title: 'Con Sneep Cut',
          paragraphs: ['Sneep Cut escribe los subtítulos a partir de la voz del video, los sincroniza palabra por palabra y los pone en cada clip que crea. Tú corriges el texto, eliges el estilo y exportas un solo archivo para todas las redes. Los subtítulos también están incluidos en el plan gratuito.']
        }
      ],
      faqs: [
        {
          question: '¿Hay subtítulos automáticos en español?',
          answer: 'Sí. El español está en la lista de idiomas de los subtítulos automáticos de YouTube, y Sneep Cut sigue el idioma que se habla en el video.'
        },
        {
          question: '¿Puedo usar los dos tipos a la vez?',
          answer: 'Mejor no. Si el texto ya está en el video, desactiva los subtítulos automáticos para que no se vean dos versiones superpuestas.'
        },
        {
          question: '¿Por qué salen mal los subtítulos automáticos?',
          answer: 'Suele ser por ruido de fondo, música sobre la voz, varias personas hablando a la vez o un idioma mal configurado. Un sonido limpio arregla más que cualquier editor.'
        }
      ]
    }
  }
}
