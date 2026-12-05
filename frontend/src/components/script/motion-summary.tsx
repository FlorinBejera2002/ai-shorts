'use client'

import type { ShootMotion } from '@/lib/shoot'
import type { MotionLabels } from './use-motion-labels'
import styles from './motion-summary.module.css'

/** The rig of a moving camera as its title, with the operator beside it. */
export function MotionSummary({ motion, labels }: { motion: ShootMotion; labels: MotionLabels }) {
  return (
    <div className={styles.summary}>
      <h3 className={styles.rig}>{labels.rig(motion.rig)}</h3>
      <span className={styles.operator}>{labels.operator(motion.operator.kind)}</span>
    </div>
  )
}
