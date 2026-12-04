import { apiResourceQuery } from '@/hooks/use-api-resource'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { parseLocalDateKey } from './calendar-utils'
import styles from './post-composer.module.css'

type RecommendedTime = { date: string; time: string }

/** The moments when the chosen accounts' earlier posts did best; nothing without enough posts. */
export function RecommendedTimes({
  accountIds,
  timeZone,
  date,
  time,
  disabled,
  onSelect
}: {
  accountIds: string[]
  timeZone: string
  date: string
  time: string
  disabled: boolean
  onSelect: (choice: RecommendedTime) => void
}) {
  const t = useTranslations('contentCalendar.composer')
  const locale = useLocale()
  const params = new URLSearchParams({ accountIds: accountIds.toSorted().join(','), timeZone })
  const { data } = useQuery({
    ...apiResourceQuery<{ times: RecommendedTime[] }>(`/api/publishing/best-times?${params}`),
    enabled: accountIds.length > 0,
    staleTime: 60 * 60 * 1000,
    retry: false
  })
  if (!data?.times?.length) return null
  const day = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <div className={styles.recommended} role="group" aria-label={t('recommendedTimes')}>
      <span className={styles.label}>{t('recommendedTimes')}</span>
      <div>
        {data.times.map((choice) => {
          const localDate = parseLocalDateKey(choice.date)
          return (
            <button
              key={`${choice.date}-${choice.time}`}
              type="button"
              disabled={disabled}
              aria-pressed={choice.date === date && choice.time === time}
              onClick={() => onSelect(choice)}
            >
              {localDate ? day.format(localDate) : choice.date} · {choice.time}
            </button>
          )
        })}
      </div>
    </div>
  )
}
