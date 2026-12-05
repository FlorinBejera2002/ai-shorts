'use client'

import { LIGHT_PRESETS } from '@/lib/light-presets'
import { type ChecklistEstimate, type ChecklistItem, filmingChecklist } from '@/lib/filming-checklist'
import type { ScriptRecord } from '@/lib/scripts-workspace'
import { isOutdoorLocation } from '@/lib/shoot'
import { dayNeedsOf } from '@/lib/storage-estimate'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'
import shared from '../scripts-workspace.module.css'
import styles from './filming-day.module.css'

const SECTIONS = ['gear', 'place', 'tips'] as const

/** A planning figure next to its item: gigabytes of storage or minutes of battery. */
function EstimateText({ estimate }: { estimate: ChecklistEstimate }) {
  const t = useTranslations('scriptGenerator.filmingDay.checklist')
  const locale = useLocale()
  const text =
    estimate.kind === 'storage'
      ? t('estimate.storage', { gigabytes: estimate.gigabytes.toLocaleString(locale, { maximumFractionDigits: 1 }) })
      : t('estimate.battery', { minutes: estimate.minutes })
  return <em className={styles.checklistEstimate}>{text}</em>
}

/** What to prepare before the first take: gear, the place and the script's tips. */
export function FilmingChecklist({
  scripts,
  ticked,
  onToggle
}: {
  scripts: ScriptRecord[]
  ticked: ReadonlySet<string>
  onToggle: (id: string) => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay.checklist')
  const items = useMemo(
    () =>
      filmingChecklist(scripts, {
        presets: LIGHT_PRESETS,
        needs: dayNeedsOf(scripts.flatMap((script) => script.snapshot?.scenes ?? [])),
        isOutdoor: isOutdoorLocation
      }),
    [scripts]
  )
  const done = items.filter((item) => ticked.has(item.id)).length

  const label = (item: ChecklistItem) => {
    if ('text' in item) return item.text
    if ('hazard' in item) return t(`hazard.${item.hazard}`)
    return t(`check.${item.check}`)
  }

  return (
    <section className={`${shared.card} ${styles.checklist}`} data-filming-checklist="">
      <div className={styles.checklistHeading}>
        <h2>{t('title')}</h2>
        <span className={styles.checklistCount}>{t('count', { done, total: items.length })}</span>
      </div>
      {SECTIONS.map((section) => {
        const entries = items.filter((item) => item.section === section)
        if (entries.length === 0) return null
        return (
          <fieldset key={section} className={styles.checklistGroup} data-checklist-section={section}>
            <legend>{t(`section.${section}`)}</legend>
            {entries.map((item) => (
              <label key={item.id} className={styles.checklistItem}>
                <input type="checkbox" checked={ticked.has(item.id)} onChange={() => onToggle(item.id)} />
                <span>{label(item)}</span>
                {'estimate' in item && item.estimate && <EstimateText estimate={item.estimate} />}
                {'blocking' in item && <em className={styles.checklistBlocking}>{t('blocking')}</em>}
              </label>
            ))}
          </fieldset>
        )
      })}
    </section>
  )
}
