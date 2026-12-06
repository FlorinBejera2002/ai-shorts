'use client'

import { type CoachEnvironment, type SunRelationOverride, coachEnvironment } from '@/lib/coach-environment'
import { type Daylight, type LightCheck, filmingDaylight, lightCheck } from '@/lib/filming-schedule'
import { LIGHT_PRESETS } from '@/lib/light-presets'
import { type Production, type Shoot, type TimeOfDay } from '@/lib/shoot'
import { sunPositionAt } from '@/lib/sun-position'
import { useMemo, useState } from 'react'

/** The light a person picked on the coach for one scene. Unset fields keep the scene's own plan. */
type LightChoice = { scene: number; timeOfDay?: TimeOfDay; sunOverride?: SunRelationOverride }

export type CoachLight = {
  timeOfDay: TimeOfDay
  sunOverride: SunRelationOverride | undefined
  /** The scene's light for the 3D stage; null for a scene without a shoot plan. */
  environment: CoachEnvironment | null
  /** The sun window the time of day needs on the chosen date. */
  check: LightCheck
  /** Time zone of the chosen date's city, for the window titles. */
  timeZone: string | undefined
  setTimeOfDay: (timeOfDay: TimeOfDay) => void
  setSunOverride: (sunOverride: SunRelationOverride | undefined) => void
}

/**
 * The coach's light for the active scene: its time of day and sun, previewed
 * without changing the script. The sun is computed on the client from the date
 * and city of the production plan.
 */
export function useCoachLight({
  shoot,
  sceneIndex,
  lensYaw,
  production
}: {
  shoot: Shoot | undefined
  sceneIndex: number
  /** The lens direction of the active scene's camera; undefined when there is no scene. */
  lensYaw: number | undefined
  production: Production | undefined
}): CoachLight {
  const [choice, setChoice] = useState<LightChoice | null>(null)
  const activeChoice = choice?.scene === sceneIndex ? choice : null
  const timeOfDay = activeChoice?.timeOfDay ?? shoot?.time_of_day ?? 'indoor'
  const sunOverride = activeChoice?.sunOverride
  const date = production?.date ?? ''
  const cityId = production?.city_id
  const daylight = useMemo<Daylight | null>(
    () => (date && cityId ? filmingDaylight({ date, cityId }) : null),
    [date, cityId]
  )
  const environment = useMemo<CoachEnvironment | null>(() => {
    if (!shoot) return null
    return coachEnvironment({
      presets: LIGHT_PRESETS,
      shoot: { ...shoot, time_of_day: timeOfDay },
      production,
      camera: lensYaw === undefined ? undefined : { yaw: lensYaw, pitch: 0 },
      sun: daylight
        ? {
            day: daylight.sun,
            positionAt: (instant) => sunPositionAt(daylight.location, instant)
          }
        : undefined,
      sunOverride
    })
  }, [shoot, timeOfDay, production, lensYaw, daylight, sunOverride])

  return {
    timeOfDay,
    sunOverride,
    environment,
    check: lightCheck(timeOfDay, daylight),
    timeZone: daylight?.location.timeZone,
    setTimeOfDay: (nextTimeOfDay) =>
      setChoice({ scene: sceneIndex, timeOfDay: nextTimeOfDay, sunOverride }),
    setSunOverride: (nextSunOverride) =>
      setChoice({ scene: sceneIndex, timeOfDay: activeChoice?.timeOfDay, sunOverride: nextSunOverride })
  }
}
