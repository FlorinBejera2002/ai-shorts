/*
 * Checks of a measured take against the scene it films. The measurements (length,
 * size, rotation, silence and black-frame shares) come from the uploaded file;
 * this module only decides what they mean. A failed check asks for a retake.
 */

import type { AudioCapture } from './shoot'
import type { FilmingFormat } from './filming-setup'

export type TakeFacts = {
  durationS: number
  width: number
  height: number
  /** Degrees the stored frame is turned for display: 0, 90, 180 or 270. */
  rotation: number
  /** Share of the take with no audio, from 0 to 1; null when the audio could not be measured. */
  silentRatio: number | null
  /** Share of the take that is black, from 0 to 1. */
  blackRatio: number
}

/** What the browser measured of a take, before the check rules read it. */
export type TakeMeasure = {
  durationSeconds: number
  width: number
  height: number
  silentRatio: number | null
  blackFrameRatio: number
}

/** Captures whose sound is recorded live with the scene, so a silent take is a failed take. */
const LIVE_CAPTURES: readonly AudioCapture[] = ['live_sync', 'live_backup']

export type TakeExpectations = {
  /** The scene's planned length in seconds. */
  durationS: number
  /** The script's frame format, such as 9:16. */
  format: FilmingFormat
  /** False for scenes whose sound comes from a voice-over, a music track or a later pickup. */
  expectsSpeech: boolean
}

export type TakeCheckId = 'duration' | 'orientation' | 'resolution' | 'silence' | 'black_frames'
export type TakeCheckStatus = 'ok' | 'warn' | 'fail' | 'unchecked'
export type TakeCheck = { id: TakeCheckId; status: TakeCheckStatus }
export type TakeCheckResult = { checks: TakeCheck[]; retake: boolean }

/** Allowed difference between the planned and the recorded length. */
export const DURATION_TOLERANCE_S = 1
/** Aspect ratios within this share of the format count as the format. */
const ASPECT_TOLERANCE = 0.05
const FULL_HD_SHORT_SIDE = 1080
const FULL_HD_LONG_SIDE = 1920
const HD_SHORT_SIDE = 720
const HD_LONG_SIDE = 1280
const SILENCE_WARN = 0.5
const SILENCE_FAIL = 0.9
const BLACK_WARN = 0.02
const BLACK_FAIL = 0.1

function aspectOf(format: FilmingFormat): number {
  const [width, height] = format.split(':').map(Number) as [number, number]
  return width / height
}

/** Width and height as displayed: a take turned by 90 or 270 degrees swaps them. */
function displaySize({ width, height, rotation }: Pick<TakeFacts, 'width' | 'height' | 'rotation'>) {
  const quarterTurn = Math.abs(rotation) % 180 === 90
  return quarterTurn ? { width: height, height: width } : { width, height }
}

function durationCheck(facts: TakeFacts, expected: TakeExpectations): TakeCheck {
  const withinTolerance = Math.abs(facts.durationS - expected.durationS) <= DURATION_TOLERANCE_S
  return { id: 'duration', status: withinTolerance ? 'ok' : 'fail' }
}

function orientationCheck(facts: TakeFacts, expected: TakeExpectations): TakeCheck {
  const size = displaySize(facts)
  const measuredAspect = size.width / size.height
  const expectedAspect = aspectOf(expected.format)
  if (!Number.isFinite(measuredAspect)) return { id: 'orientation', status: 'fail' }
  if (Math.abs(measuredAspect / expectedAspect - 1) <= ASPECT_TOLERANCE) return { id: 'orientation', status: 'ok' }
  const sameOrientation = (measuredAspect > 1) === (expectedAspect > 1)
  return { id: 'orientation', status: sameOrientation ? 'warn' : 'fail' }
}

function resolutionCheck(facts: TakeFacts): TakeCheck {
  const size = displaySize(facts)
  const shortSide = Math.min(size.width, size.height)
  const longSide = Math.max(size.width, size.height)
  if (shortSide >= FULL_HD_SHORT_SIDE && longSide >= FULL_HD_LONG_SIDE) return { id: 'resolution', status: 'ok' }
  if (shortSide >= HD_SHORT_SIDE && longSide >= HD_LONG_SIDE) return { id: 'resolution', status: 'warn' }
  return { id: 'resolution', status: 'fail' }
}

/** A share at or above `fail` fails, at or above `warn` warns, and anything lower passes. */
function shareStatus(share: number, warn: number, fail: number): TakeCheckStatus {
  if (share >= fail) return 'fail'
  return share >= warn ? 'warn' : 'ok'
}

/** A take whose audio could not be measured is listed as unchecked, never as a pass. */
function silenceCheck(facts: TakeFacts): TakeCheck {
  if (facts.silentRatio === null) return { id: 'silence', status: 'unchecked' }
  return { id: 'silence', status: shareStatus(facts.silentRatio, SILENCE_WARN, SILENCE_FAIL) }
}

function blackFramesCheck(facts: TakeFacts): TakeCheck {
  return { id: 'black_frames', status: shareStatus(facts.blackRatio, BLACK_WARN, BLACK_FAIL) }
}

/** Every check that applies to a take, and whether any of them fails. */
export function checkTake(facts: TakeFacts, expected: TakeExpectations): TakeCheckResult {
  const checks: TakeCheck[] = [
    durationCheck(facts, expected),
    orientationCheck(facts, expected),
    resolutionCheck(facts),
    ...(expected.expectsSpeech ? [silenceCheck(facts)] : []),
    blackFramesCheck(facts)
  ]
  return { checks, retake: checks.some((check) => check.status === 'fail') }
}

/** Whether a scene's sound is recorded with the take, so the take must carry speech. */
export function expectsSpeechOf(capture: AudioCapture | undefined, hasDialogue: boolean): boolean {
  return capture ? LIVE_CAPTURES.includes(capture) : hasDialogue
}

/** The measured take as the check rules read it. The browser does not report rotation, so the frame is taken as stored. */
export function recordedTakeOf(measure: TakeMeasure): TakeFacts {
  return {
    durationS: measure.durationSeconds,
    width: measure.width,
    height: measure.height,
    rotation: 0,
    silentRatio: measure.silentRatio,
    blackRatio: measure.blackFrameRatio
  }
}
