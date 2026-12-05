'use client'

import { LIGHT_PRESETS } from '@/lib/light-presets'
import { type ChecklistItem, filmingChecklist } from '@/lib/filming-checklist'
import type { ScriptRecord } from '@/lib/scripts-workspace'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import shared from '../scripts-workspace.module.css'
import styles from './filming-day.module.css'

const SECTIONS = ['gear', 'place', 'tips'] as const

/** Ticks are kept on this device for the same set of scripts. */
function storageKey(scripts: ScriptRecord[]) {
  return `sneepcut.filming-checklist.${scripts.map((script) => script.id).sort().join(',')}`
}

function savedTicks(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

function saveTicks(key: string, ticks: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ticks))
  } catch {
    /* Storage may be disabled; the ticks then last until the page closes. */
  }
}

/** What to prepare before the first take: gear, the place and the script's tips. */
export function FilmingChecklist({ scripts }: { scripts: ScriptRecord[] }) {
  const t = useTranslations('scriptGenerator.filmingDay.checklist')
  const key = storageKey(scripts)
  const items = useMemo(() => filmingChecklist(scripts, LIGHT_PRESETS), [scripts])
  const [ticks, setTicks] = useState(() => ({ key, ids: savedTicks(key) }))
  // Another set of scripts has its own ticks.
  const ticked = new Set(ticks.key === key ? ticks.ids : savedTicks(key))
  const done = items.filter((item) => ticked.has(item.id)).length

  function toggle(id: string) {
    const ids = ticked.has(id) ? [...ticked].filter((tick) => tick !== id) : [...ticked, id]
    setTicks({ key, ids })
    saveTicks(key, ids)
  }

  const label = (item: ChecklistItem) => ('text' in item ? item.text : t(`check.${item.check}`))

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
                <input
                  type="checkbox"
                  checked={ticked.has(item.id)}
                  onChange={() => toggle(item.id)}
                />
                <span>{label(item)}</span>
                {'blocking' in item && <em className={styles.checklistBlocking}>{t('blocking')}</em>}
              </label>
            ))}
          </fieldset>
        )
      })}
    </section>
  )
}
