import type { Locale } from '@/lib/i18n'
import type { GuidesUi } from './types'

export const guidesUi: Record<Locale, GuidesUi> = {
  en: {
    indexTitle: 'Guides for short videos',
    indexMetaTitle: 'Guides for Reels, TikTok and Shorts | Sneep Cut',
    indexMetaDescription:
      'Clear answers about sizes, length, captions, scheduling and posting times for Reels, TikTok and YouTube Shorts, with official sources.',
    indexLead: 'Short answers to the questions that come up when you make and publish vertical videos.',
    updated: 'Checked on',
    sources: 'Sources',
    faqTitle: 'Frequently asked questions',
    relatedGuides: 'More guides',
    relatedTools: 'Do it with Sneep Cut'
  },
  ro: {
    indexTitle: 'Ghiduri pentru videoclipuri scurte',
    indexMetaTitle: 'Ghiduri pentru Reels, TikTok și Shorts | Sneep Cut',
    indexMetaDescription:
      'Răspunsuri clare despre dimensiuni, durată, subtitrări, programare și ore de postare pentru Reels, TikTok și YouTube Shorts, cu surse oficiale.',
    indexLead: 'Răspunsuri scurte la întrebările care apar când faci și publici videoclipuri verticale.',
    updated: 'Verificat pe',
    sources: 'Surse',
    faqTitle: 'Întrebări frecvente',
    relatedGuides: 'Alte ghiduri',
    relatedTools: 'Fă asta cu Sneep Cut'
  },
  es: {
    indexTitle: 'Guías para videos cortos',
    indexMetaTitle: 'Guías para Reels, TikTok y Shorts | Sneep Cut',
    indexMetaDescription:
      'Respuestas claras sobre medidas, duración, subtítulos, programación y horarios para Reels, TikTok y YouTube Shorts, con fuentes oficiales.',
    indexLead: 'Respuestas cortas a las preguntas que surgen al crear y publicar videos verticales.',
    updated: 'Revisado el',
    sources: 'Fuentes',
    faqTitle: 'Preguntas frecuentes',
    relatedGuides: 'Más guías',
    relatedTools: 'Hazlo con Sneep Cut'
  }
}
