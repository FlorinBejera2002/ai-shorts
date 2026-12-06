'use client'

import type { SceneMotion } from '@/lib/scene-motion'
import { activeStepIndex } from '@/lib/motion-coach'
import { MotionStepList } from './motion-steps'
import { useMotionLabels } from './use-motion-labels'
import styles from './shooting-coach.module.css'

/** The step titles of a moving camera, drawn over the stage outside the camera view. */
export function ShootingCoachStageSteps({
  sceneMotion,
  visible,
  seconds
}: {
  sceneMotion: SceneMotion | null
  visible: boolean
  /** Playback time inside the scene, which marks the step under way. */
  seconds: number
}) {
  const labels = useMotionLabels()
  if (!sceneMotion || !visible) return null
  return (
    <MotionStepList
      lines={sceneMotion.steps}
      labels={labels}
      activeIndex={activeStepIndex(sceneMotion.steps, seconds)}
      className={styles.stageSteps}
    />
  )
}

/** The 9:16 frame a moving camera is checked against, drawn inside the camera view and clipped to it. */
export function ShootingCoachSafeZone({ visible }: { visible: boolean }) {
  if (!visible) return null
  return <span className={styles.safeZone} data-coach-safe-zone="" aria-hidden="true" />
}
