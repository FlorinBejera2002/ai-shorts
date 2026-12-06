'use client'

import { useTranslations } from 'next-intl'
import { useId } from 'react'
import {
  EQUIPMENT_FLAGS,
  type HelperCount,
  type PresenterCount,
  type Production,
  SHOOT_CATALOG,
  type ShootEquipment,
  type ShootMic,
  teamOperators,
  withEquipment,
  withMicrophone
} from '@/lib/shoot'
import { ScriptChoiceChips } from '../script-choice-chips'
import styles from '../script-brief.module.css'
import { ShootSwitchRow } from './shoot-switch-row'

const TEAM_SIZES: HelperCount[] = [0, 1, 2]

/** Who operates the camera, how many presenters, what the creator owns, and whether a minor is in frame. */
export function ShootTeamFields({
  production,
  onChange
}: {
  production: Production
  onChange: (patch: Partial<Production>) => void
}) {
  const t = useTranslations('scriptGenerator.shootBrief')
  const minorId = useId()
  const teamOptions = TEAM_SIZES.map((count) => ({ value: String(count), label: t(`team.${count}`) }))
  const presenterOptions = SHOOT_CATALOG.talentCounts.map((count) => ({
    value: String(count),
    label: t(`presenters.${count}`)
  }))
  const micOptions = SHOOT_CATALOG.mics.map((mic) => ({ value: mic, label: t(`mic.${mic}`) }))
  const equipment = production.equipment

  return (
    <>
      <ScriptChoiceChips
        id="shoot-team"
        label={t('teamLabel')}
        options={teamOptions}
        value={String(production.operators_available.helper_count)}
        onValueChange={(count) =>
          onChange({ operators_available: teamOperators(Number(count) as HelperCount) })
        }
      />
      <ScriptChoiceChips
        id="shoot-presenters"
        label={t('presentersLabel')}
        options={presenterOptions}
        value={String(production.talent_count)}
        onValueChange={(count) => onChange({ talent_count: Number(count) as PresenterCount })}
      />
      <ScriptChoiceChips
        id="shoot-mic"
        label={t('micLabel')}
        options={micOptions}
        value={equipment.mic[0] ?? SHOOT_CATALOG.defaultMic}
        onValueChange={(mic) => onChange({ equipment: withMicrophone(equipment, mic as ShootMic) })}
      />
      <EquipmentToggles equipment={equipment} onChange={(next) => onChange({ equipment: next })} />
      <ShootSwitchRow
        id={minorId}
        label={t('minorLabel')}
        checked={production.talent_minor}
        onCheckedChange={(talentMinor) => onChange({ talent_minor: talentMinor })}
      />
    </>
  )
}

/** Equipment toggles. Several can be on at once, so each chip is a pressed button. */
function EquipmentToggles({
  equipment,
  onChange
}: {
  equipment: ShootEquipment
  onChange: (equipment: ShootEquipment) => void
}) {
  const t = useTranslations('scriptGenerator.shootBrief')
  const labelId = useId()

  return (
    <div className={styles.chipField}>
      <span id={labelId} className={styles.groupLabel}>
        {t('equipmentLabel')}
      </span>
      <div role="group" aria-labelledby={labelId} className={styles.chips}>
        {EQUIPMENT_FLAGS.map((flag) => {
          const on = equipment[flag]
          return (
            <button
              key={flag}
              type="button"
              aria-pressed={on}
              className={styles.chip}
              onClick={() => onChange(withEquipment(equipment, flag, !on))}
            >
              {t(`equipment.${flag}`)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
