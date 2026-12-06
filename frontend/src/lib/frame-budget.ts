/*
 * Decides when the 3D coach draws less. A view whose draws stay slower than 30 fps
 * for two seconds drops its crowd and shadows, and it draws in full again only after
 * five seconds faster than 50 fps. The gap between the two speeds keeps the quality
 * from flickering when a draw lands near the limit.
 *
 * The coach draws only when its shot changes, so each sample is the cost of one draw:
 * a draw that costs more than 1000/30 ms is a frame the device cannot hold at 30 fps.
 *
 * Pure: no imports, so the tests can load this file alone.
 */

export type FrameQuality = 'full' | 'reduced'

export type FrameSample = {
  /** When the draw finished, in milliseconds (performance.now). */
  at: number
  /** How long the draw took, in milliseconds. */
  costMs: number
}

export type FrameBudget = {
  quality: FrameQuality
  /** When the current run of slow draws began; absent once a draw is not slow. */
  slowSince?: number
  /** When the current run of fast draws began; absent once a draw is not fast. */
  fastSince?: number
}

export const FRAME_BUDGET = {
  /** Draws slower than this are below 30 fps. */
  slowCostMs: 1000 / 30,
  /** Draws faster than this are above 50 fps. */
  fastCostMs: 1000 / 50,
  reduceAfterMs: 2000,
  restoreAfterMs: 5000
} as const

export const FULL_FRAME_BUDGET: FrameBudget = { quality: 'full' }

/** Adds one draw to the budget and returns the budget that follows from it. */
export function recordFrame(budget: FrameBudget, sample: FrameSample): FrameBudget {
  return budget.quality === 'full' ? recordFullFrame(budget, sample) : recordReducedFrame(budget, sample)
}

function recordFullFrame(budget: FrameBudget, sample: FrameSample): FrameBudget {
  if (!isSlow(sample)) return { quality: 'full' }
  const slowSince = budget.slowSince ?? sample.at
  if (sample.at - slowSince < FRAME_BUDGET.reduceAfterMs) return { quality: 'full', slowSince }
  return { quality: 'reduced' }
}

function recordReducedFrame(budget: FrameBudget, sample: FrameSample): FrameBudget {
  if (!isFast(sample)) return { quality: 'reduced' }
  const fastSince = budget.fastSince ?? sample.at
  if (sample.at - fastSince < FRAME_BUDGET.restoreAfterMs) return { quality: 'reduced', fastSince }
  return { quality: 'full' }
}

function isSlow(sample: FrameSample) {
  return sample.costMs > FRAME_BUDGET.slowCostMs
}

function isFast(sample: FrameSample) {
  return sample.costMs < FRAME_BUDGET.fastCostMs
}
