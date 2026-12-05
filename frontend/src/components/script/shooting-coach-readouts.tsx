'use client'

import styles from './shooting-coach.module.css'

/** The shot and lens of the scene over the stage, plus its on-screen text outside the camera view. */
export function ShootingCoachReadouts({
  shotLabel,
  lensReadout,
  overlay,
  showOverlay
}: {
  shotLabel: string
  lensReadout: string
  overlay?: string
  /** The camera view draws the text inside the frame instead. */
  showOverlay: boolean
}) {
  return (
    <div className={styles.readouts}>
      <span className={styles.readout}>{shotLabel}</span>
      <span className={styles.readout}>{lensReadout}</span>
      {overlay && showOverlay ? <span className={styles.overlayText}>{overlay}</span> : null}
    </div>
  )
}
