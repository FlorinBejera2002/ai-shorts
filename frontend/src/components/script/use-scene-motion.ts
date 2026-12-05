import { type MotionGeometry, type SceneMotion, sceneMotionOf } from '@/lib/scene-motion'
import { useMemo } from 'react'
import type { CoachScene } from './shooting-coach'
import { sceneDuration } from './shooting-coach-utils'

/**
 * The moving camera of the scene on the coach, or null for a tripod scene. The plan is
 * rebuilt only when the scene or the camera's geometry changes, not on every playback frame.
 */
export function useSceneMotion(scene: CoachScene | undefined, geometry: MotionGeometry | undefined): SceneMotion | null {
  const cameraHeight = geometry?.cameraHeight
  const cameraDistance = geometry?.cameraDistance
  return useMemo(() => {
    if (!scene || cameraHeight === undefined || cameraDistance === undefined) return null
    return sceneMotionOf({
      shoot: scene.shoot,
      durationSeconds: sceneDuration(scene),
      sceneNumber: scene.scene_number,
      geometry: { cameraHeight, cameraDistance }
    })
  }, [scene, cameraHeight, cameraDistance])
}
