/*
 * Planning values for each light source of a shoot (docs/scripts-filming-coverage-plan
 * section 4.2 and 4.4). They are starting points for the crew, not measurements.
 * One table holds every source, so the coach, the checklist and the tests read the
 * same numbers. Pure data and pure functions; no runtime imports.
 */
import type { LightSource } from './shoot'

/** Kit items for a light, as checklist tokens. Each has a label under check.* in the messages. */
export const LIGHT_KIT_ITEMS = [
  'reflector',
  'diffuser',
  'ndFilter',
  'lensHood',
  'goldReflector',
  'ledPanel',
  'clipLamp',
  'tripod',
  'stabiliser',
  'spareBattery',
  'blackFlag',
  'colourGel'
] as const

export type LightKit = (typeof LIGHT_KIT_ITEMS)[number]
export type Hardness = 'hard' | 'medium' | 'soft'
export type ShadowLength = 'none' | 'short' | 'medium' | 'long'
export type ExposureAdvice = 'expose_face' | 'protect_highlights' | 'raise_iso' | 'lock_exposure'
export type NdAdvice = 'if_needed' | 'none'
export type WhiteBalance = 'auto' | 'manual'
/** Night lamps: the phone stays at 1x so the noise of digital zoom stays out of the frame. */
export type PhoneLensRule = 'any' | 'one_x_only'

export type KelvinRange = { min: number; max: number; planning: number }

export type LightPreset = {
  kelvin: KelvinRange
  hardness: Hardness
  shadow: ShadowLength
  exposure: readonly ExposureAdvice[]
  /** Exposure compensation that protects the bright areas, in EV. Null when no compensation applies. */
  highlightEv: { min: number; max: number } | null
  nd: NdAdvice
  whiteBalance: WhiteBalance
  phoneLens: PhoneLensRule
  /** Dim enough that the scene needs a warning. */
  lowLight: boolean
  kit: readonly LightKit[]
}

export type LightPresetTable = Readonly<Record<LightSource, LightPreset>>

const TWO_THIRDS_EV = -2 / 3
const ONE_THIRD_EV = -1 / 3

export const LIGHT_PRESETS: LightPresetTable = {
  kit: {
    kelvin: { min: 5000, max: 5600, planning: 5600 },
    hardness: 'soft',
    shadow: 'medium',
    exposure: [],
    highlightEv: null,
    nd: 'none',
    whiteBalance: 'manual',
    phoneLens: 'any',
    lowLight: false,
    kit: ['ledPanel']
  },
  window: {
    kelvin: { min: 5000, max: 6500, planning: 5600 },
    hardness: 'soft',
    shadow: 'medium',
    exposure: ['expose_face'],
    highlightEv: null,
    nd: 'none',
    whiteBalance: 'auto',
    phoneLens: 'any',
    lowLight: false,
    kit: ['reflector', 'blackFlag']
  },
  sun_direct: {
    kelvin: { min: 5200, max: 5600, planning: 5400 },
    hardness: 'hard',
    shadow: 'short',
    exposure: ['expose_face'],
    highlightEv: null,
    nd: 'if_needed',
    whiteBalance: 'auto',
    phoneLens: 'any',
    lowLight: false,
    kit: ['reflector', 'diffuser', 'ndFilter', 'lensHood']
  },
  sky_overcast: {
    kelvin: { min: 6500, max: 7000, planning: 6700 },
    hardness: 'soft',
    shadow: 'none',
    exposure: [],
    highlightEv: null,
    nd: 'none',
    whiteBalance: 'auto',
    phoneLens: 'any',
    lowLight: false,
    kit: ['reflector', 'ledPanel']
  },
  sky_open_shade: {
    kelvin: { min: 7000, max: 8000, planning: 7500 },
    hardness: 'soft',
    shadow: 'none',
    exposure: [],
    highlightEv: null,
    nd: 'none',
    whiteBalance: 'manual',
    phoneLens: 'any',
    lowLight: false,
    kit: ['reflector']
  },
  golden: {
    kelvin: { min: 2500, max: 4000, planning: 3200 },
    hardness: 'hard',
    shadow: 'long',
    exposure: ['protect_highlights'],
    highlightEv: { min: TWO_THIRDS_EV, max: ONE_THIRD_EV },
    nd: 'if_needed',
    whiteBalance: 'manual',
    phoneLens: 'any',
    lowLight: false,
    kit: ['goldReflector', 'ndFilter']
  },
  blue: {
    kelvin: { min: 7500, max: 10000, planning: 8500 },
    hardness: 'soft',
    shadow: 'none',
    exposure: ['raise_iso'],
    highlightEv: null,
    nd: 'none',
    whiteBalance: 'manual',
    phoneLens: 'any',
    lowLight: true,
    kit: ['tripod', 'stabiliser']
  },
  night_street: {
    kelvin: { min: 2000, max: 5000, planning: 3000 },
    hardness: 'hard',
    shadow: 'medium',
    exposure: ['lock_exposure', 'raise_iso'],
    highlightEv: null,
    nd: 'none',
    whiteBalance: 'manual',
    phoneLens: 'one_x_only',
    lowLight: true,
    kit: ['ledPanel', 'clipLamp', 'tripod', 'spareBattery']
  },
  night_practical: {
    kelvin: { min: 2700, max: 3200, planning: 3000 },
    hardness: 'hard',
    shadow: 'medium',
    exposure: ['lock_exposure'],
    highlightEv: null,
    nd: 'none',
    whiteBalance: 'manual',
    phoneLens: 'one_x_only',
    lowLight: true,
    kit: ['clipLamp', 'tripod', 'spareBattery']
  },
  mixed: {
    kelvin: { min: 2700, max: 5600, planning: 4200 },
    hardness: 'medium',
    shadow: 'medium',
    exposure: [],
    highlightEv: null,
    nd: 'none',
    whiteBalance: 'manual',
    phoneLens: 'any',
    lowLight: false,
    kit: ['colourGel']
  }
}

