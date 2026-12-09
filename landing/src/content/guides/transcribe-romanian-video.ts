import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const transcribeRomanianVideo: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.youtubeCaptions, SOURCES.youtubeCaptionFormats, SOURCES.unicodeLatinExtendedB],
  tools: ['auto-captions', 'ai-video-clipper'],
  freeTools: ['romanian-diacritics'],
  related: ['romanian-captions', 'srt-subtitles', 'add-captions'],
  copy: {
    en: {
      navLabel: 'Transcribe a video in Romanian',
      metaTitle: 'How to transcribe a video in Romanian automatically',
      metaDescription:
        'Turn Romanian speech into text: YouTube automatic captions support Romanian, what makes transcription accurate, and how to fix names and diacritics afterwards.',
      title: 'How to transcribe a video in Romanian',
      answer:
        'Use a speech recognition tool that supports Romanian, such as YouTube automatic captions or a clip tool like Sneep Cut, then read the text once and correct names, numbers and the letters ș and ț. Clear sound makes the biggest difference to accuracy.',
      table: {
        caption: 'Ways to get a Romanian transcript',
        columns: ['Option', 'Good for', 'What to watch'],
        rows: [
          ['YouTube automatic captions', 'Videos you publish on YouTube', 'Review and edit them in YouTube Studio before relying on them'],
          ['A clip tool with transcription', 'Turning the video into captioned clips', 'Read the captions before exporting'],
          ['Typing it yourself', 'Short videos or legal accuracy', 'Slow: several minutes of work per minute of video']
        ]
      },
      sections: [
        {
          title: 'Romanian is supported by the big tools',
          paragraphs: [
            'YouTube lists Romanian among the languages of its automatic captions for long videos and Shorts. YouTube itself says automatic captions can misrepresent speech because of accents, dialects or background noise, and recommends reviewing them.',
            'Clip tools such as Sneep Cut also transcribe Romanian, because they need the text to find the best moments and to create word-synced captions.'
          ]
        },
        {
          title: 'What makes a transcript accurate',
          points: [
            'A microphone close to the speaker, without music under the voice.',
            'One person speaking at a time.',
            'A clear start: transcription is often weaker on the first words and on swallowed endings.',
            'Fewer rare names; write down names in advance so you can check them quickly.'
          ]
        },
        {
          title: 'Correct the text in one pass',
          steps: [
            'Read the transcript while listening at normal speed.',
            'Fix names of people, places, churches and brands.',
            'Choose one style for numbers, digits or words, and keep it.',
            'Replace any ş and ţ with ș and ț; the free diacritics checker on this site does it in one paste.',
            'Save the text as UTF-8 so the Romanian letters survive.'
          ]
        },
        {
          title: 'Transcript, captions or SRT file',
          paragraphs: [
            'A transcript is plain text. Captions are the same text split into short lines and timed to the speech. An SRT file stores those timed lines so you can upload them to YouTube or open them in an editor. YouTube asks for SRT files in plain UTF-8.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Does YouTube transcribe Romanian automatically?',
          answer: 'Yes. Romanian is on the list of languages for YouTube automatic captions on long videos and Shorts. Review the captions in YouTube Studio, because accuracy depends on the sound.'
        },
        {
          question: 'Why does my transcript show ş instead of ș?',
          answer: 'Some tools and fonts use the older cedilla letters. Replace ş and ţ with ș and ț before you publish, for example with the free diacritics checker.'
        },
        {
          question: 'Can Sneep Cut transcribe Romanian?',
          answer: 'Yes. Sneep Cut transcribes Romanian speech to find the best moments and to create word-synced captions for your clips, with fonts that contain ă, â, î, ș and ț.'
        }
      ]
    },
    ro: {
      navLabel: 'Transcrierea unui video în română',
      metaTitle: 'Cum transcrii automat un video în limba română',
      metaDescription:
        'Transformă vorbirea în română în text: subtitrările automate YouTube suportă româna, ce face transcrierea exactă și cum corectezi apoi numele și diacriticele.',
      title: 'Cum transcrii un video în română',
      answer:
        'Folosește o unealtă de recunoaștere a vorbirii care suportă româna, de exemplu subtitrările automate YouTube sau o aplicație de clipuri ca Sneep Cut, apoi citește o dată textul și corectează numele, cifrele și literele ș și ț. Sunetul clar face cea mai mare diferență la acuratețe.',
      table: {
        caption: 'Moduri de a obține transcrierea în română',
        columns: ['Varianta', 'Bună pentru', 'La ce să fii atent'],
        rows: [
          ['Subtitrările automate YouTube', 'Videoclipuri pe care le publici pe YouTube', 'Verifică-le și corectează-le în YouTube Studio înainte să te bazezi pe ele'],
          ['O aplicație de clipuri cu transcriere', 'Transformarea videoului în clipuri cu subtitrări', 'Citește subtitrările înainte de export'],
          ['Scris de mână', 'Videoclipuri scurte sau exactitate juridică', 'Lent: câteva minute de muncă pentru fiecare minut de video']
        ]
      },
      sections: [
        {
          title: 'Româna e suportată de uneltele mari',
          paragraphs: [
            'YouTube trece româna printre limbile subtitrărilor automate pentru videoclipuri lungi și Shorts. Chiar YouTube spune că subtitrările automate pot reda greșit vorbirea din cauza accentelor, a regionalismelor sau a zgomotului de fundal și recomandă să le verifici.',
            'Și aplicațiile de clipuri ca Sneep Cut transcriu româna, pentru că au nevoie de text ca să găsească cele mai bune momente și să facă subtitrări sincronizate pe cuvinte.'
          ]
        },
        {
          title: 'Ce face o transcriere exactă',
          points: [
            'Un microfon aproape de vorbitor, fără muzică peste voce.',
            'O singură persoană care vorbește odată.',
            'Un început clar: transcrierea e adesea mai slabă la primele cuvinte și la finalurile înghițite.',
            'Mai puține nume rare; notează numele dinainte, ca să le verifici repede.'
          ]
        },
        {
          title: 'Corectează textul dintr-o singură trecere',
          steps: [
            'Citește transcrierea în timp ce asculți la viteză normală.',
            'Corectează numele de persoane, locuri, biserici și branduri.',
            'Alege un singur stil pentru numere, în cifre sau în litere, și păstrează-l.',
            'Înlocuiește ş și ţ cu ș și ț; verificatorul gratuit de diacritice de pe acest site face asta dintr-un singur paste.',
            'Salvează textul în UTF-8, ca literele românești să rămână corecte.'
          ]
        },
        {
          title: 'Transcriere, subtitrări sau fișier SRT',
          paragraphs: [
            'Transcrierea e text simplu. Subtitrările sunt același text, împărțit în rânduri scurte și sincronizat cu vorbirea. Un fișier SRT păstrează aceste rânduri cu timpii lor, ca să le încarci pe YouTube sau să le deschizi într-un editor. YouTube cere fișierele SRT în UTF-8 simplu.'
          ]
        }
      ],
      faqs: [
        {
          question: 'YouTube transcrie automat româna?',
          answer: 'Da. Româna e pe lista limbilor pentru subtitrările automate YouTube, la videoclipuri lungi și la Shorts. Verifică subtitrările în YouTube Studio, pentru că acuratețea depinde de sunet.'
        },
        {
          question: 'De ce transcrierea mea are ş în loc de ș?',
          answer: 'Unele unelte și fonturi folosesc literele vechi cu sedilă. Înlocuiește ş și ţ cu ș și ț înainte să publici, de exemplu cu verificatorul gratuit de diacritice.'
        },
        {
          question: 'Poate Sneep Cut să transcrie în română?',
          answer: 'Da. Sneep Cut transcrie vorbirea în română ca să găsească cele mai bune momente și să facă subtitrări sincronizate pe cuvinte pentru clipurile tale, cu fonturi care au ă, â, î, ș și ț.'
        }
      ]
    },
    es: {
      navLabel: 'Transcribir un video en rumano',
      metaTitle: 'Cómo transcribir automáticamente un video en rumano',
      metaDescription:
        'Convierte el habla en rumano en texto: los subtítulos automáticos de YouTube admiten el rumano, qué hace exacta una transcripción y cómo corregir nombres y diacríticos.',
      title: 'Cómo transcribir un video en rumano',
      answer:
        'Usa una herramienta de reconocimiento de voz que admita el rumano, como los subtítulos automáticos de YouTube o una app de clips como Sneep Cut, y después lee el texto una vez y corrige nombres, números y las letras ș y ț. Un sonido claro es lo que más mejora la precisión.',
      table: {
        caption: 'Formas de obtener una transcripción en rumano',
        columns: ['Opción', 'Útil para', 'Qué vigilar'],
        rows: [
          ['Subtítulos automáticos de YouTube', 'Videos que publicas en YouTube', 'Revísalos y edítalos en YouTube Studio antes de confiar en ellos'],
          ['Una app de clips con transcripción', 'Convertir el video en clips con subtítulos', 'Lee los subtítulos antes de exportar'],
          ['Escribirla a mano', 'Videos cortos o precisión legal', 'Lento: varios minutos de trabajo por minuto de video']
        ]
      },
      sections: [
        {
          title: 'Las grandes herramientas admiten el rumano',
          paragraphs: [
            'YouTube incluye el rumano entre los idiomas de sus subtítulos automáticos para videos largos y Shorts. El propio YouTube advierte que pueden transcribir mal por acentos, dialectos o ruido de fondo, y recomienda revisarlos.',
            'Las apps de clips como Sneep Cut también transcriben el rumano, porque necesitan el texto para encontrar los mejores momentos y crear subtítulos sincronizados por palabra.'
          ]
        },
        {
          title: 'Qué hace exacta una transcripción',
          points: [
            'Un micrófono cerca de quien habla, sin música debajo de la voz.',
            'Una sola persona hablando cada vez.',
            'Un comienzo claro: la transcripción suele fallar más en las primeras palabras y en los finales poco pronunciados.',
            'Menos nombres raros; apunta los nombres antes para revisarlos rápido.'
          ]
        },
        {
          title: 'Corrige el texto de una pasada',
          steps: [
            'Lee la transcripción mientras escuchas a velocidad normal.',
            'Corrige nombres de personas, lugares, iglesias y marcas.',
            'Elige un estilo para los números, en cifras o en letras, y mantenlo.',
            'Cambia ş y ţ por ș y ț; el corrector gratuito de diacríticos de este sitio lo hace con un solo pegado.',
            'Guarda el texto en UTF-8 para que las letras rumanas se conserven.'
          ]
        },
        {
          title: 'Transcripción, subtítulos o archivo SRT',
          paragraphs: [
            'Una transcripción es texto simple. Los subtítulos son el mismo texto dividido en líneas cortas y sincronizado con el habla. Un archivo SRT guarda esas líneas con sus tiempos para subirlas a YouTube o abrirlas en un editor. YouTube pide los archivos SRT en UTF-8 simple.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿YouTube transcribe automáticamente el rumano?',
          answer: 'Sí. El rumano está en la lista de idiomas de los subtítulos automáticos de YouTube para videos largos y Shorts. Revísalos en YouTube Studio, porque la precisión depende del sonido.'
        },
        {
          question: '¿Por qué mi transcripción muestra ş en lugar de ș?',
          answer: 'Algunas herramientas y fuentes usan las letras antiguas con cedilla. Cambia ş y ţ por ș y ț antes de publicar, por ejemplo con el corrector gratuito de diacríticos.'
        },
        {
          question: '¿Sneep Cut transcribe el rumano?',
          answer: 'Sí. Sneep Cut transcribe el habla en rumano para encontrar los mejores momentos y crear subtítulos sincronizados por palabra para tus clips, con fuentes que contienen ă, â, î, ș y ț.'
        }
      ]
    }
  }
}
