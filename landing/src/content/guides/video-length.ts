import { CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const videoLength: Guide = {
  published: CHECKED_ON,
  updated: CHECKED_ON,
  sources: [SOURCES.instagramRecord, SOURCES.facebookReels, SOURCES.facebookReelsApi, SOURCES.tiktokLength, SOURCES.youtubeThreeMinutes],
  tools: ['long-video-to-shorts', 'youtube-to-shorts'],
  related: ['instagram-reels-length', 'tiktok-video-length', 'youtube-shorts-length', 'video-sizes'],
  copy: {
    en: {
      navLabel: 'How long Reels, TikToks and Shorts can be',
      metaTitle: 'How long can a Reel, TikTok or YouTube Short be? (2026)',
      metaDescription:
        'Instagram Reels: up to 20 minutes. TikTok: 10 minutes recorded, 60 uploaded. YouTube Shorts: 3 minutes. See the limits that affect your reach.',
      title: 'How long can a Reel, TikTok or YouTube Short be?',
      answer:
        'An Instagram Reel can last up to 20 minutes, a TikTok up to 10 minutes recorded in the app or 60 minutes uploaded, and a YouTube Short up to 3 minutes. To stay eligible everywhere, keep the clip under 3 minutes.',
      table: {
        caption: 'Maximum length by network',
        columns: ['Network', 'Maximum', 'Worth knowing'],
        rows: [
          ['Instagram Reels', '20 minutes', 'Over 3 minutes, not recommended to new audiences'],
          ['Facebook Reels', 'No fixed limit in the app', 'Some publishing tools accept only 3 to 90 seconds'],
          ['TikTok', '10 minutes recorded, 60 minutes uploaded', 'A chosen sound can shorten the video'],
          ['YouTube Shorts', '3 minutes', 'Over 1 minute, a copyright claim blocks the Short']
        ]
      },
      sections: [
        {
          title: 'The limit that matters on Instagram is 3 minutes',
          paragraphs: [
            'You can record a 20-minute reel, but Instagram says that reels over 3 minutes are not recommended to new audiences. Your followers can still see it; people who do not know you mostly will not.',
            'If a moment needs four minutes, look for two clips inside it. Each one gets its own chance to be recommended.'
          ]
        },
        {
          title: 'Why Facebook shows two different limits',
          paragraphs: [
            'In 2025 Meta announced that all Facebook videos become reels, with no restriction on length. The technical route that other tools use to publish reels to a Page still lists 3 to 90 seconds.',
            'So a long clip may work from the Facebook app and be refused by a scheduling tool. Clips under 90 seconds avoid the problem.'
          ]
        },
        {
          title: 'Music on Shorts longer than a minute',
          paragraphs: ['YouTube blocks worldwide any Short over one minute that has an active copyright claim. For clips between one and three minutes, use your own sound or music you have the rights to.']
        },
        {
          title: 'How to choose the length of a clip',
          points: [
            'Start where the idea starts, not where the greeting starts.',
            'Stop right after the conclusion. A long goodbye is the first thing to cut.',
            'Remove pauses and repeated sentences before you shorten the idea itself.',
            'Compare the clips you already posted and see where viewers leave, then cut there next time.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Is there a minimum length?',
          answer: 'Publishing tools that use the official Meta route need at least 3 seconds. In practice, a clip needs enough time to carry one complete idea.'
        },
        {
          question: 'When does a YouTube video become a Short?',
          answer: 'When it is vertical or square and lasts up to three minutes. A 16:9 video stays a regular video, whatever its length.'
        },
        {
          question: 'Which length fits all four networks?',
          answer: 'Under 90 seconds fits everywhere, including publishing tools. Between 90 seconds and 3 minutes, check Facebook first.'
        }
      ]
    },
    ro: {
      navLabel: 'Cât poate dura un Reel, un TikTok sau un Short',
      metaTitle: 'Cât poate dura un Reel, un TikTok sau un Short? (2026)',
      metaDescription:
        'Reels pe Instagram: până la 20 de minute. TikTok: 10 minute filmat, 60 încărcat. YouTube Shorts: 3 minute. Vezi limitele care îți afectează vizualizările.',
      title: 'Cât poate dura un Reel, un TikTok sau un YouTube Short?',
      answer:
        'Un Reel pe Instagram poate dura până la 20 de minute, un TikTok până la 10 minute filmat în aplicație sau 60 de minute încărcat, iar un YouTube Short până la 3 minute. Ca să meargă peste tot, ține clipul sub 3 minute.',
      table: {
        caption: 'Durata maximă pe fiecare rețea',
        columns: ['Rețea', 'Maximum', 'Bine de știut'],
        rows: [
          ['Instagram Reels', '20 de minute', 'Peste 3 minute nu e recomandat publicului nou'],
          ['Facebook Reels', 'Fără limită fixă în aplicație', 'Unele unelte de publicare acceptă doar 3–90 de secunde'],
          ['TikTok', '10 minute filmat, 60 de minute încărcat', 'Sunetul ales poate scurta videoclipul'],
          ['YouTube Shorts', '3 minute', 'Peste 1 minut, o revendicare de drepturi blochează clipul']
        ]
      },
      sections: [
        {
          title: 'Pe Instagram contează limita de 3 minute',
          paragraphs: [
            'Poți filma un Reel de 20 de minute, dar Instagram spune că cele peste 3 minute nu sunt recomandate publicului nou. Urmăritorii tăi îl pot vedea, însă cei care nu te cunosc, în mare parte, nu.',
            'Dacă un moment are nevoie de patru minute, caută două clipuri în el. Fiecare primește propria șansă să fie recomandat.'
          ]
        },
        {
          title: 'De ce apar două limite la Facebook',
          paragraphs: [
            'În 2025, Meta a anunțat că toate videoclipurile de pe Facebook devin Reels, fără restricție de durată. Calea tehnică prin care alte unelte publică Reels pe o pagină are în continuare limita de 3–90 de secunde.',
            'De aceea un clip lung poate merge din aplicația Facebook și poate fi refuzat de o unealtă de programare. Cu clipuri sub 90 de secunde eviți problema.'
          ]
        },
        {
          title: 'Muzica în Shorts mai lungi de un minut',
          paragraphs: ['YouTube blochează în toată lumea orice Short de peste un minut care are o revendicare activă de drepturi de autor. Pentru clipuri între unu și trei minute, folosește sunetul tău sau muzică pentru care ai drepturi.']
        },
        {
          title: 'Cum alegi durata unui clip',
          points: [
            'Începe unde începe ideea, nu unde începe salutul.',
            'Oprește-te imediat după concluzie. Un rămas-bun lung e primul lucru de tăiat.',
            'Scoate pauzele și propozițiile repetate înainte să scurtezi ideea.',
            'Uită-te la clipurile postate deja, vezi unde pleacă oamenii și taie mai devreme data viitoare.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Există o durată minimă?',
          answer: 'Uneltele care publică prin calea oficială Meta cer cel puțin 3 secunde. În practică, clipul are nevoie de destul timp pentru o idee completă.'
        },
        {
          question: 'Când devine un video de pe YouTube un Short?',
          answer: 'Când e vertical sau pătrat și durează cel mult trei minute. Un video 16:9 rămâne video obișnuit, indiferent cât durează.'
        },
        {
          question: 'Ce durată merge pe toate cele patru rețele?',
          answer: 'Sub 90 de secunde merge peste tot, inclusiv prin unelte de publicare. Între 90 de secunde și 3 minute, verifică întâi Facebook.'
        }
      ]
    },
    es: {
      navLabel: 'Cuánto puede durar un Reel, un TikTok o un Short',
      metaTitle: '¿Cuánto puede durar un Reel, un TikTok o un Short? (2026)',
      metaDescription:
        'Reels de Instagram: hasta 20 minutos. TikTok: 10 minutos grabado, 60 subido. YouTube Shorts: 3 minutos. Conoce los límites que afectan a tu alcance.',
      title: '¿Cuánto puede durar un Reel, un TikTok o un Short de YouTube?',
      answer:
        'Un Reel de Instagram puede durar hasta 20 minutos, un TikTok hasta 10 minutos grabado en la aplicación o 60 minutos subido, y un Short de YouTube hasta 3 minutos. Para que sirva en todas partes, no pases de 3 minutos.',
      table: {
        caption: 'Duración máxima en cada red',
        columns: ['Red', 'Máximo', 'Conviene saber'],
        rows: [
          ['Instagram Reels', '20 minutos', 'Con más de 3 minutos no se recomienda a público nuevo'],
          ['Facebook Reels', 'Sin límite fijo en la aplicación', 'Algunas herramientas solo aceptan de 3 a 90 segundos'],
          ['TikTok', '10 minutos grabado, 60 minutos subido', 'El sonido elegido puede acortar el video'],
          ['YouTube Shorts', '3 minutos', 'Con más de 1 minuto, una reclamación de derechos lo bloquea']
        ]
      },
      sections: [
        {
          title: 'En Instagram importa el límite de 3 minutos',
          paragraphs: [
            'Puedes grabar un Reel de 20 minutos, pero Instagram indica que los de más de 3 minutos no se recomiendan a público nuevo. Tus seguidores podrán verlo; quienes no te conocen, en general, no.',
            'Si un momento necesita cuatro minutos, busca dos clips dentro de él. Cada uno tendrá su propia oportunidad de ser recomendado.'
          ]
        },
        {
          title: 'Por qué Facebook tiene dos límites',
          paragraphs: [
            'En 2025, Meta anunció que todos los videos de Facebook pasan a ser Reels, sin restricción de duración. La vía técnica que usan otras herramientas para publicar Reels en una página sigue indicando de 3 a 90 segundos.',
            'Por eso un clip largo puede funcionar desde la aplicación de Facebook y ser rechazado por una herramienta de programación. Con clips de menos de 90 segundos evitas el problema.'
          ]
        },
        {
          title: 'La música en Shorts de más de un minuto',
          paragraphs: ['YouTube bloquea en todo el mundo cualquier Short de más de un minuto con una reclamación de derechos de autor activa. Para clips de entre uno y tres minutos, usa tu propio sonido o música sobre la que tengas derechos.']
        },
        {
          title: 'Cómo elegir la duración de un clip',
          points: [
            'Empieza donde empieza la idea, no donde empieza el saludo.',
            'Termina justo después de la conclusión. Una despedida larga es lo primero que sobra.',
            'Quita las pausas y las frases repetidas antes de acortar la idea.',
            'Mira los clips que ya publicaste, fíjate en dónde se va la gente y corta antes la próxima vez.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Hay una duración mínima?',
          answer: 'Las herramientas que publican por la vía oficial de Meta piden al menos 3 segundos. En la práctica, el clip necesita tiempo para una idea completa.'
        },
        {
          question: '¿Cuándo un video de YouTube pasa a ser un Short?',
          answer: 'Cuando es vertical o cuadrado y dura hasta tres minutos. Un video 16:9 sigue siendo un video normal, dure lo que dure.'
        },
        {
          question: '¿Qué duración sirve para las cuatro redes?',
          answer: 'Menos de 90 segundos sirve en todas, también con herramientas de publicación. Entre 90 segundos y 3 minutos, comprueba primero Facebook.'
        }
      ]
    }
  }
}
