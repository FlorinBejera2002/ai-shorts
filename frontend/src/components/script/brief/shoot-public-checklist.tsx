'use client'

import { useTranslations } from 'next-intl'
import { useId } from 'react'
import styles from '../script-brief.module.css'

/** Titles only: the checks a public location adds before the day. */
const PUBLIC_CHECKS = ['permission', 'consent'] as const
const MINOR_CHECK = 'guardian'

export function ShootPublicChecklist({ minor }: { minor: boolean }) {
  const t = useTranslations('scriptGenerator.shootBrief')
  const headingId = useId()
  const checks = minor ? [...PUBLIC_CHECKS, MINOR_CHECK] : PUBLIC_CHECKS

  return (
    <section className={styles.chipField} aria-labelledby={headingId} data-shoot-public-checklist="">
      <span id={headingId} className={styles.groupLabel}>
        {t('publicChecklistLabel')}
      </span>
      <ul className={styles.titleList}>
        {checks.map((check) => (
          <li key={check}>{t(`publicChecklist.${check}`)}</li>
        ))}
      </ul>
    </section>
  )
}
