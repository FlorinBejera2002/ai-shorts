/*
 * Planning estimates for a filming day: how much storage the takes need and how
 * long the batteries must run. The bitrates are planning values for phone and
 * camera HEVC/H.264 recording, not measurements; the checklist shows them rounded up.
 */

export const RESOLUTIONS = ['1080p', '4k'] as const
export const FRAME_RATES = [24, 25, 30, 50, 60] as const

export type Resolution = (typeof RESOLUTIONS)[number]
export type FrameRate = (typeof FRAME_RATES)[number]

export type RecordingQuality = { resolution: Resolution; frameRate: FrameRate }

/** A vertical 1080p phone recording, the default of a new day. */
export const DEFAULT_RECORDING_QUALITY: RecordingQuality = { resolution: '1080p', frameRate: 30 }

/** Megabits per second, per resolution and frame rate. */
const BITRATE_MBPS: Record<Resolution, Record<FrameRate, number>> = {
  '1080p': { 24: 12, 25: 12, 30: 15, 50: 25, 60: 30 },
  '4k': { 24: 40, 25: 40, 30: 50, 50: 85, 60: 100 }
}

/** A saved take each scene is expected to need: the main take, a backup and one retake. */
export const TAKES_PER_SCENE = 3

/** Batteries must last 1.5 times the recording time, for setup, reruns and standby. */
export const BATTERY_MARGIN = 1.5

const BITS_PER_BYTE = 8
const MEGABYTES_PER_GIGABYTE = 1000

export type DayNeeds = {
  /** Storage for the day's takes, rounded up to 0.1 GB. */
  storageGigabytes: number
  /** Battery running time for the day, rounded up to whole minutes. */
  batteryMinutes: number
}

/** The part of a script scene the estimate reads: its length and whether it has a shoot block. */
export type RecordedScene = { duration_seconds: number; shoot?: unknown }

/** Storage in gigabytes for `seconds` of footage at the given quality. */
export function storageGigabytesFor(seconds: number, quality: RecordingQuality): number {
  const megabitsPerSecond = BITRATE_MBPS[quality.resolution][quality.frameRate]
  const megabytes = (seconds * megabitsPerSecond) / BITS_PER_BYTE
  return megabytes / MEGABYTES_PER_GIGABYTE
}

function roundUpTenth(value: number): number {
  return Math.ceil(value * 10) / 10
}

/** The day's storage and battery needs for the scenes that have a shoot block. */
export function dayNeedsOf(scenes: RecordedScene[], quality: RecordingQuality = DEFAULT_RECORDING_QUALITY): DayNeeds {
  const filmedSeconds = scenes
    .filter((scene) => scene.shoot !== undefined)
    .reduce((total, scene) => total + scene.duration_seconds * TAKES_PER_SCENE, 0)
  return {
    storageGigabytes: roundUpTenth(storageGigabytesFor(filmedSeconds, quality)),
    batteryMinutes: Math.ceil((filmedSeconds / 60) * BATTERY_MARGIN)
  }
}
