import theme from '@/components/calendar/publishing-theme.module.css'
import ui from '@/components/shared/reference-ui.module.css'
import { Link } from '@/i18n/navigation'
import { useTranslations } from 'next-intl'
import styles from './clip-plan-required.module.css'

/** Replaces the pages that create or edit clips while the plan covers publishing only. */
export function ClipPlanRequired() {
  const t = useTranslations('nav')
  return (
    <div
      className={`${theme.surface} ${ui.tokens} dashboard-workspace ${styles.page}`}
      data-reference-surface=""
      data-clip-plan-required=""
    >
      <section className={styles.card}>
        <img src="/illustrations/plan-creator.webp" alt="" width={200} height={200} />
        <h1 className={ui.heading}>{t('clipPlanTitle')}</h1>
        <Link href="/dashboard/billing" className={`${ui.button} ${ui.primary} ${ui.focus}`}>
          {t('seeClipPlans')}
        </Link>
      </section>
    </div>
  )
}
