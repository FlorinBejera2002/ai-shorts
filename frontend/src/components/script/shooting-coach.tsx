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
import { motionLens } from '@/lib/motion-presets'
import { motionGeometryOf } from '@/lib/scene-motion'
import type { Production, Shoot } from '@/lib/shoot'
import { useReducedMotion } from 'framer-motion'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { ShootingCoachAudio } from './shooting-coach-audio'
import { ShootingCoachDetails } from './shooting-coach-details'
import { ShootingCoachLight } from './shooting-coach-light'
import { ShootingCoachMotion } from './shooting-coach-motion'
import { ShootingCoachPlayback } from './shooting-coach-playback'
import { ShootingCoachReadouts } from './shooting-coach-readouts'
import { ShootingCoachStageSteps } from './shooting-coach-stage-overlays'
import { ShootingCoachStage } from './shooting-coach-stage'
import { ShootingCoachTimeline } from './shooting-coach-timeline'
import { formatLabel, sceneDuration } from './shooting-coach-utils'
import { useCoachLight } from './use-coach-light'
import { useCoachPlayback } from './use-coach-playback'
import { useSceneMotion } from './use-scene-motion'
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
      camera_movement_direction: scene.camera_movement_direction,
      track_moves_camera: scene.shoot !== undefined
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
  // A moving camera gets its path, steps and frame check; a tripod scene gets none.
  const sceneMotion = useSceneMotion(scene, projection ? motionGeometryOf(projection.placement) : undefined)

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
    // A moving shot is drawn through the lens its move was framed for.
    fov: Math.round(sceneMotion?.moves ? motionLens(visualization.scene.frameAspect).horizontalFov : visualization.horizontalFov)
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
          rig={scene.shoot?.motion.rig}
          sceneMotion={sceneMotion}
        />
        <ShootingCoachStageSteps sceneMotion={sceneMotion} visible={view !== 'camera'} seconds={elapsed - (sceneStarts[activeIndex] ?? 0)} />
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
        <ShootingCoachReadouts
          shotLabel={filming.shot(shot)}
          lensReadout={lensReadout}
          overlay={scene.text_overlay}
          showOverlay={view !== 'camera'}
        />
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
        sceneMotion={sceneMotion}
      >
        {scene.shoot ? <ShootingCoachLight light={light} /> : null}
        <ShootingCoachAudio scene={scene} production={production} indoor={indoor} />
        {sceneMotion ? (
          <ShootingCoachMotion sceneMotion={sceneMotion} />
        ) : null}
      </ShootingCoachDetails>

      <ShootingCoachTimeline
        scenes={scenes}
        labels={copy}
        activeIndex={activeIndex}
        elapsed={elapsed}
        sceneStarts={sceneStarts}
        onSeek={playback.seekScene}
      />
    </section>
  )
}
