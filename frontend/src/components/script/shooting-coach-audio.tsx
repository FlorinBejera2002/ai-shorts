'use client'

import { type AudioStatusBand, audioSituationOf, audioStatusOf } from '@/lib/audio-status'
import type { Production } from '@/lib/shoot'
import { useTranslations } from 'next-intl'
import type { CoachScene } from './shooting-coach'
import styles from './shooting-coach.module.css'
import { cleanDialogue } from './shooting-coach-utils'

/** The sound band of a scene with a shoot plan; legacy scenes have none. */
function audioBandOf(scene: CoachScene, production: Production | undefined, indoor: boolean): AudioStatusBand | null {
  if (!scene.shoot) return null
  return audioStatusOf(
    audioSituationOf({
      shoot: scene.shoot,
      production,
      dialogue: cleanDialogue(scene.dialogue).length > 0,
      outdoor: !indoor
    })
  )
}

/** The sound status and the short reasons for it, shown for a scene with a shoot plan. */
export function ShootingCoachAudio({
  scene,
  production,
  indoor
}: {
  scene: CoachScene
  production: Production | undefined
  indoor: boolean
}) {
  const band = audioBandOf(scene, production, indoor)
  const t = useTranslations('scriptGenerator.coach.audio')
  const tStatus = useTranslations('scriptGenerator.coach.audio.status')
  const tReason = useTranslations('scriptGenerator.coach.audio.reason')
  if (!band) return null
  return (
    <div className={styles.audio} data-coach-audio={band.status}>
      <p className={styles.audioStatus}>
        <span className={styles.audioDot} data-status={band.status} aria-hidden="true" />
        <span>{t('title')}</span>
        <strong>{tStatus(band.status)}</strong>
      </p>
      {band.reasons.length > 0 ? (
        <ul className={styles.lightTags} aria-label={t('title')}>
          {band.reasons.map((reason) => (
            <li key={reason} className={styles.lightTag}>
              {tReason(reason)}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
