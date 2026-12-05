'use client'

import type { ReleaseRequirement } from '@/lib/release-tracker'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import shared from '../scripts-workspace.module.css'
import type { FilmingDay } from './use-filming-day'
import styles from './filming-day.module.css'
import { outlineButtonClass } from './filming-buttons'

/** The name of a release as the person reads it: whose consent, or which place's permit. */
function useReleaseLabel(day: FilmingDay) {
  const t = useTranslations('scriptGenerator.filmingDay.releases')
  return (requirement: ReleaseRequirement): string => {
    if (requirement.kind === 'identifiable_people') {
      const scene = day.takes.find((take) => take.key === requirement.sceneKeys[0])
      return t('people', { scene: (scene?.order ?? 0) + 1 })
    }
    if (requirement.kind === 'guardian') return t('guardian')
    return t('permit', { place: day.locationNames.get(requirement.locationId ?? '') ?? '' })
  }
}

/** The releases the filmed scenes need, each as a tick. Nothing is shown when the day needs none. */
export function FilmingReleases({ day }: { day: FilmingDay }) {
  const t = useTranslations('scriptGenerator.filmingDay.releases')
  const label = useReleaseLabel(day)
  const missingIds = new Set(day.missingReleases.map((requirement) => requirement.id))
  if (day.releases.requirements.length === 0) return null

  return (
    <section className={`${shared.card} ${styles.checklist}`} data-filming-releases="">
      <h2 className={styles.cardTitle}>{t('title')}</h2>
      {day.releases.requirements.map((requirement) => {
        const signed = !missingIds.has(requirement.id)
        return (
          <div key={requirement.id} className={styles.releaseRow} data-filming-release={requirement.kind}>
            {requirement.kind === 'identifiable_people' && (
              <p className={styles.releaseWarning}>{t('peopleWarning')}</p>
            )}
            {requirement.kind === 'guardian' && requirement.blockedSceneKeys.length > 0 && (
              <p className={styles.releaseWarning}>{t('guardianBlocked')}</p>
            )}
            <label className={styles.checklistItem}>
              <input
                type="checkbox"
                checked={signed}
                disabled={requirement.status === 'signed'}
                onChange={() => day.toggleRelease(requirement.id)}
              />
              <span>{label(requirement)}</span>
            </label>
          </div>
        )
      })}
    </section>
  )
}

/** Marks the day finished once no release is missing; otherwise names what is missing. */
export function FilmingFinishDay({ day }: { day: FilmingDay }) {
  const t = useTranslations('scriptGenerator.filmingDay.releases')
  const label = useReleaseLabel(day)
  const missingId = useId()
  const missing = day.missingReleases.map(label)

  if (day.finished && missing.length === 0) {
    return (
      <div className={styles.finishRow} data-filming-finished="">
        <span className={styles.finishedMark}>{t('finished')}</span>
        <button type="button" className={outlineButtonClass} onClick={() => day.setFinished(false)}>
          {t('reopen')}
        </button>
      </div>
    )
  }

  return (
    <div className={styles.finishRow}>
      <button
        type="button"
        className={shared.primaryButton}
        disabled={missing.length > 0}
        aria-describedby={missing.length > 0 ? missingId : undefined}
        onClick={() => day.setFinished(true)}
        data-filming-finish=""
      >
        {t('mark')}
      </button>
      {missing.length > 0 && (
        <p id={missingId} className={styles.missing} data-filming-missing="">
          {t('missing', { items: missing.join(', ') })}
        </p>
      )}
    </div>
  )
}
