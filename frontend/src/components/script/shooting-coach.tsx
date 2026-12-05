'use client'

import {
  type CameraMovementDirection,
  type CameraMovementType,
  type CameraViewMode,
  type CameraVisualization,
  buildCameraVisualization,
  lensYawOf,
  projectCameraSceneAtElapsed
} from '@/lib/camera-visualization'
import { isIndoorEnvironment } from '@/lib/coach-environment'
import {
  type CameraPlacement,
  type FilmingSetup,
  type SceneRole,
  type ShotId,
  placeCamera,
  resolveShot
} from '@/lib/filming-setup'
import type { Production, Shoot } from '@/lib/shoot'
import { useReducedMotion } from 'framer-motion'
import { useTranslations } from 'next-intl'
import { type KeyboardEvent, useMemo, useRef, useState } from 'react'
import { ShootingCoachDetails } from './shooting-coach-details'
import { ShootingCoachLight } from './shooting-coach-light'
import { ShootingCoachPlayback } from './shooting-coach-playback'
import { ShootingCoachStage } from './shooting-coach-stage'
import { clamp, formatLabel, sceneDuration } from './shooting-coach-utils'
import { useCoachLight } from './use-coach-light'
import { useCoachPlayback } from './use-coach-playback'
import { useFilmingLabels } from './use-filming-labels'
import styles from './shooting-coach.module.css'

export type CoachScene = {
  scene_number: number
  duration_seconds: number
  visual_description: string
  shot?: ShotId
  role?: SceneRole
  /** Free-text camera of scripts written before the shot library. */
  camera_angle?: string
  camera_movement: string
  camera_movement_type: CameraMovementType
  camera_movement_direction: CameraMovementDirection
  dialogue: string
  text_overlay: string
  music_mood: string
  transition: string
  shot_type?: string
  camera_yaw?: number
  subject_action?: string
  lighting?: string
  /** The filming block of scripts with a plan; the server computes its flags. */
  shoot?: Shoot
  voice_emotion?: string
  voice_pace?: number
  voice_emphasis?: string[]
}

export type ShootingCoachLabels = {
  title: string
  stage: string
  details: string
  viewControls: string
  viewDirector: string
  viewCamera: string
  viewTop: string
  emptyTitle: string
  emptyDescription: string
  cameraPosition: string
  movement: string
  lighting: string
  performance: string
  creatorAction: string
  dialogue: string
  noDialogue: string
  restart: string
  play: string
  pause: string
  mute: string
  unmute: string
  /** Shows the distances and heights on the views from outside the shot. */
  measures: string
  timeline: string
  timelineScene: string
  seconds: string
  visualizationLabel: string
  focalLength: string
  cameraReadout: string
  fovReadout: string
}

const DEFAULT_SHOOTING_COACH_LABELS: ShootingCoachLabels = {
  title: '3D Shooting Coach',
  stage: '3D studio plan',
  details: 'Scene details',
  viewControls: 'Camera visualization view',
  viewDirector: 'Studio',
  viewCamera: 'Camera',
  viewTop: 'Plan',
  emptyTitle: 'No camera plan yet',
  emptyDescription:
    'Generate a script to preview its camera position, framing and movement.',
  cameraPosition: 'Camera position',
  movement: 'Movement',
  lighting: 'Lighting',
  performance: 'Performance',
  creatorAction: 'Creator action',
  dialogue: 'Dialogue',
  noDialogue: 'Scene without dialogue',
  restart: 'Restart preview',
  play: 'Play preview',
  pause: 'Pause preview',
  mute: 'Mute preview',
  unmute: 'Unmute preview',
  measures: 'Show distances',
  timeline: 'Scene timeline',
  timelineScene: 'Scene {number}',
  seconds: '{count} s',
  visualizationLabel:
    'Projected studio plan showing the camera, subject and field of view',
  focalLength: 'Lens and field of view',
  cameraReadout: '{distance} m away · {height} m high',
  fovReadout: '{lens} · {fov}° FOV'
}

type SceneProjection = {
  placement: CameraPlacement
  visualization: CameraVisualization
}

/** The active scene's camera at the playback position, as the stage draws it. */
function projectActiveScene({
  scene,
  setup,
  indoor,
  elapsed,
  sceneStart
}: {
  scene: CoachScene
  setup: FilmingSetup
  indoor: boolean
  elapsed: number
  sceneStart: number
}): SceneProjection {
  const placement = placeCamera(resolveShot(scene), setup, { indoor })
  const projectedScene = projectCameraSceneAtElapsed(
    {
      ...placement.scene,
      lighting: scene.lighting,
      light_source: scene.shoot?.light.source,
      camera_movement: scene.camera_movement,
      camera_movement_type: scene.camera_movement_type,
      camera_movement_direction: scene.camera_movement_direction
    },
    elapsed,
    sceneStart,
    sceneDuration(scene)
  )
  return { placement, visualization: buildCameraVisualization(projectedScene) }
}

type ShootingCoachProps = {
  scenes: CoachScene[]
  setup: FilmingSetup
  labels?: Partial<ShootingCoachLabels>
  speechLanguage?: string
  active?: boolean
  /** The date, city and locations of the filming plan; the sun and the places of the scenes come from it. */
  production?: Production
}

