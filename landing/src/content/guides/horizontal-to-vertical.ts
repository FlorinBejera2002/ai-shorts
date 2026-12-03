import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const horizontalToVertical: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.instagramSize, SOURCES.youtubeThreeMinutes],
  tools: ['ai-video-clipper', 'long-video-to-shorts'],
  related: ['video-sizes', 'add-captions', 'clips-from-live-streams'],
  copy: {
    en: {
      navLabel: 'Turn a horizontal video into a vertical one',
      metaTitle: 'How to convert a horizontal video to vertical (9:16)',
      metaDescription:
        'Four ways to turn a 16:9 video into 9:16 for Reels, TikTok and Shorts, what each one loses, and the steps that keep the speaker in the frame.',
      title: 'How to convert a horizontal video to vertical',
      answer:
        'Set the project to 9:16, enlarge the video until it fills the height, then move the frame so it follows the person speaking. A 16:9 frame keeps about a third of its width, so what you choose to show matters more than the tool.',
      table: {
        caption: 'Four ways to do it',
        columns: ['Method', 'Works for', 'What you lose'],
        rows: [
          ['Crop around the subject', 'One person speaking', 'About two thirds of the width'],
          ['Follow the subject', 'A speaker who moves, several people', 'The edges, different ones in each moment'],
          ['Split in two, one above the other', 'Interviews, gameplay with a camera', 'Size: each image takes half of the screen'],
          ['Keep the whole image, with a background', 'Slides, wide shots, sport', 'Size: the video is a strip in the middle']
        ]
      },
      sections: [
        {
          title: 'Why two thirds of the image disappear',
          paragraphs: [
            'A Full HD video is 1920 pixels wide and 1080 high. A 9:16 frame with the same height is only about 608 pixels wide, which is 32% of the original width.',
            'Enlarged to 1080 × 1920, those 608 pixels stretch to almost double. If you can film in 4K, the same crop starts with about 1215 pixels and stays sharp.'
          ]
        },
        {
          title: 'The steps, in any editor',
          steps: [
            'Create a project or sequence of 1080 × 1920 pixels.',
            'Place the horizontal video in it and enlarge it until there are no black bars above and below.',
            'Move the video sideways until the face is in the centre, in the upper half of the frame.',
            'At every change of shot or speaker, cut and move the frame again.',
            'Add the captions at the end, because the old ones are cut by the crop.',
            'Watch the result on a phone, with the sound off.'
          ]
        },
        {
          title: 'Mistakes that give away a converted video',
          points: [
            'The frame stays still while the person walks out of it.',
            'Logos, names or slides are cut in half at the edges.',
            'The frame slides slowly between two people instead of cutting.',
            'Captions burned into the original are still there, with missing letters.'
          ]
        },
        {
          title: 'When you film next time',
          paragraphs: ['Leave the important things in the middle third of the image and avoid text at the edges. The same recording then works horizontally on YouTube and vertically on the phone.']
        },
        {
          title: 'How Sneep Cut does it',
          paragraphs: ['Sneep Cut picks the strong moments from the long video, crops them to 9:16 with the speaker in the frame and adds the captions after the crop. You check each clip and adjust it before you export or publish.']
        }
      ],
      faqs: [
        {
          question: 'Can I convert without cropping?',
          answer: 'Yes, by keeping the whole image with a plain or blurred background above and below. Nothing is lost, but the video looks small on the phone.'
        },
        {
          question: 'Does quality drop?',
          answer: 'Yes, because the crop uses fewer pixels from the original. The better the resolution you start with, the less it shows.'
        },
        {
          question: 'Can I simply rotate the video?',
          answer: 'No. Rotating makes people lie on their side. The frame has to be cropped or fitted into a new 9:16 one.'
        }
      ]
    },
    ro: {
      navLabel: 'Din video orizontal în vertical',
      metaTitle: 'Cum transformi un video orizontal în vertical (9:16)',
      metaDescription:
        'Patru metode de a trece un video din 16:9 în 9:16 pentru Reels, TikTok și Shorts, ce pierzi cu fiecare și pașii care țin vorbitorul în cadru.',
      title: 'Cum transformi un video orizontal în vertical',
      answer:
        'Setează proiectul la 9:16, mărește videoclipul până umple înălțimea, apoi mută cadrul ca să urmărească persoana care vorbește. Dintr-un cadru 16:9 rămâne cam o treime din lățime, așa că alegerea a ceea ce arăți contează mai mult decât unealta.',
      table: {
        caption: 'Patru metode',
        columns: ['Metodă', 'Se potrivește pentru', 'Ce pierzi'],
        rows: [
          ['Tai în jurul subiectului', 'O singură persoană care vorbește', 'Cam două treimi din lățime'],
          ['Cadrul urmărește subiectul', 'Vorbitor care se mișcă, mai multe persoane', 'Marginile, altele în fiecare moment'],
          ['Două imagini, una sub alta', 'Interviuri, jocuri cu cameră', 'Din mărime: fiecare ocupă jumătate de ecran'],
          ['Toată imaginea, cu fundal', 'Slide-uri, cadre largi, sport', 'Din mărime: videoclipul e o fâșie în mijloc']
        ]
      },
      sections: [
        {
          title: 'De ce dispar două treimi din imagine',
          paragraphs: [
            'Un video Full HD are 1920 de pixeli lățime și 1080 înălțime. Un cadru 9:16 cu aceeași înălțime are doar vreo 608 pixeli lățime, adică 32% din original.',
            'Mărit la 1080 × 1920, cei 608 pixeli se întind aproape dublu. Dacă poți filma în 4K, aceeași tăietură pornește de la vreo 1215 pixeli și rămâne clară.'
          ]
        },
        {
          title: 'Pașii, în orice program de editare',
          steps: [
            'Creează un proiect sau o secvență de 1080 × 1920 de pixeli.',
            'Pune videoclipul orizontal în el și mărește-l până dispar benzile negre de sus și de jos.',
            'Mută-l în lateral până când fața e în centru, în jumătatea de sus a cadrului.',
            'La fiecare schimbare de cadru sau de vorbitor, taie și mută din nou încadrarea.',
            'Adaugă subtitrările la final, fiindcă cele vechi sunt tăiate la margini.',
            'Uită-te la rezultat pe telefon, fără sonor.'
          ]
        },
        {
          title: 'Greșeli care trădează un video convertit',
          points: [
            'Cadrul stă pe loc, iar persoana iese din el.',
            'Logouri, nume sau slide-uri tăiate la jumătate.',
            'Cadrul alunecă încet între două persoane, în loc să treacă direct.',
            'Subtitrările vechi au rămas în imagine, cu litere lipsă.'
          ]
        },
        {
          title: 'Când filmezi data viitoare',
          paragraphs: ['Lasă lucrurile importante în treimea din mijloc a imaginii și evită textul la margini. Aceeași înregistrare merge atunci și orizontal pe YouTube, și vertical pe telefon.']
        },
        {
          title: 'Cum face Sneep Cut',
          paragraphs: ['Sneep Cut alege momentele bune din videoclipul lung, le încadrează 9:16 cu vorbitorul în cadru și pune subtitrările după încadrare. Tu verifici fiecare clip și îl ajustezi înainte să-l exporți sau să-l publici.']
        }
      ],
      faqs: [
        {
          question: 'Pot converti fără să tai din imagine?',
          answer: 'Da, păstrând toată imaginea, cu un fundal simplu sau neclar sus și jos. Nu pierzi nimic, dar videoclipul pare mic pe telefon.'
        },
        {
          question: 'Scade calitatea?',
          answer: 'Da, pentru că tăietura folosește mai puțini pixeli din original. Cu cât pornești de la o rezoluție mai bună, cu atât se vede mai puțin.'
        },
        {
          question: 'Pot pur și simplu să rotesc videoclipul?',
          answer: 'Nu. Rotit, oamenii apar culcați pe o parte. Cadrul trebuie tăiat sau așezat într-unul nou, 9:16.'
        }
      ]
    },
    es: {
      navLabel: 'De video horizontal a vertical',
      metaTitle: 'Cómo convertir un video horizontal a vertical (9:16)',
      metaDescription:
        'Cuatro formas de pasar un video de 16:9 a 9:16 para Reels, TikTok y Shorts, qué se pierde con cada una y los pasos para no perder a quien habla.',
      title: 'Cómo convertir un video horizontal a vertical',
      answer:
        'Configura el proyecto en 9:16, amplía el video hasta llenar el alto y mueve el encuadre para seguir a la persona que habla. De un cuadro 16:9 queda cerca de un tercio del ancho, así que importa más qué decides mostrar que la herramienta.',
      table: {
        caption: 'Cuatro formas de hacerlo',
        columns: ['Método', 'Sirve para', 'Qué se pierde'],
        rows: [
          ['Recortar alrededor del sujeto', 'Una sola persona hablando', 'Unos dos tercios del ancho'],
          ['Seguir al sujeto', 'Alguien que se mueve, varias personas', 'Los bordes, distintos en cada momento'],
          ['Dos imágenes, una sobre otra', 'Entrevistas, partidas con cámara', 'Tamaño: cada una ocupa media pantalla'],
          ['La imagen completa, con fondo', 'Diapositivas, planos abiertos, deporte', 'Tamaño: el video es una franja en el centro']
        ]
      },
      sections: [
        {
          title: 'Por qué desaparecen dos tercios de la imagen',
          paragraphs: [
            'Un video Full HD mide 1920 píxeles de ancho y 1080 de alto. Un cuadro 9:16 con la misma altura mide solo unos 608 píxeles de ancho, el 32 % del original.',
            'Ampliados a 1080 × 1920, esos 608 píxeles se estiran casi al doble. Si puedes grabar en 4K, el mismo recorte parte de unos 1215 píxeles y se mantiene nítido.'
          ]
        },
        {
          title: 'Los pasos, en cualquier editor',
          steps: [
            'Crea un proyecto o una secuencia de 1080 × 1920 píxeles.',
            'Coloca el video horizontal y amplíalo hasta que no queden barras negras arriba ni abajo.',
            'Muévelo hacia los lados hasta que la cara quede centrada, en la mitad superior.',
            'En cada cambio de plano o de persona, corta y vuelve a ajustar el encuadre.',
            'Añade los subtítulos al final, porque los antiguos quedan cortados.',
            'Mira el resultado en un teléfono, sin sonido.'
          ]
        },
        {
          title: 'Errores que delatan un video convertido',
          points: [
            'El encuadre no se mueve y la persona se sale de él.',
            'Logotipos, nombres o diapositivas cortados por la mitad.',
            'El encuadre se desliza despacio entre dos personas en lugar de cortar.',
            'Los subtítulos antiguos siguen en la imagen, con letras que faltan.'
          ]
        },
        {
          title: 'La próxima vez que grabes',
          paragraphs: ['Deja lo importante en el tercio central de la imagen y evita el texto en los bordes. Así la misma grabación sirve en horizontal para YouTube y en vertical para el teléfono.']
        },
        {
          title: 'Cómo lo hace Sneep Cut',
          paragraphs: ['Sneep Cut elige los mejores momentos del video largo, los recorta a 9:16 con la persona que habla dentro del encuadre y añade los subtítulos después del recorte. Tú revisas cada clip y lo ajustas antes de exportarlo o publicarlo.']
        }
      ],
      faqs: [
        {
          question: '¿Puedo convertirlo sin recortar?',
          answer: 'Sí, manteniendo la imagen completa con un fondo liso o desenfocado arriba y abajo. No se pierde nada, pero el video se ve pequeño en el teléfono.'
        },
        {
          question: '¿Se pierde calidad?',
          answer: 'Sí, porque el recorte usa menos píxeles del original. Cuanto mejor sea la resolución de partida, menos se nota.'
        },
        {
          question: '¿Basta con girar el video?',
          answer: 'No. Al girarlo, las personas aparecen tumbadas. Hay que recortar el cuadro o colocarlo dentro de uno nuevo de 9:16.'
        }
      ]
    }
  }
}
