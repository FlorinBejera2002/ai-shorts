'use client'

import { type SunRelationOverride } from '@/lib/coach-environment'
import { type CoachWindowTitle, coachWindowTitle } from '@/lib/coach-light-window'
import { sunWindowKindOf } from '@/lib/filming-day'
import { SHOOT_CATALOG, type TimeOfDay } from '@/lib/shoot'
import { formatLocalTime } from '@/lib/sun-position'
import { useTranslations } from 'next-intl'
import { ScriptChoiceChips } from './script-choice-chips'
import styles from './shooting-coach.module.css'
import type { CoachLight } from './use-coach-light'

const SUN_CHOICES = ['auto', 'front', 'side', 'back'] as const
type SunChoice = (typeof SUN_CHOICES)[number]

/** The coach's light controls: time of day, sun, exposure warnings and the kit for the scene. */
export function ShootingCoachLight({ light }: { light: CoachLight }) {
  const t = useTranslations('scriptGenerator.coach.light')
  const tTime = useTranslations('scriptGenerator.shootBrief.time')
  const tSunChoice = useTranslations('scriptGenerator.coach.light.sunChoice')
  const tIndicator = useTranslations('scriptGenerator.coach.light.indicator')
  const tKit = useTranslations('scriptGenerator.filmingDay.checklist.check')
  const environment = light.environment
  const timeOptions = SHOOT_CATALOG.timesOfDay.map((value) => ({ value, label: tTime(value) }))
  const sunOptions = SUN_CHOICES.map((value) => ({ value, label: tSunChoice(value) }))
  const title = coachWindowTitle(light.check, sunWindowKindOf(light.timeOfDay))

  return (
    <div className={styles.light} data-coach-light="">
      <ScriptChoiceChips
        id="coach-light-time"
        label={t('time')}
        options={timeOptions}
        value={light.timeOfDay}
        onValueChange={(value) => light.setTimeOfDay(value as TimeOfDay)}
      />
      <p className={styles.lightTitle} data-coach-window="">
        <WindowTitleText title={title} timeZone={light.timeZone} />
      </p>
      {environment && !environment.indoor && environment.sun.relation !== 'not_visible' ? (
        <ScriptChoiceChips
          id="coach-light-sun"
          label={t('sun')}
          options={sunOptions}
          value={light.sunOverride ?? 'auto'}
          onValueChange={(value) => light.setSunOverride(sunOverrideOf(value as SunChoice))}
        />
      ) : null}
      {environment ? (
        <LightTags
          label={t('warnings')}
          titles={environment.indicators.map((indicator) => tIndicator(indicator))}
        />
      ) : null}
      {environment ? (
        <LightTags label={t('kit')} titles={environment.kit.map((item) => tKit(item))} />
      ) : null}
    </div>
  )
}

/** The window's hours in the city's time zone, or the reason there is no window. */
function WindowTitleText({ title, timeZone }: { title: CoachWindowTitle; timeZone: string | undefined }) {
  const t = useTranslations('scriptGenerator.coach.light')
  const tWindow = useTranslations('scriptGenerator.filmingDay.light')
  if (title.status === 'none') return null
  if (title.status === 'no_date') return tWindow('noDate')
  if (title.status === 'missing') return t('noWindow')
  const range = {
    from: formatLocalTime(title.start, timeZone ?? 'UTC'),
    to: formatLocalTime(title.end, timeZone ?? 'UTC')
  }
  const hours = tWindow(title.kind, range)
  return title.steady ? hours : `${hours} · ${tWindow('unsteady')}`
}

function LightTags({ label, titles }: { label: string; titles: string[] }) {
  if (titles.length === 0) return null
  return (
    <ul className={styles.lightTags} aria-label={label}>
      {titles.map((title) => (
        <li key={title} className={styles.lightTag}>
          {title}
        </li>
      ))}
    </ul>
  )
}

function sunOverrideOf(choice: SunChoice): SunRelationOverride | undefined {
  return choice === 'auto' ? undefined : choice
}
