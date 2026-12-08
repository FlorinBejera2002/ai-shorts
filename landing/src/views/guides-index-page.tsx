import styles from '@/components/guides/guides.module.css'
import { LinkList } from '@/components/guides/link-list'
import { FinalCta } from '@/components/home/final-cta'
import { JsonLd } from '@/components/seo/json-ld'
import { PageShell } from '@/components/site/page-shell'
import { getCopy } from '@/content/copy'
import { featurePath, getFeatureCopy, TOOL_PAGE_IDS } from '@/content/features'
import { getGuide, getGuidesUi, GUIDE_IDS, guidePath, GUIDES_PATH } from '@/content/guides'
import { FREE_TOOL_IDS, freeToolLabel, freeToolPath } from '@/content/tools/romanian-diacritics'
import { appLinks } from '@/lib/app-links'
import { localePath, type Locale } from '@/lib/i18n'
import { SITE_NAME } from '@/lib/site'
import { breadcrumbJsonLd } from '@/lib/structured-data'

export function GuidesIndexPage({ locale }: { locale: Locale }) {
  const ui = getGuidesUi(locale)
  const features = getFeatureCopy(locale)

  return (
    <PageShell locale={locale} path={GUIDES_PATH}>
      <JsonLd data={breadcrumbJsonLd(locale, SITE_NAME, { name: ui.indexTitle, path: GUIDES_PATH })} />
      <header className={`container ${styles.indexHeader}`}>
        <h1 className={`heading ${styles.title}`}>{ui.indexTitle}</h1>
        <p className={styles.answer}>{ui.indexLead}</p>
      </header>
      <LinkList
        id="all-guides"
        title={ui.indexTitle}
        hideTitle
        links={GUIDE_IDS.map((id) => ({ href: localePath(locale, guidePath(id)), label: getGuide(id).copy[locale].title }))}
      />
      <LinkList
        id="guides-tools"
        title={ui.relatedTools}
        links={[
          ...TOOL_PAGE_IDS.map((id) => ({ href: localePath(locale, featurePath(id)), label: features.pages[id].navLabel })),
          ...FREE_TOOL_IDS.map((id) => ({ href: localePath(locale, freeToolPath(id)), label: freeToolLabel(locale, id) }))
        ]}
      />
      <FinalCta copy={getCopy(locale).home} registerHref={appLinks(locale).register} />
    </PageShell>
  )
}
