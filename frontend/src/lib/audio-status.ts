import type { AudioCapture, AudioNoise, PresetId, Production, Shoot, ShootLocation, ShootMic, Wind } from './shoot'

/** `good` needs nothing; `risky` needs a fix on the day; `adr_needed` means the line is re-recorded. */
export type AudioStatus = 'good' | 'risky' | 'adr_needed'

/** Short titles explaining the status; each maps to one line of the coach band. */
export type AudioReason = 'windscreen' | 'voice_over' | 'lav_mic' | 'adr'

export type AudioStatusBand = { status: AudioStatus; reasons: AudioReason[] }

/** What the sound of one scene depends on, read from its shoot block and the location. */
export type AudioSituation = {
  dialogue: boolean
  capture: AudioCapture
  mic: ShootMic
  wind: Wind
  noise: AudioNoise
  crowd: ShootLocation['crowd']
  outdoor: boolean
  /** True for a walking shot, where the sound moves with the subject. */
  moving: boolean
}

const LIVE_CAPTURES: readonly AudioCapture[] = ['live_sync', 'live_backup']
const WALKING_PRESETS: readonly PresetId[] = ['subject_walk_fixed_camera', 'walk_selfie', 'helper_follow_behind', 'chest_pov_walk']

/** A busy place (a loud location) is noisy: live speech there is picked up again in the studio. */
export function isNoisyAudio(noise: AudioNoise): boolean {
  return noise === 'busy'
}

/** Derives the sound status of a scene with a shoot plan; scenes without one have no band. */
export function audioStatusOf(situation: AudioSituation): AudioStatusBand {
  const live = situation.dialogue && LIVE_CAPTURES.includes(situation.capture)
  const windy = situation.outdoor && situation.wind !== 'none'
  const strongWind = situation.outdoor && situation.wind === 'high'
  const crowded = situation.crowd !== 'none'
  const adrNeeded = situation.capture === 'adr_pickup' || (live && isNoisyAudio(situation.noise))
  const needsLavalier = live && (crowded || situation.moving) && situation.mic !== 'lav_wireless'
  const voiceOverInstead = live && strongWind

  const reasons: AudioReason[] = []
  if (windy) reasons.push('windscreen')
  if (voiceOverInstead) reasons.push('voice_over')
  if (needsLavalier) reasons.push('lav_mic')
  if (adrNeeded) reasons.push('adr')

  if (adrNeeded) return { status: 'adr_needed', reasons }
  if (voiceOverInstead || needsLavalier) return { status: 'risky', reasons }
  return { status: 'good', reasons }
}

/** The sound situation of a scene's shoot block, with the crowd of its location from the production plan. */
export function audioSituationOf({
  shoot,
  production,
  dialogue,
  outdoor
}: {
  shoot: Shoot
  production: Production | undefined
  dialogue: boolean
  outdoor: boolean
}): AudioSituation {
  const location = production?.locations.find((item) => item.id === shoot.location_id)
  return {
    dialogue,
    capture: shoot.audio.capture,
    mic: shoot.audio.mic,
    wind: shoot.audio.wind,
    noise: shoot.audio.noise,
    crowd: location?.crowd ?? 'none',
    outdoor,
    moving: WALKING_PRESETS.includes(shoot.motion.preset)
  }
}
