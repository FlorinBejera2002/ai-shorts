import { GuideBody, GuideFacts, GuideSources } from '@/components/guides/guide-article'
import styles from '@/components/guides/guides.module.css'
import { LinkList } from '@/components/guides/link-list'
import { FinalCta } from '@/components/home/final-cta'
import { JsonLd } from '@/components/seo/json-ld'
import { FaqSection } from '@/components/shared/faq-section'
import { PageShell } from '@/components/site/page-shell'
import { getCopy } from '@/content/copy'
import { featurePath, getFeatureCopy } from '@/content/features'
import { getGuide, getGuidesUi, guidePath, GUIDES_PATH, type GuideId } from '@/content/guides'
import { freeToolLabel, freeToolPath } from '@/content/tools/romanian-diacritics'
import { appLinks } from '@/lib/app-links'
import { languageTags, localePath, type Locale } from '@/lib/i18n'
import { SITE_NAME } from '@/lib/site'
import { articleJsonLd, breadcrumbJsonLd, faqJsonLd } from '@/lib/structured-data'

type GuidePageProps = { locale: Locale; id: GuideId }

function formatDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(languageTags[locale], { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date))
}

export function GuidePage({ locale, id }: GuidePageProps) {
  const guide = getGuide(id)
  const copy = guide.copy[locale]
  const ui = getGuidesUi(locale)
  const site = getCopy(locale)
  const features = getFeatureCopy(locale)
  const path = guidePath(id)

  return (
    <PageShell locale={locale} path={path}>
      <JsonLd
        data={[
          articleJsonLd(locale, {
            path,
            title: copy.title,
            description: copy.metaDescription,
            published: guide.published,
            updated: guide.updated
          }),
          faqJsonLd(copy.faqs),
          breadcrumbJsonLd(locale, SITE_NAME, { name: ui.indexTitle, path: GUIDES_PATH }, { name: copy.navLabel, path })
        ]}
      />
      <article className={`container ${styles.article}`}>
        <header className={styles.header}>
          <nav className={`muted ${styles.breadcrumb}`} aria-label={ui.indexTitle}>
            <a href={localePath(locale, GUIDES_PATH)}>{ui.indexTitle}</a>
          </nav>
          <h1 className={`heading ${styles.title}`}>{copy.title}</h1>
          <p className={styles.answer}>{copy.answer}</p>
          <span className={`muted ${styles.updated}`}>
            {ui.updated} <time dateTime={guide.updated}>{formatDate(guide.updated, locale)}</time>
          </span>
        </header>
        {copy.table ? <GuideFacts table={copy.table} /> : null}
        <GuideBody sections={copy.sections} />
        <GuideSources title={ui.sources} sources={guide.sources} />
      </article>
      <FaqSection title={ui.faqTitle} faqs={copy.faqs} group={`${id}-faq`} />
      <LinkList
        id="guide-tools"
        title={ui.relatedTools}
        links={[
          ...(guide.freeTools ?? []).map((tool) => ({ href: localePath(locale, freeToolPath(tool)), label: freeToolLabel(locale, tool) })),
          ...guide.tools.map((tool) => ({ href: localePath(locale, featurePath(tool)), label: features.pages[tool].navLabel }))
        ]}
      />
      <LinkList
        id="guide-related"
        title={ui.relatedGuides}
        links={guide.related.map((other) => ({ href: localePath(locale, guidePath(other)), label: getGuide(other).copy[locale].navLabel }))}
      />
      <FinalCta copy={site.home} registerHref={appLinks(locale).register} />
    </PageShell>
  )
}
