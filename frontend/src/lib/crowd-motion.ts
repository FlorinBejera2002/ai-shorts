/** Steps a second, for the bob of a walking presenter. */
export const STEP_HERTZ = 1.8
/** How far a walking presenter lifts at each step, in metres. */
export const STEP_LIFT_M = 0.03

/**
 * The height a walking subject is lifted by its step, always at least zero. A subject
 * with no walk, or a playhead that stands still, is not lifted.
 */
export function stepLiftAt(seconds: number, walking: boolean, phaseRad = 0): number {
  if (!walking || seconds <= 0) return 0
  return STEP_LIFT_M * Math.abs(Math.sin(2 * Math.PI * STEP_HERTZ * seconds + phaseRad))
}
