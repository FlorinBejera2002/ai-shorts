'use client'

import type { CameraViewMode, CameraVisualization } from '@/lib/camera-visualization'
import { motion } from 'framer-motion'
import { useTranslations } from 'next-intl'
import { StudioView } from './studio/studio-view'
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
  measures = false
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
}) {
  const t = useTranslations('scriptGenerator.filming')

  return (
    <motion.div
      key={view + '-' + String(sceneNumber)}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.28 }}
      className={styles.scene}
    >
      <StudioView
        visualization={visualization}
        view={view}
        seconds={reduceMotion ? 0 : seconds}
        measures={measures}
        label={label}
        errorLabel={t('previewError')}
      >
        {view === 'camera' ? (
          <>
            <span className={styles.thirds} aria-hidden="true" />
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
