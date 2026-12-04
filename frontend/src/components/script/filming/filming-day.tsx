'use client'

import { useKeepAwake } from '@/hooks/use-keep-awake'
import { useLeaveGuard } from '@/hooks/use-leave-guard'
import { useRouter } from '@/i18n/navigation'
import { type FilmingTake, filmingHref, nextTake } from '@/lib/filming-day'
import { useTranslations } from 'next-intl'
import { useEffect } from 'react'
import { ScriptSheet } from '../script-sheet'
import { ScriptStateCard, ScriptStateSkeleton } from '../script-state-card'
import shared from '../scripts-workspace.module.css'
import { FilmingOverview } from './filming-overview'
import { FilmingScene } from './filming-scene'
import { useFilmingDay } from './use-filming-day'
import styles from './filming-day.module.css'

const outlineButton = `${shared.secondaryButton} ${styles.outlineButton}`

/** Films the scenes of the chosen scripts, one per screen. The address holds the place. */
export function FilmingDayView({
  scriptIds,
  sceneKey
}: {
  scriptIds: string[]
  sceneKey: string | null
}) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const router = useRouter()
  const day = useFilmingDay(scriptIds)
  const guard = useLeaveGuard(day.unsaved)
  useKeepAwake(day.busy)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [sceneKey])

  const take = day.takes.find((item) => item.key === sceneKey)

  function openScene(key?: string) {
    router.push(filmingHref(scriptIds, key))
  }
  function openNext(current: FilmingTake) {
    const filmed = (item: FilmingTake) => day.takeState(item).status !== 'empty'
    openScene(nextTake(day.takes, filmed, current.key)?.key)
  }

  function content() {
    if (day.failed) {
      return (
        <ScriptStateCard
          role="alert"
          tone="danger"
          title={t('loadError')}
          illustration={{ src: '/illustrations/load-error.webp', alt: '' }}
        >
          <button type="button" className={shared.darkButton} onClick={day.reload}>
            {t('retry')}
          </button>
        </ScriptStateCard>
      )
    }
    if (day.loading) {
      return (
        <ScriptStateCard busy role="status" title={t('title')}>
          <ScriptStateSkeleton />
        </ScriptStateCard>
      )
    }
    if (take) {
      return (
        <FilmingScene
          key={take.key}
          day={day}
          take={take}
          onBack={() => openScene()}
          onNext={() => openNext(take)}
        />
      )
    }
    return <FilmingOverview day={day} scriptIds={scriptIds} onOpenScene={openScene} />
  }

  return (
    <div className={styles.day} data-filming-day="">
      {content()}
      <ScriptSheet
        open={guard.leaving}
        onOpenChange={(open) => !open && guard.stay()}
        title={t('leaveTitle')}
        className={styles.panel}
      >
        <div className={styles.panelActions}>
          <button type="button" className={shared.primaryButton} onClick={guard.stay}>
            {t('stay')}
          </button>
          <button type="button" className={outlineButton} onClick={guard.leave}>
            {t('leave')}
          </button>
        </div>
      </ScriptSheet>
    </div>
  )
}
