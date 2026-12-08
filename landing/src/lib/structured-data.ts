import type { Faq, SiteCopy } from '@/content/copy/types'
import { LEGAL_OPERATOR } from '@/content/legal/legal-content'
import { languageTags, localePath, type Locale } from './i18n'
import { PAID_PLAN_IDS, priceValue, type PlanCatalog } from './plan-catalog'
import { absoluteUrl, SITE_ALTERNATE_NAMES, SITE_NAME } from './site'

type JsonLd = Record<string, unknown>

const organizationId = () => absoluteUrl('/#organization')

/** What the app does, in the words AI search engines quote. */
const FEATURE_LIST: Record<Locale, string[]> = {
  en: [
    'AI selection of the strongest moments in a long video',
    'Vertical 9:16 reframing',
    'Automatic word-synced captions',
    'Import from your YouTube channel',
    'Publishing and scheduling to Instagram, Facebook, TikTok and YouTube Shorts',
    'Brand kits with colours, fonts and watermark',
    'Interface in English, Romanian and Spanish'
  ],
  ro: [
    'Selectarea cu AI a celor mai bune momente dintr-un video lung',
    'Reîncadrare verticală 9:16',
    'Subtitrări automate sincronizate pe cuvinte, cu diacritice românești',
    'Import de pe canalul tău de YouTube',
    'Publicare și programare pe Instagram, Facebook, TikTok și YouTube Shorts',
    'Kituri de brand cu culori, fonturi și watermark',
    'Interfață în română, engleză și spaniolă'
  ],
  es: [
    'Selección con IA de los mejores momentos de un video largo',
    'Reencuadre vertical 9:16',
    'Subtítulos automáticos sincronizados por palabra',
    'Importación desde tu canal de YouTube',
    'Publicación y programación en Instagram, Facebook, TikTok y YouTube Shorts',
    'Kits de marca con colores, fuentes y marca de agua',
    'Interfaz en español, inglés y rumano'
  ]
}

export function organizationJsonLd(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': organizationId(),
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    legalName: LEGAL_OPERATOR.legalName,
    url: absoluteUrl('/'),
    logo: absoluteUrl('/landing/brand/logo-512.png'),
    email: LEGAL_OPERATOR.privacyEmail,
    telephone: LEGAL_OPERATOR.phone,
    taxID: LEGAL_OPERATOR.taxId,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Str. Parcului nr. 25, camera 2, bl. A, et. II, ap. 9',
      addressLocality: 'Giroc',
      addressRegion: 'Timiș',
      addressCountry: 'RO'
    },
    sameAs: [
      'https://www.facebook.com/sneepcut.ro',
      'https://www.youtube.com/@sneepcutro'
    ]
  }
}

export function websiteJsonLd(locale: Locale): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url: absoluteUrl(localePath(locale, '/')),
    inLanguage: languageTags[locale],
    publisher: { '@id': organizationId() }
  }
}

export function softwareApplicationJsonLd(
  locale: Locale,
  copy: SiteCopy,
  catalog: PlanCatalog | null
): JsonLd {
  const currency = catalog?.creator?.currency ?? catalog?.pro?.currency ?? catalog?.agency?.currency
  const offers: JsonLd[] = []
  if (currency) offers.push({ '@type': 'Offer', name: copy.pricing.plans.free.name, price: '0', priceCurrency: currency })
  for (const plan of PAID_PLAN_IDS) {
    const price = catalog?.[plan]
    if (!price) continue
    offers.push({
      '@type': 'Offer',
      name: copy.pricing.plans[plan].name,
      price: priceValue(price),
      priceCurrency: price.currency,
      url: absoluteUrl(localePath(locale, '/pricing')),
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: priceValue(price),
        priceCurrency: price.currency,
        billingDuration: 'P1M',
        unitText: 'MONTH'
      }
    })
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web',
    url: absoluteUrl(localePath(locale, '/')),
    description: copy.meta.homeDescription,
    featureList: FEATURE_LIST[locale],
    inLanguage: languageTags[locale],
    image: absoluteUrl('/landing/brand/og.png'),
    publisher: { '@id': organizationId() },
    ...(offers.length > 0 ? { offers } : {})
  }
}

export function faqJsonLd(faqs: Faq[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer }
    }))
  }
}

type ArticleInput = { path: string; title: string; description: string; published: string; updated: string }

export function articleJsonLd(locale: Locale, article: ArticleInput): JsonLd {
  const url = absoluteUrl(localePath(locale, article.path))
  const publisher = { '@type': 'Organization', '@id': organizationId(), name: SITE_NAME, url: absoluteUrl('/') }
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.description,
    inLanguage: languageTags[locale],
    mainEntityOfPage: url,
    image: absoluteUrl('/landing/brand/og.png'),
    datePublished: article.published,
    dateModified: article.updated,
    author: publisher,
    publisher
  }
}

/** Trail from the home page to the current page, in order. */
export function breadcrumbJsonLd(locale: Locale, homeLabel: string, ...trail: { name: string; path: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: homeLabel, item: absoluteUrl(localePath(locale, '/')) },
      ...trail.map((page, index) => ({
        '@type': 'ListItem',
        position: index + 2,
        name: page.name,
        item: absoluteUrl(localePath(locale, page.path))
      }))
    ]
  }
}

type FreeToolInput = { path: string; name: string; description: string }

/** A free in-browser tool: no account, no price. */
export function freeToolJsonLd(locale: Locale, tool: FreeToolInput): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.name,
    description: tool.description,
    url: absoluteUrl(localePath(locale, tool.path)),
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    inLanguage: languageTags[locale],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    publisher: { '@id': organizationId() }
  }
}
