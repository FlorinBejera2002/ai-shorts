import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const romanianCaptions: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.unicodeLatinExtendedB, SOURCES.youtubeCaptions, SOURCES.tiktokCaptions],
  tools: ['auto-captions', 'ai-video-clipper'],
  freeTools: ['romanian-diacritics'],
  related: ['add-captions', 'clips-from-live-streams', 'video-hooks', 'capcut-alternative'],
  copy: {
    en: {
      navLabel: 'Automatic captions in Romanian',
      metaTitle: 'Automatic captions in Romanian, with correct diacritics',
      metaDescription:
        'How to get automatic Romanian captions with the right ș and ț, why many captions show ş and ţ instead, and what to check before you post a Romanian clip.',
      title: 'Automatic captions in Romanian, with correct diacritics',
      answer:
        'Generate the captions from the speech, then check three things before posting: the letters ă, â, î, ș and ț are all there, ș and ț use a comma below and not a cedilla, and names and numbers are spelled the way the speaker meant them.',
      table: {
        caption: 'The Romanian letters captions most often get wrong',
        columns: ['Correct', 'Common mistake', 'Why it happens'],
        rows: [
          ['ș (s with comma below)', 'ş (s with cedilla)', 'Older fonts and keyboards only have the cedilla form'],
          ['ț (t with comma below)', 'ţ (t with cedilla)', 'Same cause as ş'],
          ['ă, â, î', 'a, a, i', 'Text typed or exported without diacritics'],
          ['A missing letter shown as a box', '□', 'The caption font does not contain the letter']
        ]
      },
      sections: [
        {
          title: 'Why ș and ț are the letters to watch',
          paragraphs: [
            'Unicode has two versions of these letters. The correct Romanian ones have a comma below: Ș, ș, Ț and ț. The older ones, Ş, ş, Ţ and ţ, have a cedilla and come from Turkish and from early computer encodings.',
            'Many fonts and phones still produce the cedilla version, and some caption fonts do not contain the comma version at all. Then the letter shows as a box or falls back to another font in the middle of a word. On a clip where the caption is the main text on screen, viewers notice.'
          ]
        },
        {
          title: 'How to make Romanian captions, step by step',
          steps: [
            'Upload the video to a tool that transcribes Romanian speech and keeps the spoken language, without translating it.',
            'Read the whole transcript once and fix names, places and numbers.',
            'Search the text for ş and ţ and replace them with ș and ț.',
            'Pick a caption font that contains ă, â, î, ș and ț, and preview a line that uses all five.',
            'Export the clip and watch it on a phone, at the size people will see it.'
          ]
        },
        {
          title: 'What automatic transcription gets wrong in Romanian',
          points: [
            'Names of people, churches, towns and brands, which the model may not know.',
            'Words said quickly or swallowed at the end of a sentence.',
            'Numbers, which can come out as words or digits; pick one style and keep it.',
            'English words used in Romanian speech, which may be spelled the Romanian way.'
          ]
        },
        {
          title: 'Captions on the platform or burned into the video',
          paragraphs: [
            'Instagram, TikTok and YouTube can add their own automatic captions, which viewers can turn on or off. Check in each app whether Romanian is offered for your video before you rely on it.',
            'Captions burned into the video always appear, look the same on every network and keep your font and colours. For short clips that people watch without sound, burned-in captions are the safer choice, as long as the letters are right.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Why do my captions show ş instead of ș?',
          answer: 'The text or the font uses the older cedilla letter. Replace ş and ţ with ș and ț, and use a font that contains the comma-below letters.'
        },
        {
          question: 'Does Sneep Cut keep Romanian diacritics?',
          answer: 'Yes. Captions follow the language spoken in the video, and the caption fonts include ă, â, î, ș and ț. Read the transcript before exporting, as with any automatic transcription.'
        },
        {
          question: 'Should captions translate a Romanian video into English?',
          answer: 'Only if your audience is not Romanian. For a Romanian audience, keep the captions in Romanian so they match what people hear.'
        }
      ]
    },
    ro: {
      navLabel: 'Subtitrări automate în română',
      metaTitle: 'Subtitrări automate în română, cu diacritice corecte',
      metaDescription:
        'Cum faci subtitrări automate în română cu ș și ț corecte, de ce multe subtitrări afișează ş și ţ și ce verifici înainte să postezi un clip în română.',
      title: 'Subtitrări automate în română, cu diacritice corecte',
      answer:
        'Generează subtitrările din vorbire, apoi verifică trei lucruri înainte să postezi: literele ă, â, î, ș și ț apar toate, ș și ț au virgulă dedesubt, nu sedilă, iar numele și cifrele sunt scrise cum le-a vrut vorbitorul.',
      table: {
        caption: 'Literele românești greșite cel mai des în subtitrări',
        columns: ['Corect', 'Greșeala frecventă', 'De ce apare'],
        rows: [
          ['ș (s cu virgulă)', 'ş (s cu sedilă)', 'Fonturile și tastaturile vechi au doar varianta cu sedilă'],
          ['ț (t cu virgulă)', 'ţ (t cu sedilă)', 'Aceeași cauză ca la ş'],
          ['ă, â, î', 'a, a, i', 'Text scris sau exportat fără diacritice'],
          ['O literă care apare ca un pătrățel', '□', 'Fontul subtitrării nu conține litera']
        ]
      },
      sections: [
        {
          title: 'De ce ș și ț sunt literele la care să fii atent',
          paragraphs: [
            'Unicode are două variante ale acestor litere. Cele românești corecte au virgulă dedesubt: Ș, ș, Ț și ț. Cele vechi, Ş, ş, Ţ și ţ, au sedilă și vin din turcă și din primele codificări de pe calculatoare.',
            'Multe fonturi și telefoane încă produc varianta cu sedilă, iar unele fonturi pentru subtitrări nu conțin deloc varianta cu virgulă. Atunci litera apare ca un pătrățel sau trece la alt font în mijlocul cuvântului. Pe un clip în care subtitrarea e textul principal de pe ecran, oamenii observă imediat.'
          ]
        },
        {
          title: 'Cum faci subtitrări în română, pas cu pas',
          steps: [
            'Încarcă videoclipul într-o unealtă care transcrie vorbirea în română și păstrează limba vorbită, fără să o traducă.',
            'Citește o dată toată transcrierea și corectează numele, locurile și cifrele.',
            'Caută în text ş și ţ și înlocuiește-le cu ș și ț.',
            'Alege un font de subtitrare care are ă, â, î, ș și ț și verifică un rând care le folosește pe toate cinci.',
            'Exportă clipul și privește-l pe telefon, la mărimea la care îl vor vedea oamenii.'
          ]
        },
        {
          title: 'Ce greșește transcrierea automată în română',
          points: [
            'Numele de persoane, biserici, orașe și branduri, pe care modelul poate să nu le cunoască.',
            'Cuvintele spuse repede sau înghițite la final de frază.',
            'Cifrele, care pot ieși în litere sau în cifre; alege un stil și păstrează-l.',
            'Cuvintele englezești folosite în vorbirea în română, care pot fi scrise românește.'
          ]
        },
        {
          title: 'Subtitrări din platformă sau arse în video',
          paragraphs: [
            'Instagram, TikTok și YouTube pot adăuga propriile subtitrări automate, pe care spectatorii le pornesc sau le opresc. Verifică în fiecare aplicație dacă româna e disponibilă pentru videoclipul tău înainte să te bazezi pe ele.',
            'Subtitrările arse în video apar mereu, arată la fel pe toate rețelele și îți păstrează fontul și culorile. Pentru clipuri scurte pe care oamenii le văd fără sunet, sunt alegerea mai sigură, cu condiția ca literele să fie corecte.'
          ]
        }
      ],
      faqs: [
        {
          question: 'De ce subtitrările mele afișează ş în loc de ș?',
          answer: 'Textul sau fontul folosește litera veche cu sedilă. Înlocuiește ş și ţ cu ș și ț și folosește un font care are literele cu virgulă.'
        },
        {
          question: 'Sneep Cut păstrează diacriticele românești?',
          answer: 'Da. Subtitrările urmează limba vorbită în video, iar fonturile subtitrărilor au ă, â, î, ș și ț. Citește transcrierea înainte de export, ca la orice transcriere automată.'
        },
        {
          question: 'Ar trebui să traduc în engleză subtitrările unui video în română?',
          answer: 'Doar dacă publicul tău nu e român. Pentru un public român, păstrează subtitrările în română, ca să se potrivească cu ce aud oamenii.'
        }
      ]
    },
    es: {
      navLabel: 'Subtítulos automáticos en rumano',
      metaTitle: 'Subtítulos automáticos en rumano, con diacríticos correctos',
      metaDescription:
        'Cómo obtener subtítulos automáticos en rumano con ș y ț correctas, por qué muchos subtítulos muestran ş y ţ y qué revisar antes de publicar un clip en rumano.',
      title: 'Subtítulos automáticos en rumano, con diacríticos correctos',
      answer:
        'Genera los subtítulos a partir del habla y revisa tres cosas antes de publicar: que aparezcan ă, â, î, ș y ț, que ș y ț lleven coma debajo y no cedilla, y que nombres y números estén escritos como quería quien habla.',
      table: {
        caption: 'Las letras rumanas que más fallan en los subtítulos',
        columns: ['Correcto', 'Error frecuente', 'Por qué ocurre'],
        rows: [
          ['ș (s con coma)', 'ş (s con cedilla)', 'Las fuentes y teclados antiguos solo tienen la forma con cedilla'],
          ['ț (t con coma)', 'ţ (t con cedilla)', 'La misma causa que ş'],
          ['ă, â, î', 'a, a, i', 'Texto escrito o exportado sin diacríticos'],
          ['Una letra que aparece como un cuadro', '□', 'La fuente del subtítulo no contiene la letra']
        ]
      },
      sections: [
        {
          title: 'Por qué hay que vigilar ș y ț',
          paragraphs: [
            'Unicode tiene dos versiones de estas letras. Las rumanas correctas llevan coma debajo: Ș, ș, Ț y ț. Las antiguas, Ş, ş, Ţ y ţ, llevan cedilla y vienen del turco y de las primeras codificaciones informáticas.',
            'Muchas fuentes y teléfonos todavía producen la versión con cedilla, y algunas fuentes de subtítulos no tienen la versión con coma. Entonces la letra aparece como un cuadro o cambia a otra fuente en mitad de la palabra. En un clip donde el subtítulo es el texto principal, se nota enseguida.'
          ]
        },
        {
          title: 'Cómo hacer subtítulos en rumano, paso a paso',
          steps: [
            'Sube el video a una herramienta que transcriba el habla en rumano y mantenga el idioma, sin traducirlo.',
            'Lee la transcripción completa una vez y corrige nombres, lugares y números.',
            'Busca ş y ţ en el texto y cámbialas por ș y ț.',
            'Elige una fuente de subtítulos que tenga ă, â, î, ș y ț y prueba una línea que use las cinco.',
            'Exporta el clip y míralo en un móvil, al tamaño en que lo verá la gente.'
          ]
        },
        {
          title: 'Lo que la transcripción automática falla en rumano',
          points: [
            'Nombres de personas, iglesias, ciudades y marcas que el modelo puede no conocer.',
            'Palabras dichas rápido o perdidas al final de la frase.',
            'Números, que pueden salir en letras o en cifras; elige un estilo y mantenlo.',
            'Palabras en inglés usadas al hablar rumano, que pueden escribirse a la rumana.'
          ]
        },
        {
          title: 'Subtítulos de la plataforma o incrustados en el video',
          paragraphs: [
            'Instagram, TikTok y YouTube pueden añadir sus propios subtítulos automáticos, que el espectador activa o desactiva. Comprueba en cada app si el rumano está disponible para tu video antes de depender de ellos.',
            'Los subtítulos incrustados en el video aparecen siempre, se ven igual en todas las redes y mantienen tu fuente y tus colores. Para clips cortos que se ven sin sonido son la opción más segura, siempre que las letras sean correctas.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Por qué mis subtítulos muestran ş en lugar de ș?',
          answer: 'El texto o la fuente usa la letra antigua con cedilla. Cambia ş y ţ por ș y ț y usa una fuente que tenga las letras con coma.'
        },
        {
          question: '¿Sneep Cut mantiene los diacríticos rumanos?',
          answer: 'Sí. Los subtítulos siguen el idioma hablado en el video y las fuentes de subtítulos incluyen ă, â, î, ș y ț. Lee la transcripción antes de exportar, como con cualquier transcripción automática.'
        },
        {
          question: '¿Debo traducir al inglés los subtítulos de un video en rumano?',
          answer: 'Solo si tu público no es rumano. Para un público rumano, mantén los subtítulos en rumano para que coincidan con lo que se oye.'
        }
      ]
    }
  }
}
