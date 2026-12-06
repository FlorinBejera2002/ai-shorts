'use client'

import { ChevronDown } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { SHOOT_CATALOG, type Production, type Sky, type TimeOfDay, isOutdoorLocation } from '@/lib/shoot'
import { ScriptChoiceChips } from '../script-choice-chips'
import styles from '../script-brief.module.css'
import { ShootPublicChecklist } from './shoot-public-checklist'
import { ShootDayFields } from './shoot-day'
import { ShootLocations } from './shoot-locations'
import { ShootTeamFields } from './shoot-team'

/** Where, when and with what the script is filmed. One collapsible section keeps the brief short. */
export function ShootBrief({
  production,
  onChange
}: {
  production: Production
  onChange: (patch: Partial<Production>) => void
}) {
  const t = useTranslations('scriptGenerator.shootBrief')
  const [expanded, setExpanded] = useState(false)
  const fieldsId = useId()
  const timeOptions = SHOOT_CATALOG.timesOfDay.map((time) => ({ value: time, label: t(`time.${time}`) }))
  const skyOptions = SHOOT_CATALOG.sky.map((sky) => ({ value: sky, label: t(`sky.${sky}`) }))
  // Light outdoors depends on the sky, so the sky is chosen whenever a place is outdoors.
  const hasOutdoorLocation = production.locations.some(isOutdoorLocation)
  const hasPublicLocation = production.locations.some((location) => location.public)

  return (
    <section className={styles.shootSection} data-shoot-brief="">
      <button
        type="button"
        className={styles.sectionToggle}
        aria-expanded={expanded}
        aria-controls={expanded ? fieldsId : undefined}
        onClick={() => setExpanded(!expanded)}
      >
        <span>{t('title')}</span>
        <ChevronDown aria-hidden="true" className={styles.sectionToggleIcon} />
      </button>
      {expanded && (
        <div id={fieldsId} className={styles.fields}>
          <ShootDayFields production={production} onChange={onChange} />
          <ScriptChoiceChips
            id="shoot-time"
            label={t('timeLabel')}
            options={timeOptions}
            value={production.time_of_day}
            onValueChange={(time) => onChange({ time_of_day: time as TimeOfDay })}
          />
          {hasOutdoorLocation && (
            <ScriptChoiceChips
              id="shoot-sky"
              label={t('skyLabel')}
              options={skyOptions}
              value={production.sky}
              onValueChange={(sky) => onChange({ sky: sky as Sky })}
            />
          )}
          <ShootLocations
            locations={production.locations}
            onChange={(locations) => onChange({ locations })}
          />
          {hasPublicLocation && <ShootPublicChecklist minor={production.talent_minor} />}
          <ShootTeamFields production={production} onChange={onChange} />
        </div>
      )}
    </section>
  )
}