/** Shutter speed for the 180 degree rule, with the flicker-safe speeds of 50 Hz mains. */
const MAINS_50HZ_SHUTTERS = [50, 100] as const

export type ArtificialLight = 'none' | 'mains_50hz'

/**
 * The shutter as the denominator of 1/n. The 180 degree rule gives 2 x fps (25 fps
 * is 1/50, 30 fps is 1/60). Under 50 Hz artificial light the nearest flicker-safe
 * speed, 1/50 or 1/100, is used instead.
 */
export function shutterDenominator(frameRate: number, artificialLight: ArtificialLight): number {
  const idealDenominator = Math.round(2 * frameRate)
  if (artificialLight === 'none') return idealDenominator
  return MAINS_50HZ_SHUTTERS.reduce((nearest, candidate) =>
    Math.abs(candidate - idealDenominator) < Math.abs(nearest - idealDenominator) ? candidate : nearest
  )
}

type Rgb = { r: number; g: number; b: number }

const MIN_KELVIN = 1000
const MAX_KELVIN = 40000

function channel(value: number): number {
  return Math.round(Math.min(255, Math.max(0, value)))
}

/**
 * Approximate RGB of a black body at `kelvin`, using Tanner Helland's curve fit
 * (tannerhelland.com, "Color Temperature to RGB"). It is meant for previews and
 * the white balance hint, not for colour measurement. 6600 K maps to white.
 */
export function kelvinToRgb(kelvin: number): Rgb {
  const temperature = Math.min(MAX_KELVIN, Math.max(MIN_KELVIN, kelvin)) / 100
  const red = temperature <= 66 ? 255 : 329.698727446 * (temperature - 60) ** -0.1332047592
  const green =
    temperature <= 66
      ? 99.4708025861 * Math.log(temperature) - 161.1195681661
      : 288.1221695283 * (temperature - 60) ** -0.0755148492
  const blue =
    temperature >= 66
      ? 255
      : temperature <= 19
        ? 0
        : 138.5177312231 * Math.log(temperature - 10) - 305.0447927307
  return { r: channel(red), g: channel(green), b: channel(blue) }
}
