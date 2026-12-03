'use client'

import type { SiteCopy } from '@/content/copy/types'
import type { Locale } from '@/lib/i18n'
import { PUBLISHING_PLAN_IDS, type PlanCatalog } from '@/lib/plan-catalog'
import { PlanCard } from './plan-card'
import { useLivePlanCatalog } from './plan-price'
import styles from './pricing.module.css'

type PublishingPlansProps = {
  locale: Locale
  copy: SiteCopy['pricing']
  catalog: PlanCatalog | null
  ctaHref: string
}

/** Publishing-only plans; shown once their prices are in the catalog. */
export function PublishingPlans({ locale, copy, catalog, ctaHref }: PublishingPlansProps) {
  const live = useLivePlanCatalog(catalog)
  const plans = PUBLISHING_PLAN_IDS.filter((plan) => live?.[plan])
  if (plans.length === 0) return null
  return (
    <section className={styles.publishing} aria-labelledby="publishing-plans-title">
      <div className="container">
        <div className={styles.publishingHead}>
          <h2 id="publishing-plans-title" className={`heading ${styles.publishingTitle}`}>
            {copy.publishingTitle}
          </h2>
        </div>
        <div className={styles.publishingGrid}>
          {plans.map((plan) => (
            <PlanCard key={plan} plan={plan} locale={locale} copy={copy} catalog={catalog} ctaHref={ctaHref} />
          ))}
        </div>
      </div>
    </section>
  )
}
