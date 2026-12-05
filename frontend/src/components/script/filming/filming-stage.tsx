'use client'

import { buildCameraVisualization } from '@/lib/camera-visualization'
import type { FilmingTake } from '@/lib/filming-day'
import { placeCamera } from '@/lib/filming-setup'
import type { SceneMotion } from '@/lib/scene-motion'
import { useReducedMotion } from 'framer-motion'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { ShootingCoachStage } from '../shooting-coach-stage'
import coach from '../shooting-coach.module.css'
import styles from './filming-day.module.css'

const VIEWS = ['take', 'frame'] as const
type StageView = (typeof VIEWS)[number]

/** The frame to copy and, once it exists, the video filmed for it. */
export function FilmingStage({
  take,
  videoUrl,
  indoor,
  sceneMotion
}: {
  take: FilmingTake
  videoUrl?: string
  /** Whether the scene is shot indoors, which limits a tilted camera by the ceiling. */
  indoor: boolean
  /** The scene's move, planned once by the scene and shared with its set-up card. */
  sceneMotion: SceneMotion | null
}) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const reduceMotion = useReducedMotion() ?? false
  const [chosen, setChosen] = useState<StageView>('take')
  const view = videoUrl ? chosen : 'frame'
  const { shot, setup, scene } = take
  const lightSource = scene.shoot?.light.source
  const visualization = useMemo(
    () =>
      buildCameraVisualization({
        ...placeCamera(shot, setup, { indoor }).scene,
        lighting: scene.lighting,
        light_source: lightSource
      }),
    [shot, setup, indoor, scene.lighting, lightSource]
  )

  return (
    <div className={`${coach.stage} ${styles.stage}`} data-view={view === 'frame' ? 'camera' : view}>
      {view === 'take' ? (
        <video
          key={videoUrl}
          className={styles.video}
          src={videoUrl}
          controls
          playsInline
          preload="metadata"
          aria-label={t('views.take')}
        />
      ) : (
        <ShootingCoachStage
          label={t('frameLabel')}
          reduceMotion={reduceMotion}
          sceneNumber={take.order + 1}
          overlay={scene.text_overlay}
          view="camera"
          visualization={visualization}
          rig={scene.shoot?.motion.rig}
          sceneMotion={sceneMotion}
        />
      )}
      {videoUrl && (
        <div className={coach.views} role="group" aria-label={t('views.label')}>
          {VIEWS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={view === item}
              onClick={() => setChosen(item)}
              data-filming-view={item}
            >
              {t(`views.${item}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
