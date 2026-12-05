'use client'

import { Link, useRouter } from '@/i18n/navigation'
import { filmingHref, nextTake } from '@/lib/filming-day'
import { ChevronLeft, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ScriptStateCard } from '../script-state-card'
import shared from '../scripts-workspace.module.css'
import { useFilmingLabels } from '../use-filming-labels'
import { FilmingChecklist } from './filming-checklist'
import { FilmingScriptCard } from './filming-script-card'
import { FilmingScriptPicker } from './filming-script-picker'
import { FilmingTakeRow } from './filming-take-row'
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
  const labels = useFilmingLabels()
  const [pickerOpen, setPickerOpen] = useState(false)
  const next = nextTake(day.takes, (take) => day.takeState(take).status !== 'empty')
  const started = day.takes.some((take) => day.takeState(take).status !== 'empty')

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
            <FilmingChecklist scripts={day.scripts} />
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

          <div className={styles.positions}>
            {day.positions.map((position, index) => (
              <section key={position.key} className={`${shared.card} ${styles.position}`}>
                <h2>
                  {t('position', { number: index + 1 })} · {labels.shot(position.shot)}
                </h2>
                {position.takes.map((take) => (
                  <FilmingTakeRow
                    key={take.key}
                    take={take}
                    state={day.takeState(take)}
                    showScript={day.scripts.length > 1}
                    onOpen={() => onOpenScene(take.key)}
                  />
                ))}
              </section>
            ))}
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
