import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const srtSubtitles: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.youtubeCaptionFormats, SOURCES.youtubeCaptions],
  tools: ['auto-captions'],
  freeTools: ['romanian-diacritics'],
  related: ['add-captions', 'transcribe-romanian-video', 'romanian-captions'],
  copy: {
    en: {
      navLabel: 'SRT subtitle files',
      metaTitle: 'What is an SRT subtitle file and how to make one',
      metaDescription:
        'An SRT file is plain text with numbered, timed caption lines. See the exact format, how to write one, why it must be UTF-8 and how to upload it to YouTube.',
      title: 'What is an SRT file and how to make one',
      answer:
        'An SRT (SubRip) file is a plain text file of numbered caption blocks: a number, a start and end time like 00:00:01,000 --> 00:00:04,000, the caption text and an empty line. Write it in any text editor, save it as UTF-8 with the .srt extension and upload it to YouTube or your video editor.',
      table: {
        caption: 'The four parts of every SRT block',
        columns: ['Line', 'Example', 'Rule'],
        rows: [
          ['Number', '1', 'Counts up from 1'],
          ['Time', '00:00:01,000 --> 00:00:04,000', 'Hours:minutes:seconds,milliseconds, with a comma before the milliseconds'],
          ['Text', 'Welcome to the show.', 'One or two short lines'],
          ['Empty line', '', 'Separates one block from the next']
        ]
      },
      sections: [
        {
          title: 'The format, line by line',
          paragraphs: [
            'Every caption is a block. The first line is its number, the second is the time it appears and disappears, separated by an arrow made of two hyphens and a greater-than sign. Then comes the text, and an empty line closes the block.',
            'SRT has no fonts or colours. YouTube supports only basic SRT files, without style markup, and asks for them in plain UTF-8.'
          ]
        },
        {
          title: 'How to make an SRT file',
          steps: [
            'Open a plain text editor, such as Notepad on Windows or TextEdit in plain text mode on a Mac.',
            'Write the blocks: number, time, text, empty line.',
            'Keep each caption short, about one sentence or less, and on screen long enough to read.',
            'Save the file with the .srt extension and UTF-8 encoding.',
            'Upload it in YouTube Studio under Subtitles, or import it into your editor.'
          ]
        },
        {
          title: 'Why UTF-8 matters for Romanian',
          paragraphs: [
            'If the file is saved in another encoding, ă, â, î, ș and ț can turn into strings like È™ or Äƒ. If they already look like that, paste the text into the free diacritics checker on this site, copy the result and save it again as UTF-8.',
            'Check also that ș and ț use the comma below and not the cedilla, since many fonts do not draw both versions.'
          ]
        },
        {
          title: 'SRT file or burned-in captions',
          points: [
            'SRT file: viewers can turn captions on or off, and you can upload translations.',
            'Burned-in captions: always visible, same look on every network, and they keep your style. Better for short clips watched without sound.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Which program opens an SRT file?',
          answer: 'Any text editor opens it, because it is plain text. Video players and editors use it to show the captions over the video.'
        },
        {
          question: 'Why do my Romanian letters look broken in the SRT?',
          answer: 'The file was saved or read in the wrong encoding. Save it as UTF-8; to repair text that already shows È™ or Äƒ, use the free diacritics checker.'
        },
        {
          question: 'Do I need an SRT file for Reels or TikTok?',
          answer: 'Usually not. For short clips, captions burned into the video are simpler and always visible. Sneep Cut adds word-synced captions directly to the clip.'
        }
      ]
    },
    ro: {
      navLabel: 'Fișierele de subtitrare SRT',
      metaTitle: 'Ce este un fișier SRT de subtitrare și cum îl faci',
      metaDescription:
        'Un fișier SRT e text simplu cu subtitrări numerotate și sincronizate. Formatul exact, cum îl scrii, de ce îl salvezi în UTF-8 și cum îl urci pe YouTube.',
      title: 'Ce este un fișier SRT și cum îl faci',
      answer:
        'Un fișier SRT (SubRip) e un fișier text cu blocuri de subtitrare numerotate: un număr, timpul de început și de sfârșit, de forma 00:00:01,000 --> 00:00:04,000, textul subtitrării și un rând gol. Îl scrii în orice editor de text, îl salvezi în UTF-8 cu extensia .srt și îl încarci pe YouTube sau în editorul video.',
      table: {
        caption: 'Cele patru părți ale fiecărui bloc SRT',
        columns: ['Rândul', 'Exemplu', 'Regula'],
        rows: [
          ['Numărul', '1', 'Crește de la 1'],
          ['Timpul', '00:00:01,000 --> 00:00:04,000', 'Ore:minute:secunde,milisecunde, cu virgulă înaintea milisecundelor'],
          ['Textul', 'Bine ați venit la emisiune.', 'Unul sau două rânduri scurte'],
          ['Rândul gol', '', 'Desparte un bloc de următorul']
        ]
      },
      sections: [
        {
          title: 'Formatul, rând cu rând',
          paragraphs: [
            'Fiecare subtitrare e un bloc. Primul rând e numărul ei, al doilea e momentul în care apare și dispare, despărțite de o săgeată făcută din două cratime și semnul mai mare. Urmează textul, iar un rând gol închide blocul.',
            'SRT nu are fonturi sau culori. YouTube acceptă doar fișiere SRT simple, fără marcaje de stil, și le cere în UTF-8 simplu.'
          ]
        },
        {
          title: 'Cum faci un fișier SRT',
          steps: [
            'Deschide un editor de text simplu, de exemplu Notepad pe Windows sau TextEdit în modul text simplu pe Mac.',
            'Scrie blocurile: număr, timp, text, rând gol.',
            'Ține fiecare subtitrare scurtă, cel mult o propoziție, și destul timp pe ecran ca să poată fi citită.',
            'Salvează fișierul cu extensia .srt și codarea UTF-8.',
            'Încarcă-l în YouTube Studio, la Subtitrări, sau importă-l în editorul tău.'
          ]
        },
        {
          title: 'De ce contează UTF-8 pentru română',
          paragraphs: [
            'Dacă fișierul e salvat în altă codare, ă, â, î, ș și ț se pot transforma în șiruri ca È™ sau Äƒ. Dacă arată deja așa, lipește textul în verificatorul gratuit de diacritice de pe acest site, copiază rezultatul și salvează-l din nou în UTF-8.',
            'Verifică și ca ș și ț să aibă virgulă dedesubt, nu sedilă, pentru că multe fonturi nu desenează ambele variante.'
          ]
        },
        {
          title: 'Fișier SRT sau subtitrări arse în video',
          points: [
            'Fișier SRT: spectatorii pornesc sau opresc subtitrările, iar tu poți încărca traduceri.',
            'Subtitrări arse în video: apar mereu, arată la fel pe toate rețelele și îți păstrează stilul. Mai bune pentru clipurile scurte văzute fără sunet.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Cu ce program deschid un fișier SRT?',
          answer: 'Cu orice editor de text, pentru că e text simplu. Playerele și editoarele video îl folosesc ca să afișeze subtitrările peste imagine.'
        },
        {
          question: 'De ce literele românești arată stricat în SRT?',
          answer: 'Fișierul a fost salvat sau citit în codarea greșită. Salvează-l în UTF-8; ca să repari textul care arată deja È™ sau Äƒ, folosește verificatorul gratuit de diacritice.'
        },
        {
          question: 'Am nevoie de fișier SRT pentru Reels sau TikTok?',
          answer: 'De obicei nu. Pentru clipuri scurte, subtitrările arse în video sunt mai simple și apar mereu. Sneep Cut pune subtitrări sincronizate pe cuvinte direct în clip.'
        }
      ]
    },
    es: {
      navLabel: 'Archivos de subtítulos SRT',
      metaTitle: 'Qué es un archivo de subtítulos SRT y cómo crearlo',
      metaDescription:
        'Un archivo SRT es texto simple con subtítulos numerados y sincronizados. El formato exacto, cómo escribirlo, por qué va en UTF-8 y cómo subirlo a YouTube.',
      title: 'Qué es un archivo SRT y cómo crearlo',
      answer:
        'Un archivo SRT (SubRip) es un archivo de texto con bloques de subtítulos numerados: un número, el tiempo de inicio y fin, como 00:00:01,000 --> 00:00:04,000, el texto del subtítulo y una línea vacía. Se escribe en cualquier editor de texto, se guarda en UTF-8 con la extensión .srt y se sube a YouTube o al editor de video.',
      table: {
        caption: 'Las cuatro partes de cada bloque SRT',
        columns: ['Línea', 'Ejemplo', 'Regla'],
        rows: [
          ['Número', '1', 'Empieza en 1 y va subiendo'],
          ['Tiempo', '00:00:01,000 --> 00:00:04,000', 'Horas:minutos:segundos,milisegundos, con coma antes de los milisegundos'],
          ['Texto', 'Bienvenidos al programa.', 'Una o dos líneas cortas'],
          ['Línea vacía', '', 'Separa un bloque del siguiente']
        ]
      },
      sections: [
        {
          title: 'El formato, línea a línea',
          paragraphs: [
            'Cada subtítulo es un bloque. La primera línea es su número; la segunda, el momento en que aparece y desaparece, separados por una flecha hecha con dos guiones y el signo mayor que. Después va el texto, y una línea vacía cierra el bloque.',
            'SRT no tiene fuentes ni colores. YouTube solo admite archivos SRT básicos, sin marcas de estilo, y los pide en UTF-8 simple.'
          ]
        },
        {
          title: 'Cómo crear un archivo SRT',
          steps: [
            'Abre un editor de texto simple, como el Bloc de notas en Windows o TextEdit en modo texto en Mac.',
            'Escribe los bloques: número, tiempo, texto, línea vacía.',
            'Mantén cada subtítulo corto, una frase como mucho, y en pantalla el tiempo suficiente para leerlo.',
            'Guarda el archivo con la extensión .srt y la codificación UTF-8.',
            'Súbelo en YouTube Studio, en Subtítulos, o impórtalo en tu editor.'
          ]
        },
        {
          title: 'Por qué importa UTF-8',
          paragraphs: [
            'Si el archivo se guarda en otra codificación, las letras con tilde o diacríticos pueden convertirse en secuencias raras como Ã© o È™. Guarda siempre el archivo en UTF-8. Para textos en rumano que ya se ven así, el corrector gratuito de diacríticos de este sitio los repara.',
            'En rumano, revisa también que ș y ț lleven coma debajo y no cedilla, porque muchas fuentes no dibujan las dos versiones.'
          ]
        },
        {
          title: 'Archivo SRT o subtítulos incrustados',
          points: [
            'Archivo SRT: el espectador activa o desactiva los subtítulos, y puedes subir traducciones.',
            'Subtítulos incrustados: siempre visibles, se ven igual en todas las redes y mantienen tu estilo. Mejores para clips cortos que se ven sin sonido.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Con qué programa se abre un archivo SRT?',
          answer: 'Con cualquier editor de texto, porque es texto simple. Los reproductores y editores de video lo usan para mostrar los subtítulos sobre la imagen.'
        },
        {
          question: '¿Por qué las letras se ven rotas en mi SRT?',
          answer: 'El archivo se guardó o se leyó con la codificación equivocada. Guárdalo en UTF-8 y vuelve a abrirlo.'
        },
        {
          question: '¿Necesito un archivo SRT para Reels o TikTok?',
          answer: 'Normalmente no. Para clips cortos, los subtítulos incrustados en el video son más sencillos y siempre visibles. Sneep Cut añade subtítulos sincronizados por palabra directamente al clip.'
        }
      ]
    }
  }
}
