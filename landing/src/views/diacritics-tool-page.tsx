import { GuideBody } from '@/components/guides/guide-article'
import guideStyles from '@/components/guides/guides.module.css'
import { LinkList } from '@/components/guides/link-list'
import { FinalCta } from '@/components/home/final-cta'
import { JsonLd } from '@/components/seo/json-ld'
import { FaqSection } from '@/components/shared/faq-section'
import { PageShell } from '@/components/site/page-shell'
import { DiacriticsChecker } from '@/components/tools/diacritics-checker'
import styles from '@/components/tools/tools.module.css'
import { getCopy } from '@/content/copy'
import { featurePath, getFeatureCopy } from '@/content/features'
import { getGuide, getGuidesUi, guidePath } from '@/content/guides'
import { DIACRITICS_TOOL_PATH, getDiacriticsTool } from '@/content/tools/romanian-diacritics'
import { appLinks } from '@/lib/app-links'
import { localePath, type Locale } from '@/lib/i18n'
import { SITE_NAME } from '@/lib/site'
import { breadcrumbJsonLd, faqJsonLd, freeToolJsonLd } from '@/lib/structured-data'

export function DiacriticsToolPage({ locale }: { locale: Locale }) {
  const copy = getDiacriticsTool(locale)
  const features = getFeatureCopy(locale)
  const path = DIACRITICS_TOOL_PATH
  const guides = ['romanian-captions', 'add-captions'] as const

  return (
    <PageShell locale={locale} path={path}>
      <JsonLd
        data={[
          freeToolJsonLd(locale, { path, name: copy.title, description: copy.metaDescription }),
          faqJsonLd(copy.faqs),
          breadcrumbJsonLd(locale, SITE_NAME, { name: copy.navLabel, path })
        ]}
      />
      <div className={`container ${styles.page}`}>
        <header className={guideStyles.header}>
          <h1 className={`heading ${guideStyles.title}`}>{copy.title}</h1>
          <p className={guideStyles.answer}>{copy.answer}</p>
        </header>
        <DiacriticsChecker ui={copy.ui} />
        <div className={styles.body}>
          <GuideBody sections={copy.sections} />
        </div>
      </div>
      <FaqSection title={getGuidesUi(locale).faqTitle} faqs={copy.faqs} group="romanian-diacritics-faq" />
      <LinkList
        id="diacritics-related"
        title={copy.relatedTitle}
        links={[
          ...guides.map((id) => ({ href: localePath(locale, guidePath(id)), label: getGuide(id).copy[locale].navLabel })),
          { href: localePath(locale, featurePath('auto-captions')), label: features.pages['auto-captions'].navLabel }
        ]}
      />
      <FinalCta copy={getCopy(locale).home} registerHref={appLinks(locale).register} />
    </PageShell>
  )
}
