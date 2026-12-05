'use client'

import {
  CAMERA_FOCAL_LENGTHS,
  CAMERA_SENSORS,
  type CameraSensor,
  FILMING_DEVICES,
  FILMING_FORMATS,
  FILMING_PLACES,
  type FilmingDevice,
  type FilmingFormat,
  type FilmingPlace,
  type FilmingSetup,
  PHONE_LENSES,
  PRESENTERS,
  type PhoneLens,
  type Presenter
} from '@/lib/filming-setup'
import { useTranslations } from 'next-intl'
import { ScriptChoiceChips } from './script-choice-chips'
import { useFilmingLabels } from './use-filming-labels'
import shared from './scripts-workspace.module.css'
import styles from './script-brief.module.css'

/** Equipment and frame format. They move the camera, never the written text. */
export function ScriptFilmingSetup({
  value,
  onChange
}: {
  value: FilmingSetup
  onChange: (patch: Partial<FilmingSetup>) => void
}) {
  const t = useTranslations('scriptGenerator.filming')
  const labels = useFilmingLabels()

  return (
    <>
      <ScriptChoiceChips
        id="script-device"
        label={t('deviceLabel')}
        options={FILMING_DEVICES.map((device) => ({
          value: device,
          label: t(`device.${device}`)
        }))}
        value={value.device}
        onValueChange={(device) => onChange({ device: device as FilmingDevice })}
      />
      {value.device === 'phone' && (
        <div className={shared.field}>
          <label htmlFor="script-phone-lens">{t('lensLabel')}</label>
          <select
            id="script-phone-lens"
            className={shared.control}
            value={value.phoneLens}
            onChange={(event) => onChange({ phoneLens: event.target.value as PhoneLens })}
          >
            {PHONE_LENSES.map((lens) => (
              <option key={lens} value={lens}>
                {labels.phoneLens(lens)}
              </option>
            ))}
          </select>
        </div>
      )}
      {value.device === 'camera' && (
        <div className={styles.pair}>
          <div className={shared.field}>
            <label htmlFor="script-sensor">{t('sensorLabel')}</label>
            <select
              id="script-sensor"
              className={shared.control}
              value={value.sensor}
              onChange={(event) => onChange({ sensor: event.target.value as CameraSensor })}
            >
              {CAMERA_SENSORS.map((sensor) => (
                <option key={sensor} value={sensor}>
                  {t(`sensor.${sensor}`)}
                </option>
              ))}
            </select>
          </div>
          <div className={shared.field}>
            <label htmlFor="script-focal-length">{t('lensLabel')}</label>
            <select
              id="script-focal-length"
              className={shared.control}
              value={value.focalLength}
              onChange={(event) => onChange({ focalLength: Number(event.target.value) })}
            >
              {CAMERA_FOCAL_LENGTHS.map((focalLength) => (
                <option key={focalLength} value={focalLength}>
                  {focalLength} mm
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      <ScriptChoiceChips
        id="script-format"
        label={t('formatLabel')}
        options={FILMING_FORMATS.map((format) => ({ value: format, label: format }))}
        value={value.format}
        onValueChange={(format) => onChange({ format: format as FilmingFormat })}
      />
      <ScriptChoiceChips
        id="script-presenter"
        label={t('presenterLabel')}
        options={PRESENTERS.map((presenter) => ({
          value: presenter,
          label: t(`presenter.${presenter}`)
        }))}
        value={value.presenter}
        onValueChange={(presenter) => onChange({ presenter: presenter as Presenter })}
      />
      <ScriptChoiceChips
        id="script-place"
        label={t('placeLabel')}
        options={FILMING_PLACES.map((place) => ({ value: place, label: t(`place.${place}`) }))}
        value={value.place}
        onValueChange={(place) => onChange({ place: place as FilmingPlace })}
      />
    </>
  )
}
