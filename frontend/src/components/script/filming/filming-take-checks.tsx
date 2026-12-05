'use client'

import type { FilmingTake } from '@/lib/filming-day'
import { checkTake, expectsSpeechOf, recordedTakeOf } from '@/lib/take-checks'
import { useTranslations } from 'next-intl'
import { cleanDialogue } from '../shooting-coach-utils'
import { outlineButtonClass } from './filming-buttons'
import { useTakeChecks } from './use-take-checks'
import styles from './filming-day.module.css'

/**
 * Checks an uploaded take against its scene and lists each check as a title. A failed
 * check offers "Refă filmarea", which opens the camera or the file again for this scene.
 */
export function FilmingTakeChecks({
  take,
  file,
  onRetake
}: {
  take: FilmingTake
  file: File
  onRetake: () => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay.takeChecks')
  const measured = useTakeChecks(file, take.scene)

  if (measured.status === 'loading' || measured.status === 'idle') {
    return <p className={styles.checkNote}>{t('checking')}</p>
  }
  if (measured.status === 'error' || !measured.facts) {
    return (
      <div className={styles.takeChecks} data-filming-take-checks="unreadable">
        <p className={styles.checkNote}>{t('unreadable')}</p>
        <button type="button" className={outlineButtonClass} onClick={onRetake} data-filming-retake="">
          {t('retake')}
        </button>
      </div>
    )
  }

  const result = checkTake(recordedTakeOf(measured.facts), {
    durationS: measured.facts.expectedDurationSeconds,
    format: take.setup.format,
    expectsSpeech: expectsSpeechOf(take.scene.shoot?.audio.capture, cleanDialogue(take.scene.dialogue) !== '')
  })

  return (
    <div className={styles.takeChecks} data-filming-take-checks="">
      <ul className={styles.checkList}>
        {result.checks.map((check) => (
          <li key={check.id} className={styles.checkItem} data-check-id={check.id} data-check-status={check.status}>
            <span>
              {check.id === 'orientation' ? t('check.orientation', { format: take.setup.format }) : t(`check.${check.id}`)}
            </span>
            <em>{t(`status.${check.status}`)}</em>
          </li>
        ))}
      </ul>
      {result.retake && (
        <button type="button" className={outlineButtonClass} onClick={onRetake} data-filming-retake="">
          {t('retake')}
        </button>
      )}
    </div>
  )
}
