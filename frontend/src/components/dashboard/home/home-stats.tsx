'use client'

import type { ActivityDay } from '@/lib/dashboard-activity'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { lastSevenDays } from './home-activity'
import styles from './home.module.css'

const BAR_HEIGHT = 64

interface HomeStatsProps {
  clipCount: number
  jobCount: number
  durationMinutes: number
  activity: ActivityDay[]
}

/** "Ultimele 7 zile": the week's clip total and bars, with the all-time totals underneath. */
export function HomeStats({ clipCount, jobCount, durationMinutes, activity }: HomeStatsProps) {
  const t = useTranslations('dashboard.home.stats')
  const locale = useLocale()
  const days = lastSevenDays(activity)
  const weekTotal = days.reduce((sum, day) => sum + day.clips, 0)
  const max = Math.max(1, ...days.map((day) => day.clips))
  const { weekday, number } = useMemo(
    () => ({
      weekday: new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }),
      number: new Intl.NumberFormat(locale)
    }),
    [locale]
  )
  const metrics = [
    { id: 'clips', label: t('clips'), value: clipCount },
    { id: 'projects', label: t('projects'), value: jobCount },
    { id: 'minutes', label: t('video'), value: durationMinutes, unit: t('minutes') }
  ]

  return (
    <section className={`${styles.card} ${styles.panel}`} aria-labelledby="home-stats-title" data-home-stats="">
      <h2 id="home-stats-title" className={styles.sectionTitle}>{t('lastSevenDays')}</h2>
      <span className={styles.weekTotal}>
        <strong>{number.format(weekTotal)}</strong>
        <span>{t('weekUnit', { count: weekTotal })}</span>
      </span>
      <div className={styles.bars} role="img" aria-label={t('chartLabel', { count: weekTotal })}>
        {days.map((day) => (
          <span key={day.date.toISOString()} className={styles.bar} data-today={day.today ? '' : undefined}>
            <span className={styles.barFill} style={{ height: Math.max(6, Math.round((day.clips / max) * BAR_HEIGHT)) }} />
            <span className={styles.barLabel}>{weekday.format(day.date)}</span>
          </span>
        ))}
      </div>
      <div className={styles.metrics} aria-label={t('label')}>
        {metrics.map(({ id, label, value, unit }) => (
          <span key={id} className={styles.metric} data-home-stat={id}>
            <span className={styles.metricLabel}>{label}</span>
            <span className={styles.metricValue}>
              <strong>{number.format(value)}</strong>
              {unit && <span>{unit}</span>}
            </span>
          </span>
        ))}
      </div>
    </section>
  )
}
