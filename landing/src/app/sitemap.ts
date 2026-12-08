import type { MetadataRoute } from 'next'
import { FEATURE_PAGE_IDS, featurePath } from '@/content/features'
import { getGuide, GUIDE_IDS, guidePath, GUIDES_PATH } from '@/content/guides'
import { LEGAL_DOCUMENT_IDS } from '@/content/legal/documents'
import { FREE_TOOL_IDS, freeToolPath } from '@/content/tools/romanian-diacritics'
import { localePath, locales } from '@/lib/i18n'
import { languageAlternates } from '@/lib/metadata'
import { absoluteUrl } from '@/lib/site'

export const dynamic = 'force-static'

type SitemapPage = {
  path: string
  priority: number
  changeFrequency: 'weekly' | 'monthly' | 'yearly'
  lastModified?: string
}

const PAGES: SitemapPage[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/pricing', priority: 0.8, changeFrequency: 'monthly' },
  ...FEATURE_PAGE_IDS.map((id) => ({ path: featurePath(id), priority: 0.7, changeFrequency: 'monthly' as const })),
  ...FREE_TOOL_IDS.map((id) => ({ path: freeToolPath(id), priority: 0.7, changeFrequency: 'monthly' as const })),
  { path: GUIDES_PATH, priority: 0.6, changeFrequency: 'monthly' },
  ...GUIDE_IDS.map((id) => ({
    path: guidePath(id),
    priority: 0.6,
    changeFrequency: 'monthly' as const,
    lastModified: getGuide(id).updated
  })),
  ...LEGAL_DOCUMENT_IDS.map((id) => ({ path: `/${id}`, priority: 0.3, changeFrequency: 'yearly' as const }))
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.flatMap((page) =>
    locales.map((locale) => ({
      url: absoluteUrl(localePath(locale, page.path)),
      changeFrequency: page.changeFrequency,
      priority: page.priority,
      ...(page.lastModified ? { lastModified: page.lastModified } : {}),
      alternates: { languages: languageAlternates(page.path) }
    }))
  )
}
