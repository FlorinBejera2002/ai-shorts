import type { Rig, ShootMotion } from './shoot'

/*
 * What holds the recording device in a 3D scene, and whether a separate operator
 * walks with it. Pure, with only type imports, so the tests can load it alone.
 */

/** The support the studio draws for a rig: its own legs, a hand, a mount or a slider. */
export type RigSupport = 'stand' | 'hand' | 'gimbal' | 'slider' | 'selfie_stick' | 'chest_mount' | 'car_mount'

const SUPPORT_OF_RIG: Record<Rig, RigSupport> = {
  tripod: 'stand',
  fixed_stand: 'stand',
  handheld: 'hand',
  gimbal: 'gimbal',
  slider: 'slider',
  selfie_stick: 'selfie_stick',
  chest_mount: 'chest_mount',
  car_mount: 'car_mount'
}

/** A scene without a rig keeps the tripod it has always had. */
export function rigSupportOf(rig: Rig | undefined): RigSupport {
  return rig === undefined ? 'stand' : SUPPORT_OF_RIG[rig]
}

/** Rigs a second person carries beside the presenter, whose arm reaches the lens. */
const OPERATOR_HELD_RIGS: readonly Rig[] = ['handheld', 'gimbal']
/** Operators who stand behind the camera; a self-operated or unattended shot has none. */
const OPERATOR_KINDS_WITH_FIGURE: readonly ShootMotion['operator']['kind'][] = ['helper', 'two_helpers']

/** Whether the coach draws an operator figure, with its arm to the lens and its label. */
export function showsOperatorFigure(rig: Rig | undefined, operator: ShootMotion['operator']['kind']): boolean {
  return rig !== undefined && OPERATOR_HELD_RIGS.includes(rig) && OPERATOR_KINDS_WITH_FIGURE.includes(operator)
}
