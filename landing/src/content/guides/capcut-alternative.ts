import { PLATFORM_GUIDES_CHECKED_ON, SOURCES } from './sources'
import type { Guide } from './types'

export const capcutAlternative: Guide = {
  published: PLATFORM_GUIDES_CHECKED_ON,
  updated: PLATFORM_GUIDES_CHECKED_ON,
  sources: [SOURCES.capcutCaptions],
  tools: ['ai-video-clipper', 'auto-captions', 'schedule-social-posts'],
  freeTools: ['romanian-diacritics'],
  related: ['add-captions', 'horizontal-to-vertical', 'romanian-captions'],
  copy: {
    en: {
      navLabel: 'CapCut alternative for captioned clips',
      metaTitle: 'CapCut alternative for clips with captions from long videos',
      metaDescription:
        'When CapCut is the right tool, and when a clip maker that finds the moments, adds captions and schedules posts saves you hours with long videos.',
      title: 'A CapCut alternative for clips with captions',
      answer:
        'CapCut is a video editor: you choose every cut yourself, which is ideal for one carefully edited video. If you start from long recordings (podcasts, sermons, lives, courses) and need many captioned clips every week, a clip maker such as Sneep Cut finds the moments, crops them to 9:16, adds captions and schedules them for you.',
      table: {
        caption: 'CapCut and Sneep Cut, side by side',
        columns: ['What you need', 'CapCut', 'Sneep Cut'],
        rows: [
          ['Finding the best moments in a long video', 'You watch and cut by hand', 'Suggested automatically from the transcript'],
          ['Automatic captions', 'Yes', 'Yes, word-synced, with Romanian diacritics in the fonts'],
          ['Vertical 9:16 crop', 'Manual, on the timeline', 'Automatic, keeps the speaker in frame'],
          ['Effects, transitions, detailed editing', 'Many tools', 'Simple edits only'],
          ['Posting to Instagram, Facebook, TikTok, YouTube', 'Export, then upload in each app', 'Publish and schedule from one calendar']
        ]
      },
      sections: [
        {
          title: 'When CapCut is the better choice',
          paragraphs: [
            'If you film short videos made for social media and want effects, transitions, music and precise cuts, a full editor like CapCut gives you more control. Edits made frame by frame are its strength.',
            'CapCut also generates automatic captions. For a single video a week, that may be all you need.'
          ]
        },
        {
          title: 'When a clip maker saves time',
          paragraphs: [
            'The work changes when you start from a 40-minute podcast or a one-hour live. In an editor, you have to watch the whole recording, mark moments, cut each clip, crop it vertically, add captions and then upload every clip to every network.',
            'A clip maker does the repetitive part: it transcribes the video, suggests the moments, crops them, adds captions and sends the clips to Instagram, Facebook, TikTok and YouTube Shorts on a schedule. You keep the decisions: which clips go out and when.'
          ]
        },
        {
          title: 'What to check in any alternative',
          points: [
            'Does it transcribe your language well, including names and numbers?',
            'Do the caption fonts contain every letter you need, for Romanian ă, â, î, ș and ț?',
            'Can you correct the transcript before export?',
            'Does it publish directly to the networks you use, or only export files?',
            'Is there a free plan you can test with your own video?'
          ]
        },
        {
          title: 'Using both',
          paragraphs: [
            'Many creators use both: a clip maker for the weekly batch of clips from long recordings, and an editor for the few videos that need special attention. The two do not exclude each other.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Is Sneep Cut a video editor like CapCut?',
          answer: 'No. Sneep Cut turns long videos into captioned vertical clips and publishes them. For detailed effects and transitions, a full editor is still the better tool.'
        },
        {
          question: 'Can I try Sneep Cut for free?',
          answer: 'Yes. There is a free plan, so you can test it with one of your own videos before choosing a paid plan.'
        },
        {
          question: 'Does Sneep Cut work in Romanian?',
          answer: 'Yes. The interface is in Romanian, captions follow the language spoken in the video and the caption fonts contain ă, â, î, ș and ț.'
        }
      ]
    },
    ro: {
      navLabel: 'Alternativă la CapCut pentru clipuri cu subtitrări',
      metaTitle: 'Alternativă la CapCut pentru clipuri cu subtitrări',
      metaDescription:
        'Când CapCut e unealta potrivită și când o aplicație care găsește momentele, pune subtitrări și programează postările îți economisește ore la videoclipurile lungi.',
      title: 'O alternativă la CapCut pentru clipuri cu subtitrări',
      answer:
        'CapCut e un editor video: alegi tu fiecare tăietură, ceea ce e ideal pentru un video lucrat atent. Dacă pornești de la înregistrări lungi (podcasturi, predici, live-uri, cursuri) și ai nevoie de multe clipuri cu subtitrări în fiecare săptămână, o aplicație de clipuri ca Sneep Cut găsește momentele, le încadrează la 9:16, adaugă subtitrări și le programează pentru tine.',
      table: {
        caption: 'CapCut și Sneep Cut, față în față',
        columns: ['De ce ai nevoie', 'CapCut', 'Sneep Cut'],
        rows: [
          ['Găsirea celor mai bune momente dintr-un video lung', 'Te uiți și tai manual', 'Propuse automat din transcriere'],
          ['Subtitrări automate', 'Da', 'Da, sincronizate pe cuvinte, cu diacritice românești în fonturi'],
          ['Încadrare verticală 9:16', 'Manuală, pe timeline', 'Automată, păstrează vorbitorul în cadru'],
          ['Efecte, tranziții, editare detaliată', 'Multe unelte', 'Doar editări simple'],
          ['Postare pe Instagram, Facebook, TikTok, YouTube', 'Exporți, apoi încarci în fiecare aplicație', 'Publici și programezi dintr-un singur calendar']
        ]
      },
      sections: [
        {
          title: 'Când CapCut e alegerea mai bună',
          paragraphs: [
            'Dacă filmezi clipuri scurte gândite pentru rețele și vrei efecte, tranziții, muzică și tăieturi precise, un editor complet ca CapCut îți dă mai mult control. Editarea cadru cu cadru e punctul lui forte.',
            'CapCut generează și subtitrări automate. Pentru un singur video pe săptămână, poate fi tot ce îți trebuie.'
          ]
        },
        {
          title: 'Când o aplicație de clipuri îți economisește timp',
          paragraphs: [
            'Munca se schimbă când pornești de la un podcast de 40 de minute sau de la un live de o oră. Într-un editor trebuie să te uiți la toată înregistrarea, să marchezi momentele, să tai fiecare clip, să-l încadrezi vertical, să adaugi subtitrări și apoi să încarci fiecare clip pe fiecare rețea.',
            'O aplicație de clipuri face partea repetitivă: transcrie videoclipul, propune momentele, le încadrează, adaugă subtitrări și trimite clipurile pe Instagram, Facebook, TikTok și YouTube Shorts după un program. Deciziile rămân ale tale: ce clipuri pleacă și când.'
          ]
        },
        {
          title: 'Ce verifici la orice alternativă',
          points: [
            'Transcrie bine limba ta, inclusiv numele și cifrele?',
            'Fonturile subtitrărilor au toate literele de care ai nevoie, pentru română ă, â, î, ș și ț?',
            'Poți corecta transcrierea înainte de export?',
            'Publică direct pe rețelele pe care le folosești sau doar exportă fișiere?',
            'Are un plan gratuit cu care să testezi pe un video al tău?'
          ]
        },
        {
          title: 'Le poți folosi pe amândouă',
          paragraphs: [
            'Mulți creatori le folosesc pe amândouă: o aplicație de clipuri pentru seria săptămânală de clipuri din înregistrările lungi și un editor pentru puținele videoclipuri care cer atenție specială. Una nu o exclude pe cealaltă.'
          ]
        }
      ],
      faqs: [
        {
          question: 'Este Sneep Cut un editor video ca CapCut?',
          answer: 'Nu. Sneep Cut transformă videoclipurile lungi în clipuri verticale cu subtitrări și le publică. Pentru efecte și tranziții detaliate, un editor complet rămâne unealta mai bună.'
        },
        {
          question: 'Pot încerca Sneep Cut gratuit?',
          answer: 'Da. Există un plan gratuit, ca să-l testezi pe un video al tău înainte să alegi un plan plătit.'
        },
        {
          question: 'Funcționează Sneep Cut în română?',
          answer: 'Da. Interfața este în română, subtitrările urmează limba vorbită în video, iar fonturile subtitrărilor au ă, â, î, ș și ț.'
        }
      ]
    },
    es: {
      navLabel: 'Alternativa a CapCut para clips con subtítulos',
      metaTitle: 'Alternativa a CapCut para clips con subtítulos',
      metaDescription:
        'Cuándo CapCut es la herramienta adecuada y cuándo una app que encuentra los momentos, añade subtítulos y programa publicaciones te ahorra horas con videos largos.',
      title: 'Una alternativa a CapCut para clips con subtítulos',
      answer:
        'CapCut es un editor de video: eliges tú cada corte, lo que es ideal para un video editado con cuidado. Si partes de grabaciones largas (podcasts, sermones, directos, cursos) y necesitas muchos clips con subtítulos cada semana, una app de clips como Sneep Cut encuentra los momentos, los encuadra en 9:16, añade subtítulos y los programa por ti.',
      table: {
        caption: 'CapCut y Sneep Cut, lado a lado',
        columns: ['Lo que necesitas', 'CapCut', 'Sneep Cut'],
        rows: [
          ['Encontrar los mejores momentos de un video largo', 'Lo ves y cortas a mano', 'Propuestos automáticamente a partir de la transcripción'],
          ['Subtítulos automáticos', 'Sí', 'Sí, sincronizados por palabra'],
          ['Encuadre vertical 9:16', 'Manual, en la línea de tiempo', 'Automático, mantiene a quien habla en el plano'],
          ['Efectos, transiciones, edición detallada', 'Muchas herramientas', 'Solo ediciones sencillas'],
          ['Publicar en Instagram, Facebook, TikTok, YouTube', 'Exportas y subes en cada app', 'Publicas y programas desde un calendario']
        ]
      },
      sections: [
        {
          title: 'Cuándo CapCut es mejor opción',
          paragraphs: [
            'Si grabas videos cortos pensados para redes y quieres efectos, transiciones, música y cortes precisos, un editor completo como CapCut te da más control. La edición fotograma a fotograma es su punto fuerte.',
            'CapCut también genera subtítulos automáticos. Para un solo video a la semana, puede ser todo lo que necesitas.'
          ]
        },
        {
          title: 'Cuándo una app de clips ahorra tiempo',
          paragraphs: [
            'El trabajo cambia cuando partes de un podcast de 40 minutos o de un directo de una hora. En un editor tienes que ver toda la grabación, marcar momentos, cortar cada clip, encuadrarlo en vertical, añadir subtítulos y subir cada clip a cada red.',
            'Una app de clips hace la parte repetitiva: transcribe el video, propone los momentos, los encuadra, añade subtítulos y envía los clips a Instagram, Facebook, TikTok y YouTube Shorts según un calendario. Las decisiones siguen siendo tuyas: qué clips salen y cuándo.'
          ]
        },
        {
          title: 'Qué revisar en cualquier alternativa',
          points: [
            '¿Transcribe bien tu idioma, incluidos nombres y números?',
            '¿Las fuentes de los subtítulos tienen todas las letras que necesitas?',
            '¿Puedes corregir la transcripción antes de exportar?',
            '¿Publica directamente en tus redes o solo exporta archivos?',
            '¿Tiene un plan gratuito para probarla con un video tuyo?'
          ]
        },
        {
          title: 'Usar las dos',
          paragraphs: [
            'Muchos creadores usan ambas: una app de clips para la tanda semanal de clips de grabaciones largas y un editor para los pocos videos que necesitan una atención especial. Una no excluye a la otra.'
          ]
        }
      ],
      faqs: [
        {
          question: '¿Sneep Cut es un editor de video como CapCut?',
          answer: 'No. Sneep Cut convierte videos largos en clips verticales con subtítulos y los publica. Para efectos y transiciones detalladas, un editor completo sigue siendo la mejor herramienta.'
        },
        {
          question: '¿Puedo probar Sneep Cut gratis?',
          answer: 'Sí. Hay un plan gratuito para que lo pruebes con un video tuyo antes de elegir un plan de pago.'
        },
        {
          question: '¿Sneep Cut funciona en español?',
          answer: 'Sí. La interfaz está en español y los subtítulos siguen el idioma que se habla en el video.'
        }
      ]
    }
  }
}
