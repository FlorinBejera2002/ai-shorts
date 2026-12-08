import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const tiktokVideoLength: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.tiktokLength, SOURCES.tiktokMedia, SOURCES.tiktokStudio],
  tools: ['long-video-to-shorts', 'ai-video-clipper'],
  related: ['video-length', 'best-time-to-post-tiktok', 'schedule-tiktok-videos'],
  copy: {
    en: {
      navLabel: 'How long a TikTok can be',
      metaTitle: 'How long can a TikTok be? Limits and the length that works',
      metaDescription:
        'A TikTok can be up to 10 minutes recorded in the app and up to 60 minutes uploaded. Why a chosen sound can cut it short and how to pick the right length.',
      title: 'How long can a TikTok be?',
      answer:
        'A TikTok can last up to 10 minutes when you record it in the app and up to 60 minutes when you upload a finished video. If you add a sound from TikTok’s library, the video may be shortened to the length of that sound.',
      table: {
        caption: 'TikTok length limits',
        columns: ['How you make it', 'Maximum', 'Worth knowing'],
        rows: [
          ['Recorded in the app', '10 minutes', 'You can pick shorter recording times in the camera'],
          ['Uploaded video', '60 minutes', 'Long uploads take longer to process'],
          ['With a sound from the library', 'The length of the sound', 'Use your own audio for longer videos']
        ]
      },
      sections: [
        {
          title: 'The limit is rarely the problem',
          paragraphs: [
            'Ten or sixty minutes is far more than most TikToks need. The real question is how long people keep watching. A two-minute video that loses half its viewers in the first five seconds does worse than a 30-second one they finish.',
            'TikTok Studio shows the average watch time of each video and where viewers leave. That tells you more about the right length than any general rule.'
          ]
        },
        {
          title: 'How to choose the length of a video',
          points: [
            'Start with the idea, not with a greeting.',
            'Stop right after the payoff. A long goodbye is the first thing to cut.',
            'Remove pauses and repeated sentences before you shorten the idea itself.',
            'If one idea needs five minutes, check whether it is really two videos.'
          ]
        },
        {
          title: 'One recording, several TikToks',
          paragraphs: [
            'A podcast, a webinar or a live stream usually holds several complete ideas. Cutting them into separate clips gives each one its own chance in the For You feed and gives you content for a whole week.',
            'Keep each clip under three minutes if you also want to post it as a YouTube Short or an Instagram reel recommended to new viewers.'
          ]
        },
        {
          title: 'Before you upload a long video',
          steps: [
            'Export it vertically, in 9:16, so it fills the screen.',
            'Put the most interesting sentence in the first seconds.',
            'Add captions, since many people watch without sound.',
            'Check the first frame, because it becomes the cover if you do not choose one.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Why did TikTok cut my video short?',
          answer: 'Usually because of the sound. When you pick a sound from TikTok’s library, the video can be limited to that sound’s length.'
        },
        {
          question: 'Is a longer TikTok better?',
          answer: 'Only if people keep watching. Check the average watch time in TikTok Studio and cut where viewers start to leave.'
        },
        {
          question: 'What length works on TikTok, Reels and Shorts at the same time?',
          answer: 'Under 3 minutes works on all three, and under 90 seconds also fits the publishing tools that use Facebook’s official route.'
        }
      ]
    },
    ro: {
      navLabel: 'Cât poate dura un TikTok',
      metaTitle: 'Cât durează un TikTok? Limitele și durata care merge',
      metaDescription:
        'Un TikTok poate avea până la 10 minute filmat în aplicație și până la 60 de minute încărcat. De ce sunetul ales îl poate scurta și cum alegi durata potrivită.',
      title: 'Cât poate dura un TikTok?',
      answer:
        'Un TikTok poate dura până la 10 minute când îl filmezi în aplicație și până la 60 de minute când încarci un videoclip gata făcut. Dacă adaugi un sunet din biblioteca TikTok, videoclipul poate fi scurtat la durata sunetului.',
      table: {
        caption: 'Limitele de durată pe TikTok',
        columns: ['Cum îl faci', 'Maximum', 'Bine de știut'],
        rows: [
          ['Filmat în aplicație', '10 minute', 'Poți alege durate mai scurte din cameră'],
          ['Videoclip încărcat', '60 de minute', 'Încărcările lungi se procesează mai greu'],
          ['Cu un sunet din bibliotecă', 'Durata sunetului', 'Pentru clipuri lungi, folosește sunetul tău']
        ]
      },
      sections: [
        {
          title: 'Limita e rareori problema',
          paragraphs: [
            'Zece sau șaizeci de minute înseamnă mult mai mult decât au nevoie majoritatea clipurilor. Întrebarea reală e cât timp se uită oamenii. Un clip de două minute care pierde jumătate din spectatori în primele cinci secunde merge mai prost decât unul de 30 de secunde văzut până la capăt.',
            'TikTok Studio arată timpul mediu de vizionare al fiecărui clip și momentul în care pleacă spectatorii. Asta îți spune mai mult despre durata potrivită decât orice regulă generală.'
          ]
        },
        {
          title: 'Cum alegi durata unui clip',
          points: [
            'Începe cu ideea, nu cu salutul.',
            'Oprește-te imediat după concluzie. Un rămas-bun lung e primul lucru de tăiat.',
            'Scoate pauzele și frazele repetate înainte să scurtezi ideea în sine.',
            'Dacă o idee are nevoie de cinci minute, verifică dacă nu sunt de fapt două clipuri.'
          ]
        },
        {
          title: 'O înregistrare, mai multe TikTok-uri',
          paragraphs: [
            'Un podcast, un webinar sau un live conțin de obicei mai multe idei complete. Dacă le tai în clipuri separate, fiecare primește propria șansă în fluxul Pentru tine, iar tu ai conținut pentru o săptămână întreagă.',
            'Ține fiecare clip sub trei minute dacă vrei să-l postezi și ca YouTube Short sau ca Reel recomandat oamenilor noi.'
          ]
        },
        {
          title: 'Înainte să încarci un clip lung',
          steps: [
            'Exportă-l vertical, în 9:16, ca să umple ecranul.',
            'Pune cea mai interesantă frază în primele secunde.',
            'Adaugă subtitrări, pentru că mulți se uită fără sunet.',
            'Verifică primul cadru, pentru că devine copertă dacă nu alegi alta.'
          ]
        }
      ],
      faqs: [
        {
          question: 'De ce mi-a scurtat TikTok videoclipul?',
          answer: 'De obicei din cauza sunetului. Când alegi un sunet din biblioteca TikTok, clipul poate fi limitat la durata acelui sunet.'
        },
        {
          question: 'Un TikTok mai lung e mai bun?',
          answer: 'Doar dacă oamenii se uită până la capăt. Verifică timpul mediu de vizionare în TikTok Studio și taie acolo unde încep să plece.'
        },
        {
          question: 'Ce durată merge în același timp pe TikTok, Reels și Shorts?',
          answer: 'Sub 3 minute merge pe toate trei, iar sub 90 de secunde merge și în uneltele de publicare care folosesc calea oficială Facebook.'
        }
      ]
    },
    es: {
      navLabel: 'Cuánto puede durar un TikTok',
      metaTitle: '¿Cuánto dura un TikTok? Límites y la duración que funciona',
      metaDescription:
        'Un TikTok puede durar hasta 10 minutos grabado en la app y hasta 60 minutos si lo subes. Por qué un sonido elegido puede recortarlo y cómo elegir la duración.',
      title: '¿Cuánto puede durar un TikTok?',
      answer:
        'Un TikTok puede durar hasta 10 minutos si lo grabas en la app y hasta 60 minutos si subes un video ya terminado. Si añades un sonido de la biblioteca de TikTok, el video puede recortarse a la duración de ese sonido.',
      table: {
        caption: 'Límites de duración en TikTok',
        columns: ['Cómo lo haces', 'Máximo', 'Conviene saber'],
        rows: [
          ['Grabado en la app', '10 minutos', 'Puedes elegir tiempos más cortos en la cámara'],
          ['Video subido', '60 minutos', 'Las subidas largas tardan más en procesarse'],
          ['Con un sonido de la biblioteca', 'La duración del sonido', 'Usa tu propio audio para videos largos']
        ]
      },
      sections: [
        {
          title: 'El límite casi nunca es el problema',
          paragraphs: [
            'Diez o sesenta minutos es mucho más de lo que necesita la mayoría de los TikToks. La pregunta real es cuánto tiempo sigue mirando la gente. Un video de dos minutos que pierde a la mitad de su público en los primeros cinco segundos rinde peor que uno de 30 segundos que se ve entero.',
            'TikTok Studio muestra el tiempo medio de reproducción de cada video y el momento en que se van los espectadores. Eso te dice más sobre la duración correcta que cualquier regla general.'
          ]
        },
        {
          title: 'Cómo elegir la duración de un video',
          points: [
            'Empieza por la idea, no por el saludo.',
            'Termina justo después de la conclusión. Una despedida larga es lo primero que hay que cortar.',
            'Quita pausas y frases repetidas antes de recortar la idea en sí.',
            'Si una idea necesita cinco minutos, comprueba si en realidad son dos videos.'
          ]
        },
        {
          title: 'Una grabación, varios TikToks',
          paragraphs: [
            'Un pódcast, un webinar o un directo suelen tener varias ideas completas. Si las cortas en clips separados, cada una tiene su propia oportunidad en el feed Para ti y tú tienes contenido para toda la semana.',
            'Mantén cada clip por debajo de tres minutos si también quieres publicarlo como YouTube Short o como reel recomendado a personas nuevas.'
          ]
        },
        {
          title: 'Antes de subir un video largo',
          steps: [
            'Expórtalo en vertical, en 9:16, para que ocupe toda la pantalla.',
            'Pon la frase más interesante en los primeros segundos.',
            'Añade subtítulos, porque mucha gente mira sin sonido.',
            'Revisa el primer fotograma, porque será la portada si no eliges otra.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Por qué TikTok recortó mi video?',
          answer: 'Normalmente por el sonido. Cuando eliges un sonido de la biblioteca de TikTok, el video puede limitarse a la duración de ese sonido.'
        },
        {
          question: '¿Un TikTok más largo es mejor?',
          answer: 'Solo si la gente lo ve hasta el final. Revisa el tiempo medio de reproducción en TikTok Studio y corta donde empiezan a irse.'
        },
        {
          question: '¿Qué duración sirve a la vez para TikTok, Reels y Shorts?',
          answer: 'Menos de 3 minutos sirve en los tres, y menos de 90 segundos también encaja en las herramientas de publicación que usan la vía oficial de Facebook.'
        }
      ]
    }
  }
}
