'use client'

import type { Daylight } from '@/lib/filming-schedule'
import { type DaylightEvent, daylightEvents } from '@/lib/daylight-events'
import { formatLocalTime } from '@/lib/sun-position'
import { useTranslations } from 'next-intl'
import styles from './filming-day.module.css'

/** The sun's windows on the filming day, as titles: sunrise, golden and blue hours, sunset and night. */
export function FilmingDaylight({ daylight }: { daylight: Daylight | null }) {
  const t = useTranslations('scriptGenerator.filmingDay.light')

  if (!daylight) return <p className={styles.daylightEmpty}>{t('noDate')}</p>

  const zone = daylight.location.timeZone
  const titleOf = (event: DaylightEvent) => {
    const at = formatLocalTime(event.start, zone)
    if (event.kind === 'sunrise') return t('sunrise', { time: at })
    if (event.kind === 'sunset') return t('sunset', { time: at })
    const range = { from: at, to: formatLocalTime(event.end ?? event.start, zone) }
    return t(event.kind, range)
  }
  const events = daylightEvents(daylight.sun)

  return (
    <ul className={styles.daylight} aria-label={t('label')} data-filming-daylight="">
      {events.map((event) => (
        <li key={`${event.kind}-${event.start.getTime()}`} className={styles.daylightItem}>
          {titleOf(event)}
        </li>
      ))}
    </ul>
  )
}
