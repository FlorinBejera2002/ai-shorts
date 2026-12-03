import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const videoSizes: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.instagramSize, SOURCES.facebookReelsApi, SOURCES.tiktokMedia, SOURCES.youtubeThreeMinutes, SOURCES.youtubeCreate],
  tools: ['long-video-to-shorts', 'ai-video-clipper'],
  related: ['horizontal-to-vertical', 'video-length', 'post-same-video'],
  copy: {
    en: {
      navLabel: 'Video sizes for Reels, TikTok and Shorts',
      metaTitle: 'Reels, TikTok and Shorts video sizes in pixels (2026)',
      metaDescription:
        'Use 1080 × 1920 pixels, 9:16, for Reels, TikTok and YouTube Shorts. See the minimum sizes, accepted ratios and frame rates of each network.',
      title: 'Video sizes for Reels, TikTok and YouTube Shorts',
      answer:
        'Export at 1080 × 1920 pixels, a 9:16 ratio, at 30 frames per second. One file with these settings fits Instagram Reels, Facebook Reels, TikTok and YouTube Shorts.',
      table: {
        caption: 'Accepted sizes by network',
        columns: ['Network', 'Aspect ratio', 'Resolution', 'Frame rate'],
        rows: [
          ['Instagram Reels', 'From 1.91:1 to 9:16', 'At least 720 pixels', 'At least 30 fps'],
          ['Facebook Reels', '9:16', '1080 × 1920 recommended, 540 × 960 minimum', '24–60 fps'],
          ['TikTok', '9:16 fills the screen', '360 to 4096 pixels per side', '23–60 fps'],
          ['YouTube Shorts', 'Vertical or square', 'Up to 1080p', 'Not specified']
        ]
      },
      sections: [
        {
          title: 'What the numbers mean',
          paragraphs: [
            'The first number is the width, the second the height. A 1080 × 1920 video is the familiar Full HD frame turned on its side: 1920 × 1080 becomes 1080 × 1920.',
            'Aspect ratio is only the shape. 720 × 1280 and 1080 × 1920 are both 9:16, but the second has more than twice as many pixels, so text and faces look sharper.'
          ]
        },
        {
          title: 'Where to keep text and faces',
          paragraphs: ['The app covers part of your video with its own buttons, the account name and the description. The exact area differs between networks and changes with updates, so leave margins instead of aiming for a precise line.'],
          points: [
            'Keep captions above the bottom fifth of the frame.',
            'Keep small text away from the right edge, where the like, comment and share buttons sit.',
            'Put the face in the upper half, so captions have room below it.',
            'Check the post preview on a phone before publishing.'
          ]
        },
        {
          title: 'The cover is a separate image',
          paragraphs: ['Instagram recommends a 420 × 654 pixel cover and crops it in the profile grid. Place the title in the middle of the cover, not at the edges.']
        }
      ],
      faqs: [
        {
          question: 'Can I upload a horizontal video as a Reel?',
          answer: 'Yes, Instagram accepts ratios up to 1.91:1, but a horizontal video fills only a narrow strip of a phone screen. Cropping it to 9:16 uses the whole screen.'
        },
        {
          question: 'Is a square video a YouTube Short?',
          answer: 'Yes. YouTube treats square and vertical videos of up to three minutes as Shorts.'
        },
        {
          question: 'Should I export in 4K?',
          answer: 'For Shorts it brings nothing extra, because YouTube limits them to 1080p. A clean 1080 × 1920 file is a safe choice for all four networks.'
        }
      ]
    },
    ro: {
      navLabel: 'Dimensiuni video pentru Reels, TikTok și Shorts',
      metaTitle: 'Dimensiuni Reels, TikTok și Shorts în pixeli (2026)',
      metaDescription:
        'Folosește 1080 × 1920 pixeli, format 9:16, pentru Reels, TikTok și YouTube Shorts. Vezi dimensiunile minime și formatele acceptate de fiecare rețea.',
      title: 'Dimensiuni video pentru Reels, TikTok și YouTube Shorts',
      answer:
        'Exportă la 1080 × 1920 pixeli, format 9:16, cu 30 de cadre pe secundă. Un singur fișier cu aceste setări merge pe Instagram Reels, Facebook Reels, TikTok și YouTube Shorts.',
      table: {
        caption: 'Dimensiuni acceptate pe fiecare rețea',
        columns: ['Rețea', 'Format', 'Rezoluție', 'Cadre pe secundă'],
        rows: [
          ['Instagram Reels', 'De la 1.91:1 la 9:16', 'Minimum 720 de pixeli', 'Minimum 30'],
          ['Facebook Reels', '9:16', '1080 × 1920 recomandat, minimum 540 × 960', '24–60'],
          ['TikTok', '9:16 umple ecranul', 'Între 360 și 4096 de pixeli pe latură', '23–60'],
          ['YouTube Shorts', 'Vertical sau pătrat', 'Maximum 1080p', 'Nespecificat']
        ]
      },
      sections: [
        {
          title: 'Ce înseamnă cifrele',
          paragraphs: [
            'Primul număr e lățimea, al doilea e înălțimea. Un video de 1080 × 1920 e cadrul Full HD obișnuit, întors pe verticală: 1920 × 1080 devine 1080 × 1920.',
            'Formatul arată doar forma. Și 720 × 1280, și 1080 × 1920 sunt 9:16, dar al doilea are de peste două ori mai mulți pixeli, așa că textul și fețele se văd mai clar.'
          ]
        },
        {
          title: 'Unde pui textul și fețele',
          paragraphs: ['Aplicația acoperă o parte din video cu butoanele ei, numele contului și descrierea. Zona exactă diferă de la o rețea la alta și se schimbă la actualizări, așa că lasă margini în loc să cauți o linie fixă.'],
          points: [
            'Ține subtitrările deasupra ultimei cincimi din partea de jos.',
            'Ferește textul mic de marginea din dreapta, unde sunt butoanele de apreciere, comentarii și distribuire.',
            'Pune fața în jumătatea de sus, ca subtitrările să aibă loc sub ea.',
            'Verifică previzualizarea pe telefon înainte să publici.'
          ]
        },
        {
          title: 'Coperta e o imagine separată',
          paragraphs: ['Instagram recomandă o copertă de 420 × 654 de pixeli și o taie în grila profilului. Pune titlul în mijlocul coperții, nu la margini.']
        }
      ],
      faqs: [
        {
          question: 'Pot încărca un video orizontal ca Reel?',
          answer: 'Da, Instagram acceptă formate până la 1.91:1, dar un video orizontal ocupă doar o fâșie îngustă pe ecranul telefonului. Tăiat la 9:16, folosește tot ecranul.'
        },
        {
          question: 'Un video pătrat este YouTube Short?',
          answer: 'Da. YouTube tratează ca Shorts videoclipurile pătrate și verticale de cel mult trei minute.'
        },
        {
          question: 'Merită să export în 4K?',
          answer: 'Pentru Shorts nu aduce nimic în plus, fiindcă YouTube le limitează la 1080p. Un fișier curat de 1080 × 1920 e o alegere sigură pentru toate cele patru rețele.'
        }
      ]
    },
    es: {
      navLabel: 'Medidas de video para Reels, TikTok y Shorts',
      metaTitle: 'Medidas de Reels, TikTok y Shorts en píxeles (2026)',
      metaDescription:
        'Usa 1080 × 1920 píxeles, formato 9:16, para Reels, TikTok y YouTube Shorts. Consulta las medidas mínimas y los formatos que acepta cada red.',
      title: 'Medidas de video para Reels, TikTok y YouTube Shorts',
      answer:
        'Exporta a 1080 × 1920 píxeles, formato 9:16, a 30 fotogramas por segundo. Un solo archivo con estos ajustes sirve para Instagram Reels, Facebook Reels, TikTok y YouTube Shorts.',
      table: {
        caption: 'Medidas aceptadas por cada red',
        columns: ['Red', 'Formato', 'Resolución', 'Fotogramas por segundo'],
        rows: [
          ['Instagram Reels', 'De 1.91:1 a 9:16', 'Mínimo 720 píxeles', 'Mínimo 30'],
          ['Facebook Reels', '9:16', '1080 × 1920 recomendado, mínimo 540 × 960', '24–60'],
          ['TikTok', '9:16 llena la pantalla', 'Entre 360 y 4096 píxeles por lado', '23–60'],
          ['YouTube Shorts', 'Vertical o cuadrado', 'Máximo 1080p', 'Sin especificar']
        ]
      },
      sections: [
        {
          title: 'Qué significan los números',
          paragraphs: [
            'El primer número es el ancho y el segundo, el alto. Un video de 1080 × 1920 es el cuadro Full HD de siempre puesto en vertical: 1920 × 1080 pasa a ser 1080 × 1920.',
            'El formato solo indica la forma. Tanto 720 × 1280 como 1080 × 1920 son 9:16, pero el segundo tiene más del doble de píxeles, así que el texto y las caras se ven más nítidos.'
          ]
        },
        {
          title: 'Dónde colocar el texto y las caras',
          paragraphs: ['La aplicación tapa parte del video con sus botones, el nombre de la cuenta y la descripción. La zona exacta cambia según la red y las actualizaciones, así que deja márgenes en lugar de buscar una línea fija.'],
          points: [
            'Mantén los subtítulos por encima del último quinto inferior.',
            'Aleja el texto pequeño del borde derecho, donde están los botones de me gusta, comentar y compartir.',
            'Coloca la cara en la mitad superior para que los subtítulos quepan debajo.',
            'Revisa la vista previa en un teléfono antes de publicar.'
          ]
        },
        {
          title: 'La portada es una imagen aparte',
          paragraphs: ['Instagram recomienda una portada de 420 × 654 píxeles y la recorta en la cuadrícula del perfil. Pon el título en el centro de la portada, no en los bordes.']
        }
      ],
      faqs: [
        {
          question: '¿Puedo subir un video horizontal como Reel?',
          answer: 'Sí, Instagram acepta formatos de hasta 1.91:1, pero un video horizontal ocupa solo una franja estrecha de la pantalla. Recortado a 9:16 aprovecha toda la pantalla.'
        },
        {
          question: '¿Un video cuadrado es un Short de YouTube?',
          answer: 'Sí. YouTube trata como Shorts los videos cuadrados y verticales de hasta tres minutos.'
        },
        {
          question: '¿Conviene exportar en 4K?',
          answer: 'En los Shorts no aporta nada, porque YouTube los limita a 1080p. Un archivo limpio de 1080 × 1920 es una opción segura para las cuatro redes.'
        }
      ]
    }
  }
}
