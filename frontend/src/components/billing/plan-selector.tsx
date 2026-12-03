'use client'

import { PlatformBrandIcon } from '@/components/publishing/platform-brand-icon'
import { PUBLISHING_PROVIDER_CATALOG } from '@/lib/publishing'
import {
  CLIP_PLAN_IDS,
  PAID_BILLING_PLAN_IDS,
  PUBLISHING_PLAN_IDS,
  PUBLISHING_PLAN_PROJECTS,
  canStartPlanCheckout,
  isPaidBillingPlanId,
  isPublishingPlanId,
  planUsageMultiple,
  type BillingLocale,
  type BillingPlanId
} from '@/lib/billing'
import type { PlanCatalog } from '@/types/api'
import { Check, Folder, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { formatBillingPrice } from './billing-format'
import { HostedBillingButton } from './hosted-billing-button'
import ui from './billing-ui.module.css'
import styles from './plan-selector.module.css'

type PlanSelectorProps = {
  currentPlan: BillingPlanId
  /** With a live subscription, plan changes are confirmed in the billing portal. */
  changesInPortal: boolean
  planCatalog: PlanCatalog | undefined
  locale: BillingLocale
  onCancel: () => void
}

type PlanCardProps = {
  plan: BillingPlanId
  price: string | null
  current: boolean
  checked: boolean
  disabled: boolean
  onSelect: (plan: BillingPlanId) => void
}

/** One row per included project, each with the four networks it can connect. */
function PlanProjects({ count, open }: { count: number; open: boolean }) {
  return (
    <span className={styles.projects} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={styles.projectRow}>
          <Folder />
          <span className={styles.projectNetworks}>
            {PUBLISHING_PROVIDER_CATALOG.map(({ id }) => (
              <PlatformBrandIcon key={id} provider={id} className={styles.projectNetwork} />
            ))}
          </span>
          {open && index === count - 1 && <Plus className={styles.projectMore} />}
        </span>
      ))}
    </span>
  )
}

function planTier(plan: BillingPlanId, t: ReturnType<typeof useTranslations<'billing'>>) {
  if (plan === 'free') return t('canvas.trialUsage')
  if (isPublishingPlanId(plan)) return t(`publishing.projects.${plan}`, { count: PUBLISHING_PLAN_PROJECTS[plan] })
  const multiple = planUsageMultiple(plan)
  return multiple > 1 ? t('canvas.usageMultiple', { count: multiple }) : t('canvas.standardUsage')
}

function PlanCard({ plan, price, current, checked, disabled, onSelect }: PlanCardProps) {
  const t = useTranslations('billing')
  const tier = planTier(plan, t)
  return (
    <label
      className={styles.plan}
      data-billing-plan={plan}
      data-selected={checked}
      data-disabled={disabled && !current}
    >
      <input
        type="radio"
        name="billing-plan"
        value={plan}
        className={styles.input}
        aria-label={t(plan)}
        checked={checked}
        disabled={disabled}
        onChange={() => onSelect(plan)}
      />
      <span className={styles.radio} aria-hidden="true" />
      <span className={styles.nameRow}>
        <b className={`${ui.heading} ${styles.name}`}>{t(plan)}</b>
        {current && (
          <span className={ui.badge} data-tone="neutral">
            {t('currentPlan')}
          </span>
        )}
      </span>
      {isPublishingPlanId(plan) ? (
        <PlanProjects count={PUBLISHING_PLAN_PROJECTS[plan]} open={plan === 'publish_5'} />
      ) : (
        <img className={styles.art} src={`/illustrations/plan-${plan}.webp`} alt="" width={168} height={168} />
      )}
      <span className={styles.pricing}>
        <b className={styles.price}>
          {plan === 'free' ? t('canvas.noCost') : price ? t('canvas.priceMonth', { price }) : t('unavailable')}
        </b>
        <span className={ui.muted}>{tier}</span>
      </span>
      <ul className={styles.features}>
        {(t.raw(`canvas.features.${plan}`) as string[]).map((feature) => (
          <li key={feature}>
            <Check aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </label>
  )
}

/** The next plan of the same kind, then any higher plan. */
function defaultSelection(currentPlan: BillingPlanId, eligible: (plan: BillingPlanId) => boolean) {
  const higher = PAID_BILLING_PLAN_IDS.filter((plan) => canStartPlanCheckout(currentPlan, plan) && eligible(plan))
  return higher.find((plan) => isPublishingPlanId(plan) === isPublishingPlanId(currentPlan)) ?? higher[0] ?? null
}

/** "Schimbă planul": choose a plan, then continue in Stripe Checkout or the billing portal. */
export function PlanSelector({ currentPlan, changesInPortal, planCatalog, locale, onCancel }: PlanSelectorProps) {
  const t = useTranslations('billing')
  const eligible = (plan: BillingPlanId) =>
    plan !== currentPlan &&
    (changesInPortal || (isPaidBillingPlanId(plan) && canStartPlanCheckout(currentPlan, plan))) &&
    (plan === 'free' || Boolean(planCatalog?.[plan]))
  const [choice, setChoice] = useState<BillingPlanId | null>(null)
  const selected = choice !== null && eligible(choice) ? choice : defaultSelection(currentPlan, eligible)
  const continueLabel = t('sectionDesign.continueInBilling')
  // Publishing plans appear once their prices are configured.
  const publishingOffered = isPublishingPlanId(currentPlan) || PUBLISHING_PLAN_IDS.some((plan) => planCatalog?.[plan])
  const card = (plan: BillingPlanId) => {
    const price = isPaidBillingPlanId(plan) ? planCatalog?.[plan] : undefined
    return (
      <PlanCard
        key={plan}
        plan={plan}
        price={price ? formatBillingPrice(price, locale) : null}
        current={plan === currentPlan}
        checked={selected === plan}
        disabled={!eligible(plan)}
        onSelect={setChoice}
      />
    )
  }
  return (
    <div className={styles.selector} data-billing-plans="">
      <fieldset className={styles.fieldset}>
        <legend className={ui.muted}>{t('sectionDesign.monthlyBilling')}</legend>
        {publishingOffered && <h2 className={`${ui.heading} ${styles.groupTitle}`}>{t('publishing.clipPlans')}</h2>}
        <div className={styles.grid}>{CLIP_PLAN_IDS.map(card)}</div>
        {publishingOffered && (
          <>
            <h2 className={`${ui.heading} ${styles.groupTitle}`}>{t('publishing.publishingPlans')}</h2>
            <div className={styles.grid} data-publishing-plans="">
              {PUBLISHING_PLAN_IDS.map(card)}
            </div>
          </>
        )}
      </fieldset>
      <div className={styles.footer} data-billing-continue="">
        <span className={`${ui.muted} ${styles.note}`}>
          {t(changesInPortal ? 'sectionDesign.portalConfirmation' : 'sectionDesign.checkoutConfirmation')}
        </span>
        <button type="button" className={`${ui.button} ${ui.secondary} ${styles.cancel}`} onClick={onCancel}>
          {t('sectionDesign.cancel')}
        </button>
        <HostedBillingButton
          key={selected ?? 'none'}
          locale={locale}
          planId={!changesInPortal && isPaidBillingPlanId(selected) ? selected : undefined}
          label={continueLabel}
          loadingLabel={t(changesInPortal ? 'openingPortal' : 'openingCheckout')}
          errorLabel={t(changesInPortal ? 'portalError' : 'checkoutError')}
          variant="primary"
          iconPosition="end"
          disabled={selected === null}
          className={styles.continue}
        />
      </div>
    </div>
  )
}