/** Dark 3D stage with view modes and playback, scene details and timeline. */
export function ShootingCoach({
  scenes,
  setup,
  labels,
  speechLanguage = 'en',
  active = true,
  production
}: ShootingCoachProps) {
  const copy = useMemo(
    () => ({ ...DEFAULT_SHOOTING_COACH_LABELS, ...labels }),
    [labels]
  )
  const reduceMotion = useReducedMotion() ?? false
  const filming = useFilmingLabels()
  const playback = useCoachPlayback(scenes, active, speechLanguage)
  const [measures, setMeasures] = useState(false)
  const timelineButtons = useRef<Array<HTMLButtonElement | null>>([])
  const { scene, activeIndex, elapsed, view, sceneStarts } = playback
  const indoor = isIndoorEnvironment(scene?.shoot, production)
  const projection = scene
    ? projectActiveScene({ scene, setup, indoor, elapsed, sceneStart: sceneStarts[activeIndex] ?? 0 })
    : null
  // The sun is judged against the lens the stage draws, so a pan moves the warnings too.
  const light = useCoachLight({
    shoot: scene?.shoot,
    sceneIndex: activeIndex,
    lensYaw: projection ? lensYawOf(projection.visualization.camera.forward) : undefined,
    production
  })
  const tTime = useTranslations('scriptGenerator.shootBrief.time')

  function handleTimelineKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = Math.min(scenes.length - 1, index + 1)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = Math.max(0, index - 1)
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = scenes.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    playback.seekScene(nextIndex)
    timelineButtons.current[nextIndex]?.focus()
  }

  if (!scene || !projection) {
    return (
      <section
        aria-label={copy.title}
        data-shooting-coach=""
        className={styles.empty}
      >
        <h2>{copy.title}</h2>
        <p>{copy.emptyTitle}</p>
        <p>{copy.emptyDescription}</p>
      </section>
    )
  }

  const shot = resolveShot(scene)
  const { placement, visualization } = projection
  const lensReadout = formatLabel(copy.fovReadout, {
    lens: filming.lens(shot, setup),
    fov: Math.round(visualization.horizontalFov)
  })
  const views: [CameraViewMode, string][] = [
    ['director', copy.viewDirector],
    ['camera', copy.viewCamera],
    ['top', copy.viewTop]
  ]

  return (
    <section aria-label={copy.title} data-shooting-coach="" className={styles.coach}>
      <div
        className={styles.stage}
        role="group"
        aria-label={copy.stage}
        data-coach-stage=""
        data-view={view}
      >
        <ShootingCoachStage
          label={copy.visualizationLabel}
          reduceMotion={reduceMotion}
          sceneNumber={scene.scene_number}
          overlay={scene.text_overlay}
          view={view}
          seconds={elapsed}
          visualization={visualization}
          measures={measures}
          environment={light.environment ?? undefined}
        />
        <div className={styles.views} role="group" aria-label={copy.viewControls}>
          {views.map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => playback.setView(mode)}
              data-coach-view={mode}
              aria-pressed={view === mode}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.readouts}>
          <span className={styles.readout}>
            {filming.shot(shot)}
          </span>
          <span className={styles.readout}>{lensReadout}</span>
          {scene.text_overlay && view !== 'camera' ? (
            <span className={styles.overlayText}>{scene.text_overlay}</span>
          ) : null}
        </div>
        <ShootingCoachPlayback
          labels={copy}
          playing={playback.playing}
          sound={playback.sound}
          elapsed={elapsed}
          totalDuration={playback.totalDuration}
          measures={measures}
          showMeasures={view !== 'camera'}
          onRestart={playback.restart}
          onTogglePlayback={playback.togglePlayback}
          onToggleSound={playback.toggleSound}
          onToggleMeasures={() => setMeasures((shown) => !shown)}
        />
      </div>

      <ShootingCoachDetails
        scene={scene}
        index={activeIndex}
        labels={copy}
        lensReadout={lensReadout}
        cameraReadout={formatLabel(copy.cameraReadout, {
          distance: filming.metres(placement.distance),
          height: filming.metres(placement.height)
        })}
        lighting={
          scene.shoot ? tTime(light.timeOfDay) : filming.lighting(visualization.scene.lighting)
        }
        emotion={filming.emotion(scene.voice_emotion ?? 'confident')}
      >
        {scene.shoot ? <ShootingCoachLight light={light} /> : null}
      </ShootingCoachDetails>

      <nav className={styles.timeline} aria-label={copy.timeline}>
        {scenes.map((item, index) => {
          const current = index === activeIndex
          const name = formatLabel(copy.timelineScene, { number: index + 1 })
          return (
            <button
              key={String(item.scene_number) + '-' + String(index)}
              ref={(element) => {
                timelineButtons.current[index] = element
              }}
              type="button"
              data-coach-scene={index}
              onClick={() => playback.seekScene(index)}
              onKeyDown={(event) => handleTimelineKeyDown(event, index)}
              className={styles.timelineScene}
              style={{ flexGrow: sceneDuration(item) }}
              aria-label={name}
              aria-current={current ? 'step' : undefined}
              tabIndex={current ? 0 : -1}
            >
              <span className={styles.timelineName}>{name}</span>
              <span className={styles.timelineNumber} aria-hidden="true">
                {index + 1}
              </span>
              <span className={styles.timelineDuration}>
                {formatLabel(copy.seconds, { count: sceneDuration(item) })}
              </span>
              {current ? (
                <span
                  className={styles.progress}
                  style={{
                    width:
                      String(
                        clamp(
                          ((elapsed - (sceneStarts[index] ?? 0)) /
                            sceneDuration(item)) *
                            100,
                          0,
                          100
                        )
                      ) + '%'
                  }}
                />
              ) : null}
            </button>
          )
        })}
      </nav>
    </section>
  )
}
