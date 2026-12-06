'use client'

import type { CameraViewMode, CameraVisualization } from '@/lib/camera-visualization'
import { showsOperatorFigure } from '@/lib/camera-rig'
import type { CoachEnvironment } from '@/lib/coach-environment'
import { motionLens } from '@/lib/motion-presets'
import type { SceneMotion } from '@/lib/scene-motion'
import type { Rig } from '@/lib/shoot'
import { motion } from 'framer-motion'
import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { ShootingCoachSafeZone } from './shooting-coach-stage-overlays'
import { FrameGuides, FrameWarnings } from './studio/frame-guides'
import { posedVisualization, placePath } from './studio/studio-motion-pose'
import type { OperatorMotion } from './studio/studio-operator'
import { StudioView } from './studio/studio-view'
import { useMotionLabels } from './use-motion-labels'
import styles from './shooting-coach.module.css'

/** One scene in the 3D studio: as recorded, from the side or from above. */
export function ShootingCoachStage({
  label,
  reduceMotion,
  sceneNumber,
  overlay,
  view,
  seconds = 0,
  visualization,
  measures = false,
  environment,
  rig,
  sceneMotion = null
}: {
  label: string
  reduceMotion: boolean
  sceneNumber: number
  /** On-screen text, shown inside the recorded frame. */
  overlay?: string
  view: CameraViewMode
  seconds?: number
  visualization: CameraVisualization
  /** Distances and heights over the set, outside the camera view. */
  measures?: boolean
  /** The scene's outdoor light and sky; absent for scenes without a shoot plan, which keep the studio. */
  environment?: CoachEnvironment
  /** The scene's rig, which decides what holds the device. Absent for a scene without a shoot plan, which keeps the tripod. */
  rig?: Rig
  /** The scene's move. Null or framed on its mark, the stage draws the tripod view it has always had. */
  sceneMotion?: SceneMotion | null
}) {
  const t = useTranslations('scriptGenerator.filming')
  const labels = useMotionLabels()
  // Reduced motion holds every position at rest: the camera's keyframes, the speaker's sway
  // and the operator stay where the first frame puts them, as plan section 7.4 asks.
  const restSeconds = reduceMotion ? 0 : seconds
  const moving = sceneMotion?.moves ? sceneMotion : null
  const { x, y, z } = visualization.scene.subjectPosition
  const posed = useMemo(
    () => (moving ? posedVisualization(visualization, moving.keyframes, restSeconds, motionLens(visualization.scene.frameAspect)) : visualization),
    [moving, visualization, restSeconds]
  )
  const operatorMotion = useMemo<OperatorMotion | undefined>(
    () =>
      moving && showsOperatorFigure(rig, moving.motion.operator.kind)
        ? {
            path: placePath(moving.path, { x, y, z }),
            walking: moving.walking,
            label: labels.operator(moving.motion.operator.kind)
          }
        : undefined,
    [moving, rig, x, y, z, labels]
  )

  return (
    <motion.div
      key={view + '-' + String(sceneNumber)}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.28 }}
      className={styles.scene}
    >
      <StudioView
        visualization={posed}
        view={view}
        seconds={restSeconds}
        measures={measures}
        environment={environment}
        motion={operatorMotion}
        rig={rig}
        label={label}
        errorLabel={t('previewError')}
        aside={view === 'camera' && moving ? <FrameWarnings warnings={moving.warnings} /> : undefined}
      >
        {view === 'camera' ? (
          <>
            <span className={styles.thirds} aria-hidden="true" />
            <ShootingCoachSafeZone visible={moving !== null} />
            {moving ? <FrameGuides /> : null}
            {overlay ? (
              <p className={styles.frameText} aria-hidden="true">
                {overlay}
              </p>
            ) : null}
          </>
        ) : null}
      </StudioView>
    </motion.div>
  )
}
