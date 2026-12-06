'use client'

import type { SceneMotion } from '@/lib/scene-motion'
import shared from '../scripts-workspace.module.css'
import { MotionStepList } from '../motion-steps'
import { MotionSummary } from '../motion-summary'
import { useMotionLabels } from '../use-motion-labels'
import styles from './filming-day.module.css'

/**
 * The set-up card of a take: rig, steps, lens and length, a rehearsal note, and the
 * static backup take on the same scene and lens. A move the rig cannot make shows its reason.
 */
export function FilmingMotionCard({ sceneMotion, lens }: { sceneMotion: SceneMotion; lens: string }) {
  const labels = useMotionLabels()
  const { motion, steps, reason, seconds } = sceneMotion
  const backupPreset = labels.preset('static_tripod')

  return (
    <section className={`${shared.card} ${styles.setupCard}`} data-filming-setup="">
      <MotionSummary motion={motion} labels={labels} />
      {reason ? <p className={styles.setupReason}>{labels.reason(reason)}</p> : null}
      <MotionStepList lines={steps} labels={labels} />
      <p className={styles.setupMeta}>{labels.setup(lens, seconds)}</p>
      <p className={styles.setupMeta}>{labels.rehearsal}</p>
      <div className={styles.backupTake} data-filming-backup="">
        <span>{labels.backup}</span>
        <span>{labels.backupSetup(backupPreset, lens, seconds)}</span>
      </div>
    </section>
  )
}
