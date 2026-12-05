/*
 * Pure math behind the post-upload take checks: which sampled frames are black,
 * which audio windows are silent and how a frame is oriented. The browser measurement
 * in take-measure.ts feeds these functions, so the thresholds live in one place.
 */

/** A frame whose mean luma (0-255) is at or below this value is black. */
export const BLACK_FRAME_LUMA = 16
/** A window whose RMS level (full scale 1) is below this value is silent, about -50 dBFS. */
export const SILENCE_RMS = 10 ** (-50 / 20)
/** Length of one audio window that is checked for silence, in seconds. */
export const SILENCE_WINDOW_SECONDS = 0.1
/** Only the first seconds of audio are measured, which bounds the work on long takes. */
export const AUDIO_MEASURE_SECONDS = 120
/** At most this many frames are sampled from one take. */
export const MAX_FRAME_SAMPLES = 300

/** Mean Rec. 601 luma (0-255) of RGBA pixel data. */
export function meanLuma(rgba: ArrayLike<number>): number {
  const pixelCount = Math.floor(rgba.length / 4)
  if (pixelCount === 0) return 0
  let total = 0
  for (let offset = 0; offset < pixelCount * 4; offset += 4) {
    total += 0.299 * rgba[offset] + 0.587 * rgba[offset + 1] + 0.114 * rgba[offset + 2]
  }
  return total / pixelCount
}

export function isBlackFrame(luma: number): boolean {
  return luma <= BLACK_FRAME_LUMA
}

/** Share of the given frame lumas that are black. */
export function blackFrameRatio(lumas: readonly number[]): number {
  return shareOf(lumas, isBlackFrame)
}

/**
 * Times, in seconds, at which frames are sampled: about one per second, each taken in the
 * middle of its slice of the take, and never more than MAX_FRAME_SAMPLES.
 */
export function frameSampleTimes(durationSeconds: number): number[] {
  if (!(durationSeconds > 0)) return []
  const count = Math.min(MAX_FRAME_SAMPLES, Math.max(1, Math.ceil(durationSeconds)))
  const slice = durationSeconds / count
  return Array.from({ length: count }, (_, index) => (index + 0.5) * slice)
}

/** Root mean square of mono samples between start (inclusive) and end (exclusive), full scale 1. */
export function rms(samples: ArrayLike<number>, start = 0, end = samples.length): number {
  const count = end - start
  if (count <= 0) return 0
  let sumOfSquares = 0
  for (let index = start; index < end; index += 1) {
    sumOfSquares += samples[index] * samples[index]
  }
  return Math.sqrt(sumOfSquares / count)
}

/** Samples per audio window at a given sample rate. */
export function silenceWindowSize(sampleRate: number): number {
  return Math.max(1, Math.round(sampleRate * SILENCE_WINDOW_SECONDS))
}

/** Share of fixed-size windows of mono samples whose RMS is below SILENCE_RMS. */
export function silentShare(samples: ArrayLike<number>, windowSize: number): number {
  const windowLevels = windowRmsLevels(samples, windowSize)
  return shareOf(windowLevels, (level) => level < SILENCE_RMS)
}

function windowRmsLevels(samples: ArrayLike<number>, windowSize: number): number[] {
  if (samples.length === 0) return []
  const windowCount = Math.max(1, Math.ceil(samples.length / windowSize))
  return Array.from({ length: windowCount }, (_, index) => {
    const start = index * windowSize
    return rms(samples, start, Math.min(samples.length, start + windowSize))
  })
}

function shareOf<T>(items: readonly T[], predicate: (item: T) => boolean): number {
  if (items.length === 0) return 0
  return items.filter(predicate).length / items.length
}
