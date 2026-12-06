'use client'

import { Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import {
  SHOOT_CATALOG,
  type ShootLocation,
  type ShootPlace,
  createLocation,
  isOutdoorLocation
} from '@/lib/shoot'
import { ScriptChoiceChips } from '../script-choice-chips'
import shared from '../scripts-workspace.module.css'
import styles from '../script-brief.module.css'
import { ShootLocationOptions } from './shoot-location-options'
import { ShootSwitchRow } from './shoot-switch-row'

/** The places the script is filmed at, one card each, up to the catalog limit. */
export function ShootLocations({
  locations,
  onChange
}: {
  locations: ShootLocation[]
  onChange: (locations: ShootLocation[]) => void
}) {
  const t = useTranslations('scriptGenerator.shootBrief')

  function replace(id: string, patch: Partial<ShootLocation>) {
    onChange(locations.map((location) => (location.id === id ? { ...location, ...patch } : location)))
  }

  return (
    <div className={styles.locationList} data-shoot-locations="">
      {locations.map((location, index) => (
        <ShootLocationCard
          key={location.id}
          location={location}
          number={index + 1}
          removable={locations.length > 1}
          onChange={(patch) => replace(location.id, patch)}
          onRemove={() => onChange(locations.filter((candidate) => candidate.id !== location.id))}
        />
      ))}
      {locations.length < SHOOT_CATALOG.maxLocations && (
        <button
          type="button"
          className={styles.addLocation}
          data-shoot-add-location=""
          onClick={() => onChange([...locations, createLocation(locations)])}
        >
          <Plus aria-hidden="true" />
          {t('addLocation')}
        </button>
      )}
    </div>
  )
}

function ShootLocationCard({
  location,
  number,
  removable,
  onChange,
  onRemove
}: {
  location: ShootLocation
  number: number
  removable: boolean
  onChange: (patch: Partial<ShootLocation>) => void
  onRemove: () => void
}) {
  const t = useTranslations('scriptGenerator.shootBrief')
  const labelId = useId()
  const publicId = useId()
  const placeOptions = SHOOT_CATALOG.places.map((place) => ({ value: place, label: t(`place.${place}`) }))

  return (
    <div className={styles.locationCard} data-shoot-location={location.id}>
      <div className={styles.locationHeader}>
        <span className={styles.groupLabel}>{t('locationTitle', { count: number })}</span>
        {removable && (
          <button
            type="button"
            className={styles.removeLocation}
            aria-label={t('removeLocation')}
            onClick={onRemove}
          >
            <X aria-hidden="true" />
          </button>
        )}
      </div>
      <div className={shared.field}>
        <label htmlFor={labelId}>{t('locationName')}</label>
        <input
          id={labelId}
          className={shared.control}
          value={location.label}
          maxLength={80}
          placeholder={t('locationNamePlaceholder')}
          onChange={(event) => onChange({ label: event.target.value })}
        />
      </div>
      <ScriptChoiceChips
        id={`shoot-place-${location.id}`}
        label={t('placeLabel')}
        options={placeOptions}
        value={location.place}
        onValueChange={(place) => onChange({ place: place as ShootPlace })}
      />
      <ShootSwitchRow
        id={publicId}
        label={t('publicLabel')}
        checked={location.public}
        onCheckedChange={(isPublic) => onChange({ public: isPublic })}
      />
      <ShootLocationOptions location={location} outdoor={isOutdoorLocation(location)} onChange={onChange} />
    </div>
  )
}
