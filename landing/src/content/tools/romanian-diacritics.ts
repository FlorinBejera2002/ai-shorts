import type { Faq } from '@/content/copy/types'
import type { GuideSection } from '@/content/guides'
import type { DiacriticFixKind } from '@/lib/diacritics'
import type { Locale } from '@/lib/i18n'

export const DIACRITICS_TOOL_PATH = '/tools/romanian-diacritics'

export type DiacriticsToolUi = {
  inputLabel: string
  outputLabel: string
  example: string
  exampleText: string
  clear: string
  copy: string
  copied: string
  empty: string
  noFixes: string
  /** Use {count}. */
  fixesTotal: string
  kinds: Record<DiacriticFixKind, string>
  noDiacritics: string
  privacy: string
}

export type DiacriticsToolCopy = {
  navLabel: string
  metaTitle: string
  metaDescription: string
  title: string
  answer: string
  ui: DiacriticsToolUi
  sections: GuideSection[]
  faqs: Faq[]
  relatedTitle: string
}

const EXAMPLE_TEXT =
  'Ştiinţa şi tehnologia schimbă felul în care ţinem legătura. Mãine postãm un clip nou, iar subtitrÄƒrile sunt deja pregÄƒtite È™i verificate.'

export const DIACRITICS_TOOL: Record<Locale, DiacriticsToolCopy> = {
  ro: {
    navLabel: 'Verificator de diacritice românești',
    metaTitle: 'Verificator diacritice: ş și ţ în ș și ț, gratuit',
    metaDescription:
      'Lipește un text și corectează diacriticele românești: ş și ţ cu sedilă devin ș și ț cu virgulă, iar È™, Äƒ și ã devin ș și ă. Gratuit, fără cont.',
    title: 'Verificator de diacritice românești',
    answer:
      'Lipește textul mai jos. Verificatorul înlocuiește ş și ţ cu sedilă cu ș și ț cu virgulă, repară literele stricate de codare (È™, È›, Äƒ, Ã¢, Ã®) și pe ã scris în loc de ă, apoi îți arată ce a schimbat.',
    ui: {
      inputLabel: 'Textul tău',
      outputLabel: 'Textul corectat',
      example: 'Încearcă un exemplu',
      exampleText: EXAMPLE_TEXT,
      clear: 'Golește',
      copy: 'Copiază textul corectat',
      copied: 'Textul corectat a fost copiat.',
      empty: 'Lipește un text ca să vezi corecturile.',
      noFixes: 'Nu am găsit nimic de corectat.',
      fixesTotal: 'Corecturi: {count}',
      kinds: {
        encoding: 'litere stricate de codare',
        cedilla: 'sedilă în loc de virgulă',
        tilde: 'ã în loc de ă'
      },
      noDiacritics:
        'Textul nu conține deloc ă, â, î, ș sau ț. Probabil a fost scris fără diacritice; pe acestea trebuie să le adaugi tu.',
      privacy: 'Textul rămâne în browserul tău și nu este trimis nicăieri.'
    },
    sections: [
      {
        title: 'Ce corectează verificatorul',
        points: [
          'ş și ţ cu sedilă (sub literă e un cârlig) devin ș și ț cu virgulă, forma corectă în limba română. La fel Ş și Ţ.',
          'Literele stricate de o codare greșită: È™ devine ș, È› devine ț, Äƒ devine ă, Ã¢ devine â, Ã® devine î, inclusiv majusculele.',
          'ã (a cu tildă), folosit uneori în loc de ă pe tastaturi vechi, devine ă.',
          'Literele scrise ca s sau t urmat de un semn separat sunt unite într-o singură literă.'
        ]
      },
      {
        title: 'De ce contează ș și ț cu virgulă',
        paragraphs: [
          'Unicode are două variante pentru aceste litere. Cele corecte pentru română au virgulă dedesubt: Ș, ș, Ț, ț. Variantele cu sedilă, Ş, ş, Ţ, ţ, vin din turcă și din primele codări folosite pe calculatoare.',
          'Diferența se vede mai ales în subtitrări și în titluri mari: multe fonturi nu au varianta cu sedilă sau o desenează altfel, iar litera apare ca un pătrat sau într-un alt font, în mijlocul cuvântului. Și căutarea are de suferit: un cuvânt scris cu ş nu este același șir de caractere cu cel scris cu ș.'
        ]
      },
      {
        title: 'Ce nu poate face',
        paragraphs: [
          'Verificatorul nu adaugă diacriticele care lipsesc. Dacă textul a fost scris fără ele, de exemplu „fara” în loc de „fără”, alegerea literei depinde de sens, iar asta cere un om sau un corector ortografic. Când textul nu are deloc diacritice, verificatorul te anunță.'
        ]
      },
      {
        title: 'Cum scrii direct ș și ț corecte',
        points: [
          'Windows: adaugă tastatura „Română (Standard)”, nu „Română (Moștenit)”, care scrie cu sedilă.',
          'macOS: adaugă sursa de intrare „Română - Standard”.',
          'Telefon: alege tastatura în limba română și ține apăsat pe s sau t; trece textul prin verificator dacă nu ești sigur ce formă ai primit.'
        ]
      }
    ],
    faqs: [
      {
        question: 'Care e diferența dintre ş și ș?',
        answer:
          'ș are o virgulă sub literă și este forma corectă în limba română. ş are o sedilă, un mic cârlig, și ține de turcă. Arată asemănător, dar pentru calculator sunt caractere diferite.'
      },
      {
        question: 'Verificatorul trimite textul undeva?',
        answer:
          'Nu. Corectura se face în browserul tău, pe dispozitivul tău. Textul nu este trimis la Sneep Cut și nici altundeva.'
      },
      {
        question: 'De ce văd È™ sau Äƒ în loc de ș și ă?',
        answer:
          'Textul a fost salvat în UTF-8, dar a fost citit ca Windows-1252, de exemplu la un export din Excel sau dintr-un program vechi. Verificatorul recunoaște aceste combinații și le transformă înapoi în literele românești.'
      },
      {
        question: 'Pot folosi verificatorul pentru subtitrări?',
        answer:
          'Da. Lipește textul subtitrărilor sau conținutul unui fișier SRT, copiază rezultatul și salvează-l la loc. Marcajele de timp rămân neschimbate.'
      },
      {
        question: 'Fonturile din Sneep Cut au diacriticele românești?',
        answer:
          'Fonturile pentru subtitrări din Sneep Cut conțin toate literele ă, â, î, ș și ț, deci ele apar pe ecran fără pătrățele și fără schimbări de font.'
      }
    ],
    relatedTitle: 'Continuă cu subtitrările'
  },
  en: {
    navLabel: 'Romanian diacritics checker',
    metaTitle: 'Romanian diacritics checker: fix ş and ţ to ș and ț',
    metaDescription:
      'Paste Romanian text and fix its diacritics: cedilla ş and ţ become comma-below ș and ț, and broken È™, Äƒ and ã become ș and ă. Free, no account.',
    title: 'Romanian diacritics checker',
    answer:
      'Paste your text below. The checker replaces cedilla ş and ţ with comma-below ș and ț, repairs letters broken by the wrong encoding (È™, È›, Äƒ, Ã¢, Ã®) and ã typed instead of ă, then shows you what it changed.',
    ui: {
      inputLabel: 'Your text',
      outputLabel: 'Corrected text',
      example: 'Try an example',
      exampleText: EXAMPLE_TEXT,
      clear: 'Clear',
      copy: 'Copy corrected text',
      copied: 'The corrected text was copied.',
      empty: 'Paste a text to see the corrections.',
      noFixes: 'Nothing to correct.',
      fixesTotal: 'Corrections: {count}',
      kinds: {
        encoding: 'letters broken by encoding',
        cedilla: 'cedilla instead of comma',
        tilde: 'ã instead of ă'
      },
      noDiacritics:
        'The text has no ă, â, î, ș or ț at all. It was probably typed without diacritics; those you need to add yourself.',
      privacy: 'Your text stays in your browser and is not sent anywhere.'
    },
    sections: [
      {
        title: 'What the checker fixes',
        points: [
          'Cedilla ş and ţ (a hook under the letter) become comma-below ș and ț, the correct Romanian form. The same for Ş and Ţ.',
          'Letters broken by the wrong encoding: È™ becomes ș, È› becomes ț, Äƒ becomes ă, Ã¢ becomes â, Ã® becomes î, capitals included.',
          'ã (a with tilde), sometimes typed instead of ă on old keyboards, becomes ă.',
          'Letters typed as s or t followed by a separate mark are joined into a single letter.'
        ]
      },
      {
        title: 'Why comma-below ș and ț matter',
        paragraphs: [
          'Unicode has two versions of these letters. The correct Romanian ones have a comma below: Ș, ș, Ț, ț. The cedilla versions, Ş, ş, Ţ, ţ, come from Turkish and from the first encodings used on computers.',
          'The difference shows most in captions and large titles: many fonts lack one of the forms or draw it differently, and the letter appears as a box or in another font in the middle of a word. Search suffers too: a word typed with ş is not the same string as the word typed with ș.'
        ]
      },
      {
        title: 'What it cannot do',
        paragraphs: [
          'The checker does not add missing diacritics. If the text was typed without them, for example "fara" instead of "fără", the right letter depends on the meaning, which needs a person or a spell checker. When a text has no diacritics at all, the checker tells you.'
        ]
      },
      {
        title: 'How to type the correct ș and ț',
        points: [
          'Windows: add the "Romanian (Standard)" keyboard, not "Romanian (Legacy)", which types the cedilla form.',
          'macOS: add the "Romanian - Standard" input source.',
          'Phone: choose the Romanian keyboard and hold s or t; run the text through the checker if you are not sure which form you got.'
        ]
      }
    ],
    faqs: [
      {
        question: 'What is the difference between ş and ș?',
        answer:
          'ș has a comma below the letter and is the correct Romanian form. ş has a cedilla, a small hook, and belongs to Turkish. They look alike, but to a computer they are different characters.'
      },
      {
        question: 'Does the checker send my text anywhere?',
        answer:
          'No. The correction runs in your browser, on your device. The text is not sent to Sneep Cut or anywhere else.'
      },
      {
        question: 'Why do I see È™ or Äƒ instead of ș and ă?',
        answer:
          'The text was saved as UTF-8 but read as Windows-1252, for example in an export from Excel or an older program. The checker recognises these combinations and turns them back into Romanian letters.'
      },
      {
        question: 'Can I use the checker for captions?',
        answer:
          'Yes. Paste the caption text or the content of an SRT file, copy the result and save it back. The timestamps stay unchanged.'
      },
      {
        question: 'Do Sneep Cut caption fonts have Romanian diacritics?',
        answer:
          'Sneep Cut caption fonts contain every one of ă, â, î, ș and ț, so they show on screen without boxes or font changes.'
      }
    ],
    relatedTitle: 'Continue with captions'
  },
  es: {
    navLabel: 'Corrector de diacríticos rumanos',
    metaTitle: 'Corrector de diacríticos rumanos: ş y ţ a ș y ț',
    metaDescription:
      'Pega un texto en rumano y corrige sus diacríticos: ş y ţ con cedilla pasan a ș y ț con coma, y È™, Äƒ y ã pasan a ș y ă. Gratis, sin cuenta.',
    title: 'Corrector de diacríticos rumanos',
    answer:
      'Pega tu texto abajo. El corrector cambia ş y ţ con cedilla por ș y ț con coma, repara las letras rotas por una codificación errónea (È™, È›, Äƒ, Ã¢, Ã®) y la ã escrita en lugar de ă, y te muestra qué ha cambiado.',
    ui: {
      inputLabel: 'Tu texto',
      outputLabel: 'Texto corregido',
      example: 'Probar un ejemplo',
      exampleText: EXAMPLE_TEXT,
      clear: 'Borrar',
      copy: 'Copiar el texto corregido',
      copied: 'Se ha copiado el texto corregido.',
      empty: 'Pega un texto para ver las correcciones.',
      noFixes: 'No hay nada que corregir.',
      fixesTotal: 'Correcciones: {count}',
      kinds: {
        encoding: 'letras rotas por la codificación',
        cedilla: 'cedilla en lugar de coma',
        tilde: 'ã en lugar de ă'
      },
      noDiacritics:
        'El texto no tiene ninguna ă, â, î, ș o ț. Seguramente se escribió sin diacríticos; esos tienes que añadirlos tú.',
      privacy: 'Tu texto se queda en tu navegador y no se envía a ningún sitio.'
    },
    sections: [
      {
        title: 'Qué corrige',
        points: [
          'ş y ţ con cedilla (un gancho bajo la letra) pasan a ș y ț con coma, la forma correcta en rumano. Lo mismo con Ş y Ţ.',
          'Letras rotas por una codificación errónea: È™ pasa a ș, È› a ț, Äƒ a ă, Ã¢ a â y Ã® a î, también en mayúsculas.',
          'ã (a con tilde), que a veces se escribe en lugar de ă en teclados antiguos, pasa a ă.',
          'Las letras escritas como s o t seguidas de un signo aparte se unen en una sola letra.'
        ]
      },
      {
        title: 'Por qué importan ș y ț con coma',
        paragraphs: [
          'Unicode tiene dos versiones de estas letras. Las correctas en rumano llevan una coma debajo: Ș, ș, Ț, ț. Las versiones con cedilla, Ş, ş, Ţ, ţ, vienen del turco y de las primeras codificaciones usadas en los ordenadores.',
          'La diferencia se nota sobre todo en subtítulos y títulos grandes: muchas fuentes no tienen una de las formas o la dibujan distinta, y la letra aparece como un recuadro o en otra fuente en mitad de la palabra. También afecta a las búsquedas: una palabra escrita con ş no es la misma cadena que la escrita con ș.'
        ]
      },
      {
        title: 'Qué no puede hacer',
        paragraphs: [
          'El corrector no añade los diacríticos que faltan. Si el texto se escribió sin ellos, por ejemplo «fara» en lugar de «fără», la letra correcta depende del sentido, y eso necesita a una persona o un corrector ortográfico. Cuando un texto no tiene ningún diacrítico, el corrector te avisa.'
        ]
      },
      {
        title: 'Cómo escribir ș y ț correctas',
        points: [
          'Windows: añade el teclado «Rumano (estándar)», no «Rumano (heredado)», que escribe la forma con cedilla.',
          'macOS: añade la fuente de entrada «Rumano - Estándar».',
          'Móvil: elige el teclado rumano y mantén pulsada la s o la t; pasa el texto por el corrector si no sabes qué forma has obtenido.'
        ]
      }
    ],
    faqs: [
      {
        question: '¿Qué diferencia hay entre ş y ș?',
        answer:
          'ș lleva una coma bajo la letra y es la forma correcta en rumano. ş lleva una cedilla, un pequeño gancho, y es propia del turco. Se parecen, pero para un ordenador son caracteres distintos.'
      },
      {
        question: '¿El corrector envía mi texto a algún sitio?',
        answer:
          'No. La corrección se hace en tu navegador, en tu dispositivo. El texto no se envía a Sneep Cut ni a ningún otro sitio.'
      },
      {
        question: '¿Por qué veo È™ o Äƒ en lugar de ș y ă?',
        answer:
          'El texto se guardó en UTF-8 pero se leyó como Windows-1252, por ejemplo al exportarlo desde Excel o un programa antiguo. El corrector reconoce estas combinaciones y las devuelve a letras rumanas.'
      },
      {
        question: '¿Puedo usarlo para subtítulos?',
        answer:
          'Sí. Pega el texto de los subtítulos o el contenido de un archivo SRT, copia el resultado y vuelve a guardarlo. Las marcas de tiempo no cambian.'
      },
      {
        question: '¿Las fuentes de Sneep Cut tienen diacríticos rumanos?',
        answer:
          'Las fuentes de subtítulos de Sneep Cut contienen ă, â, î, ș y ț, así que se ven en pantalla sin recuadros ni cambios de fuente.'
      }
    ],
    relatedTitle: 'Sigue con los subtítulos'
  }
}

export function getDiacriticsTool(locale: Locale): DiacriticsToolCopy {
  return DIACRITICS_TOOL[locale]
}

export const FREE_TOOL_IDS = ['romanian-diacritics'] as const
export type FreeToolId = (typeof FREE_TOOL_IDS)[number]

const FREE_TOOL_PATHS: Record<FreeToolId, string> = { 'romanian-diacritics': DIACRITICS_TOOL_PATH }

export function freeToolPath(id: FreeToolId): string {
  return FREE_TOOL_PATHS[id]
}

export function freeToolLabel(locale: Locale, id: FreeToolId): string {
  const labels: Record<FreeToolId, string> = { 'romanian-diacritics': DIACRITICS_TOOL[locale].navLabel }
  return labels[id]
}
