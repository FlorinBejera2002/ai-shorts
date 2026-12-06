'use client'

import type { SceneMotion } from '@/lib/scene-motion'
import { MotionSummary } from './motion-summary'
import { useMotionLabels } from './use-motion-labels'
import styles from './shooting-coach.module.css'

/** The moving camera of a scene in the details: its rig, distance, speed and frame check. */
export function ShootingCoachMotion({ sceneMotion }: { sceneMotion: SceneMotion }) {
  const labels = useMotionLabels()
  const { motion, path, warnings, moves, reason } = sceneMotion

  return (
    <section className={styles.motion} aria-label={labels.title} data-coach-motion="">
      <MotionSummary motion={motion} labels={labels} />
      {reason ? <p className={styles.motionReason}>{labels.reason(reason)}</p> : null}
      {path.distanceM > 0 && <p className={styles.motionMeta}>{labels.distance(path.distanceM)}</p>}
      {path.walkingSpeedMps > 0 && <p className={styles.motionMeta}>{labels.speed(path.walkingSpeedMps)}</p>}
      {moves ? (
        <div className={styles.motionFrame} data-frame-check="">
          <p className={styles.motionFrameTitle}>{labels.frameTitle}</p>
          {warnings.length === 0 ? (
            <p className={styles.motionMeta}>{labels.frameOk}</p>
          ) : (
            <ul className={styles.motionWarnings}>
              {warnings.map((warning) => (
                <li key={warning.kind}>{labels.frame(warning)}</li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  )
}
