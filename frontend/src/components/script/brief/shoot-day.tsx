'use client'

import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { type CityId, type Production, SHOOT_CATALOG } from '@/lib/shoot'
import shared from '../scripts-workspace.module.css'

/** The filming date and city. The date sets the sun's windows on the filming day. */
export function ShootDayFields({
  production,
  onChange
}: {
  production: Production
  onChange: (patch: Partial<Production>) => void
}) {
  const t = useTranslations('scriptGenerator.shootBrief')
  const dateId = useId()
  const cityId = useId()

  return (
    <>
      <div className={shared.field}>
        <label htmlFor={dateId}>{t('dateLabel')}</label>
        <input
          id={dateId}
          type="date"
          className={shared.control}
          value={production.date}
          onChange={(event) => onChange({ date: event.target.value })}
        />
      </div>
      <div className={shared.field}>
        <label htmlFor={cityId}>{t('cityLabel')}</label>
        <select
          id={cityId}
          className={shared.control}
          value={production.city_id}
          onChange={(event) => onChange({ city_id: event.target.value as CityId })}
        >
          {SHOOT_CATALOG.cities.map((city) => (
            <option key={city.id} value={city.id}>
              {t(`city.${city.id}`)}
            </option>
          ))}
        </select>
      </div>
    </>
  )
}
