import type { CoachScene } from '@/components/script/shooting-coach'
import { type TakeMeasurement, measureTake } from '@/lib/take-measure'
import { useEffect, useMemo, useState } from 'react'

/** What is measured from a take, next to what the scene planned for it. */
export type MeasuredTake = TakeMeasurement & { expectedDurationSeconds: number }

export type TakeChecksState = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  facts: MeasuredTake | null
}

type TakeScene = Pick<CoachScene, 'duration_seconds'>

/** The measurement of one file; `measurement` is null when the file could not be read as video. */
type Measured = { file: File; measurement: TakeMeasurement | null }

const IDLE: TakeChecksState = { status: 'idle', facts: null }
const LOADING: TakeChecksState = { status: 'loading', facts: null }
const ERROR: TakeChecksState = { status: 'error', facts: null }

/**
 * Measures an uploaded take in the browser. Results belong to the file they were measured for,
 * so a stale result never shows for a newer file, and an unmounted or replaced measurement is aborted.
 */
export function useTakeChecks(file: File | null, scene: TakeScene): TakeChecksState {
  const [measured, setMeasured] = useState<Measured | null>(null)

  useEffect(() => {
    if (!file) return
    const controller = new AbortController()
    measureTake(file, controller.signal).then(
      (measurement) => {
        if (!controller.signal.aborted) setMeasured({ file, measurement })
      },
      () => {
        if (!controller.signal.aborted) setMeasured({ file, measurement: null })
      }
    )
    return () => controller.abort()
  }, [file])

  const expectedDurationSeconds = scene.duration_seconds
  return useMemo(() => {
    if (!file) return IDLE
    if (measured?.file !== file) return LOADING
    if (!measured.measurement) return ERROR
    return { status: 'ready', facts: { ...measured.measurement, expectedDurationSeconds } }
  }, [file, measured, expectedDurationSeconds])
}
