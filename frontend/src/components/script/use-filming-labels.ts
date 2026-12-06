'use client'

import {
  type FilmingSetup,
  type ShotId,
  activePhoneLens
} from '@/lib/filming-setup'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'

const LIGHTING = [
  'soft_key_left',
  'window_right',
  'dramatic_backlight',
  'flat_daylight',
  'product_softbox'
] as const
const EMOTIONS = [
  'confident',
  'warm',
  'excited',
  'calm',
  'urgent',
  'playful',
  'authoritative'
] as const

/** Translated names for the filming tokens stored in a script. */
export function useFilmingLabels() {
  const t = useTranslations('scriptGenerator.filming')
  const locale = useLocale()

  return useMemo(() => {
    const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
    /** Older scripts may hold free text instead of a known token. */
    function known<T extends string>(tokens: readonly T[], group: string, value: string) {
      const key = value.trim().toLowerCase().replace(/[\s-]+/g, '_')
      const match = tokens.find((token) => token === key)
      return match ? t(`${group}.${match}` as 'lighting.window_right') : value.replace(/_/g, ' ')
    }
    function phoneLens(lens: FilmingSetup['phoneLens']) {
      const zoom = /^([\d.]+)x$/.exec(lens)
      return zoom ? `${decimal.format(Number(zoom[1]))}×` : t(`phoneLens.${lens}`)
    }
    return {
      phoneLens,
      metres: (value: number) => decimal.format(value),
      shot: (id: ShotId) => t(`shot.${id}`),
      lens: (shot: ShotId, setup: FilmingSetup) => {
        if (setup.device === 'phone') return phoneLens(activePhoneLens(shot, setup))
        if (setup.device === 'camera') return `${setup.focalLength} mm`
        return t(`device.${setup.device}`)
      },
      lighting: (value: string) => known(LIGHTING, 'lighting', value),
      emotion: (value: string) => known(EMOTIONS, 'emotion', value)
    }
  }, [locale, t])
}
