import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const podcastClips: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.youtubeEditIntoShort, SOURCES.youtubeThreeMinutes, SOURCES.instagramSize],
  tools: ['for/podcasters', 'long-video-to-shorts', 'auto-captions'],
  related: ['horizontal-to-vertical', 'video-hooks', 'sermon-clips'],
  copy: {
    en: {
      navLabel: 'Short clips from a podcast',
      metaTitle: 'How to make short clips from a podcast episode',
      metaDescription:
        'Turn one podcast episode into five to ten vertical clips for Reels, TikTok and Shorts: what to film, how to pick moments, framing two speakers and captions.',
      title: 'How to make short clips from a podcast',
      answer:
        'Film the episode with a camera on each speaker, pick five to ten answers or stories that make sense on their own, cut them to 30–90 seconds, crop them to 9:16 on whoever is speaking, add captions and post them over the week with a link to the full episode.',
      table: {
        caption: 'Podcast moments that make good clips',
        columns: ['Moment', 'Why it works'],
        rows: [
          ['A surprising answer to a clear question', 'The question gives the context in a few seconds'],
          ['A personal story', 'People stay to hear how it ends'],
          ['A strong opinion or disagreement', 'It starts conversations in the comments'],
          ['A practical tip or number', 'Easy to save and share'],
          ['A funny exchange between hosts', 'Shows the chemistry that makes people subscribe']
        ]
      },
      sections: [
        {
          title: 'Film with clips in mind',
          paragraphs: [
            'Audio-only podcasts can still be clipped with a waveform or a still image, but video performs better on Reels, TikTok and Shorts. A camera for each speaker, or one wide camera with enough room around each person, lets you crop vertically later without cutting anyone out.',
            'Good sound matters more than a perfect image. Use a microphone for each speaker and record each track separately if you can.'
          ]
        },
        {
          title: 'Step by step',
          steps: [
            'After recording, note the times of the strongest moments, or let a tool find them in the transcript.',
            'Start each clip with the question or with the first sentence of the answer, not with a greeting.',
            'Cut it to 30–90 seconds; keep longer clips for very strong stories.',
            'Crop to 9:16 and switch the frame to whoever is talking.',
            'Add captions, because many people scroll with the sound off.',
            'Write a short hook as on-screen text or in the description.',
            'Post one clip a day and link the full episode in your profile.'
          ]
        },
        {
          title: 'Two speakers in a vertical frame',
          points: [
            'Follow the speaker: switch the crop to whoever is talking.',
            'Split screen: one speaker on top, one at the bottom, for fast back-and-forth.',
            'Wide shot with captions: works when both people react at the same time.'
          ]
        },
        {
          title: 'How many clips per episode',
          paragraphs: [
            'An episode of an hour usually holds five to ten clips that work on their own. Posting them over the week keeps the episode in front of people until the next one comes out.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Can I make clips from an audio-only podcast?',
          answer: 'Yes, with an image or a waveform and large captions. Clips from a video recording usually hold attention better.'
        },
        {
          question: 'Should clips link to the full episode?',
          answer: 'Yes. Put the episode link in your profile and mention the episode name or number in the description.'
        },
        {
          question: 'Can Sneep Cut make podcast clips automatically?',
          answer: 'Yes. Sneep Cut transcribes the episode, suggests the strongest moments, crops them vertically, adds captions and schedules them to Instagram, Facebook, TikTok and YouTube Shorts. You review each clip before it goes out.'
        }
      ]
    },
    ro: {
      navLabel: 'Clipuri scurte dintr-un podcast',
      metaTitle: 'Cum faci clipuri scurte dintr-un episod de podcast',
      metaDescription:
        'Transformă un episod de podcast în cinci până la zece clipuri verticale pentru Reels, TikTok și Shorts: ce filmezi, cum alegi momentele, doi vorbitori și subtitrări.',
      title: 'Cum faci clipuri scurte dintr-un podcast',
      answer:
        'Filmează episodul cu câte o cameră pe fiecare vorbitor, alege cinci până la zece răspunsuri sau povești care se înțeleg singure, taie-le la 30–90 de secunde, încadrează-le la 9:16 pe cine vorbește, adaugă subtitrări și postează-le pe parcursul săptămânii, cu link spre episodul întreg.',
      table: {
        caption: 'Momente din podcast care ies bine ca clipuri',
        columns: ['Momentul', 'De ce merge'],
        rows: [
          ['Un răspuns surprinzător la o întrebare clară', 'Întrebarea dă contextul în câteva secunde'],
          ['O poveste personală', 'Oamenii rămân să afle cum se termină'],
          ['O opinie puternică sau un dezacord', 'Pornește discuții în comentarii'],
          ['Un sfat practic sau o cifră', 'Se salvează și se distribuie ușor'],
          ['Un schimb amuzant între gazde', 'Arată chimia care îi face pe oameni să se aboneze']
        ]
      },
      sections: [
        {
          title: 'Filmează gândindu-te la clipuri',
          paragraphs: [
            'Și podcasturile doar audio pot fi tăiate în clipuri, cu o imagine fixă sau o undă sonoră, dar videoul merge mai bine pe Reels, TikTok și Shorts. O cameră pe fiecare vorbitor, sau o cameră largă cu destul spațiu în jurul fiecăruia, îți permite să încadrezi vertical fără să tai pe cineva din cadru.',
            'Sunetul bun contează mai mult decât imaginea perfectă. Folosește câte un microfon pentru fiecare vorbitor și înregistrează piste separate, dacă poți.'
          ]
        },
        {
          title: 'Pas cu pas',
          steps: [
            'După înregistrare, notează minutele celor mai bune momente sau lasă o unealtă să le găsească în transcriere.',
            'Începe fiecare clip cu întrebarea sau cu prima frază a răspunsului, nu cu un salut.',
            'Taie-l la 30–90 de secunde; păstrează clipurile mai lungi pentru poveștile foarte bune.',
            'Încadrează la 9:16 și mută cadrul pe cine vorbește.',
            'Adaugă subtitrări, pentru că mulți dau scroll fără sunet.',
            'Scrie un cârlig scurt ca text pe ecran sau în descriere.',
            'Postează un clip pe zi și pune linkul episodului întreg în profil.'
          ]
        },
        {
          title: 'Doi vorbitori într-un cadru vertical',
          points: [
            'Urmărești vorbitorul: muți încadrarea pe cine vorbește.',
            'Ecran împărțit: un vorbitor sus, unul jos, pentru replici rapide.',
            'Cadru larg cu subtitrări: merge când amândoi reacționează în același timp.'
          ]
        },
        {
          title: 'Câte clipuri dintr-un episod',
          paragraphs: [
            'Un episod de o oră are de obicei cinci până la zece clipuri care se înțeleg singure. Dacă le postezi pe parcursul săptămânii, episodul rămâne în fața oamenilor până apare următorul.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Pot face clipuri dintr-un podcast doar audio?',
          answer: 'Da, cu o imagine sau o undă sonoră și subtitrări mari. Clipurile dintr-o înregistrare video țin de obicei mai bine atenția.'
        },
        {
          question: 'Clipurile trebuie să ducă spre episodul întreg?',
          answer: 'Da. Pune linkul episodului în profil și scrie numele sau numărul episodului în descriere.'
        },
        {
          question: 'Poate Sneep Cut să facă automat clipuri din podcast?',
          answer: 'Da. Sneep Cut transcrie episodul, propune cele mai bune momente, le încadrează vertical, adaugă subtitrări și le programează pe Instagram, Facebook, TikTok și YouTube Shorts. Tu verifici fiecare clip înainte să plece.'
        }
      ]
    },
    es: {
      navLabel: 'Clips cortos de un podcast',
      metaTitle: 'Cómo hacer clips cortos de un episodio de podcast',
      metaDescription:
        'Convierte un episodio de podcast en cinco a diez clips verticales para Reels, TikTok y Shorts: qué grabar, cómo elegir momentos, dos personas en plano y subtítulos.',
      title: 'Cómo hacer clips cortos de un podcast',
      answer:
        'Graba el episodio con una cámara para cada persona, elige de cinco a diez respuestas o historias que se entiendan solas, córtalas a 30–90 segundos, encuádralas en 9:16 sobre quien habla, añade subtítulos y publícalas durante la semana con un enlace al episodio completo.',
      table: {
        caption: 'Momentos de un podcast que funcionan como clips',
        columns: ['Momento', 'Por qué funciona'],
        rows: [
          ['Una respuesta sorprendente a una pregunta clara', 'La pregunta da el contexto en pocos segundos'],
          ['Una historia personal', 'La gente se queda para saber cómo termina'],
          ['Una opinión fuerte o un desacuerdo', 'Abre conversaciones en los comentarios'],
          ['Un consejo práctico o una cifra', 'Se guarda y se comparte con facilidad'],
          ['Un intercambio divertido entre presentadores', 'Muestra la química que hace que la gente se suscriba']
        ]
      },
      sections: [
        {
          title: 'Graba pensando en los clips',
          paragraphs: [
            'Los podcasts solo de audio también se pueden recortar con una imagen fija o una onda de sonido, pero el video funciona mejor en Reels, TikTok y Shorts. Una cámara por persona, o una cámara abierta con espacio alrededor de cada una, permite encuadrar en vertical sin dejar a nadie fuera.',
            'Un buen sonido importa más que una imagen perfecta. Usa un micrófono por persona y graba pistas separadas si puedes.'
          ]
        },
        {
          title: 'Paso a paso',
          steps: [
            'Después de grabar, anota los minutos de los mejores momentos o deja que una herramienta los encuentre en la transcripción.',
            'Empieza cada clip con la pregunta o con la primera frase de la respuesta, no con un saludo.',
            'Córtalo a 30–90 segundos; guarda los clips largos para las historias muy buenas.',
            'Encuadra en 9:16 y mueve el plano hacia quien habla.',
            'Añade subtítulos, porque mucha gente ve los videos sin sonido.',
            'Escribe un gancho corto como texto en pantalla o en la descripción.',
            'Publica un clip al día y pon el enlace al episodio completo en tu perfil.'
          ]
        },
        {
          title: 'Dos personas en un plano vertical',
          points: [
            'Seguir a quien habla: mueve el encuadre hacia la persona que habla.',
            'Pantalla dividida: una persona arriba y otra abajo, para diálogos rápidos.',
            'Plano abierto con subtítulos: funciona cuando ambos reaccionan a la vez.'
          ]
        },
        {
          title: 'Cuántos clips por episodio',
          paragraphs: [
            'Un episodio de una hora suele tener de cinco a diez clips que se entienden solos. Publicarlos durante la semana mantiene el episodio presente hasta que sale el siguiente.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Puedo hacer clips de un podcast solo de audio?',
          answer: 'Sí, con una imagen o una onda de sonido y subtítulos grandes. Los clips de una grabación en video suelen retener mejor la atención.'
        },
        {
          question: '¿Los clips deben enlazar al episodio completo?',
          answer: 'Sí. Pon el enlace del episodio en tu perfil y menciona el nombre o el número del episodio en la descripción.'
        },
        {
          question: '¿Puede Sneep Cut hacer clips de un podcast automáticamente?',
          answer: 'Sí. Sneep Cut transcribe el episodio, propone los mejores momentos, los encuadra en vertical, añade subtítulos y los programa en Instagram, Facebook, TikTok y YouTube Shorts. Tú revisas cada clip antes de publicarlo.'
        }
      ]
    }
  }
}
