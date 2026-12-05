'use client'

import { useTranslations } from 'next-intl'
import {
  type Crowd,
  type Noise,
  type PermitStatus,
  SHOOT_CATALOG,
  type ShootLocation
} from '@/lib/shoot'
import { ScriptChoiceChips } from '../script-choice-chips'

/** Noise and crowd of one location, and its permit when it is outdoors or public. */
export function ShootLocationOptions({
  location,
  outdoor,
  onChange
}: {
  location: ShootLocation
  outdoor: boolean
  onChange: (patch: Partial<ShootLocation>) => void
}) {
  const t = useTranslations('scriptGenerator.shootBrief')
  const noiseOptions = SHOOT_CATALOG.noise.map((noise) => ({ value: noise, label: t(`noise.${noise}`) }))
  const crowdOptions = SHOOT_CATALOG.crowd.map((crowd) => ({ value: crowd, label: t(`crowd.${crowd}`) }))
  const permitOptions = SHOOT_CATALOG.permitStatus.map((status) => ({
    value: status,
    label: t(`permit.${status}`)
  }))

  return (
    <>
      <ScriptChoiceChips
        id={`shoot-noise-${location.id}`}
        label={t('noiseLabel')}
        options={noiseOptions}
        value={location.noise}
        onValueChange={(noise) => onChange({ noise: noise as Noise })}
      />
      <ScriptChoiceChips
        id={`shoot-crowd-${location.id}`}
        label={t('crowdLabel')}
        options={crowdOptions}
        value={location.crowd}
        onValueChange={(crowd) => onChange({ crowd: crowd as Crowd })}
      />
      {outdoor && (
        <ScriptChoiceChips
          id={`shoot-permit-${location.id}`}
          label={t('permitLabel')}
          options={permitOptions}
          value={location.permit_status}
          onValueChange={(status) => onChange({ permit_status: status as PermitStatus })}
        />
      )}
    </>
  )
}
