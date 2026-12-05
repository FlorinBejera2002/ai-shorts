'use client'

import { Link, useRouter } from '@/i18n/navigation'
import { filmingHref, nextTake } from '@/lib/filming-day'
import { ChevronLeft, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ScriptStateCard } from '../script-state-card'
import shared from '../scripts-workspace.module.css'
import { FilmingAdr } from './filming-adr'
import { FilmingChecklist } from './filming-checklist'
import { FilmingDayPlan } from './filming-day-plan'
import { FilmingDaylight } from './filming-daylight'
import { FilmingFinishDay, FilmingReleases } from './filming-releases'
import { FilmingPositions } from './filming-positions'
import { FilmingScriptCard } from './filming-script-card'
import { FilmingScriptPicker } from './filming-script-picker'
import type { FilmingDay } from './use-filming-day'
import styles from './filming-day.module.css'

/** The scripts of the day and their scenes, grouped by camera position. */
export function FilmingOverview({
  day,
  scriptIds,
  onOpenScene
}: {
  day: FilmingDay
  scriptIds: string[]
  onOpenScene: (key: string) => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const router = useRouter()
  const [pickerOpen, setPickerOpen] = useState(false)
  const next = nextTake(day.takes, (take) => day.takeState(take).status !== 'empty')
  const started = day.takes.some((take) => day.takeState(take).status !== 'empty')
  // Legacy scripts without a filming plan have no date, so they show no sun.
  const planned = day.scripts.some((script) => Boolean(script.snapshot?.production))

  function chooseScripts(ids: string[]) {
    router.replace(filmingHref(ids))
  }

  return (
    <>
      <header className={styles.header}>
        <Link href="/dashboard/script-generator" className={styles.back} aria-label={t('back')}>
          <ChevronLeft aria-hidden="true" />
        </Link>
        <h1>{t('title')}</h1>
        {day.scripts.length > 0 && (
          <button type="button" className={styles.add} onClick={() => setPickerOpen(true)}>
            <Plus aria-hidden="true" />
            {t('addScript')}
          </button>
        )}
      </header>

      {day.scripts.length === 0 ? (
        <ScriptStateCard
          title={t('emptyTitle')}
          illustration={{ src: '/illustrations/library-empty.webp', alt: '' }}
        >
          <button
            type="button"
            className={shared.primaryButton}
            onClick={() => setPickerOpen(true)}
          >
            {t('chooseScripts')}
          </button>
        </ScriptStateCard>
      ) : (
        <div className={styles.overview}>
          <div className={styles.scripts}>
            {day.scripts.map((script) => (
              <FilmingScriptCard
                key={script.id}
                day={day}
                script={script}
                onRemove={
                  scriptIds.length > 1
                    ? () => chooseScripts(scriptIds.filter((id) => id !== script.id))
                    : undefined
                }
              />
            ))}
            {planned && <FilmingDaylight daylight={day.daylight} />}
            <FilmingChecklist scripts={day.scripts} ticked={day.ticked} onToggle={day.toggleTick} />
            <FilmingReleases day={day} />
            {planned && <FilmingFinishDay day={day} />}
            <FilmingAdr day={day} />
            {next && (
              <button
                type="button"
                className={`${shared.primaryButton} ${styles.start}`}
                onClick={() => onOpenScene(next.key)}
                data-filming-start=""
              >
                {t(started ? 'resume' : 'start')}
              </button>
            )}
          </div>

          <div className={styles.schedule}>
            {planned && <FilmingDayPlan day={day} />}
            <FilmingPositions day={day} onOpenScene={onOpenScene} />
          </div>
        </div>
      )}

      <FilmingScriptPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selected={scriptIds}
        onSelect={chooseScripts}
      />
    </>
  )
}
