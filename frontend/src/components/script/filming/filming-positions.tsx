'use client'

import { type FilmingPosition, type ShootPlacement, sunWindowKindOf } from '@/lib/filming-day'
import { formatLocalTime } from '@/lib/sun-position'
import { useTranslations } from 'next-intl'
import shared from '../scripts-workspace.module.css'
import { useFilmingLabels } from '../use-filming-labels'
import { FilmingTakeRow } from './filming-take-row'
import type { FilmingDay } from './use-filming-day'
import styles from './filming-day.module.css'

type NumberedPosition = { position: FilmingPosition; number: number }
type PositionGroup = { key: string; shoot?: ShootPlacement; positions: NumberedPosition[] }

/** Consecutive planned positions at the same location share a group; positions are already ordered by location. */
function groupByLocation(positions: FilmingPosition[]): PositionGroup[] {
  const groups: PositionGroup[] = []
  positions.forEach((position, index) => {
    const numbered = { position, number: index + 1 }
    const last = groups.at(-1)
    const locationName = position.shoot?.locationName
    if (last && locationName !== undefined && last.shoot?.locationName === locationName) last.positions.push(numbered)
    else groups.push({ key: position.key, shoot: position.shoot, positions: [numbered] })
  })
  return groups
}

/** The camera positions of the day. With more than one location, each location heads its positions. */
export function FilmingPositions({
  day,
  onOpenScene
}: {
  day: FilmingDay
  onOpenScene: (key: string) => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const tLight = useTranslations('scriptGenerator.filmingDay.light')
  const tBrief = useTranslations('scriptGenerator.shootBrief')
  const labels = useFilmingLabels()
  const groups = groupByLocation(day.positions)
  const locationNames = new Set(day.positions.flatMap((position) => (position.shoot ? [position.shoot.locationName] : [])))
  const showLocations = locationNames.size > 1

  /** The sun window the setup is filmed in, with a note when the sun turns too far during it. */
  function windowTitle(position: FilmingPosition): string | null {
    const light = position.shoot?.light
    const kind = position.shoot && sunWindowKindOf(position.shoot.timeOfDay)
    if (!light || light.status !== 'fits' || !kind || !day.daylight) return null
    const zone = day.daylight.location.timeZone
    const sunWindow = tLight(kind, {
      from: formatLocalTime(light.window.start, zone),
      to: formatLocalTime(light.window.end, zone)
    })
    return light.steady ? sunWindow : `${sunWindow} · ${tLight('unsteady')}`
  }

  /** The sun window the chosen day does not have for this setup, if any. */
  function missingWindowOf(position: FilmingPosition) {
    if (position.shoot?.light.status !== 'missing') return undefined
    return sunWindowKindOf(position.shoot.timeOfDay)
  }

  function locationHeading(shoot: ShootPlacement) {
    return shoot.location.label.trim() || tBrief(`place.${shoot.location.place}`)
  }

  return (
    <div className={styles.positions}>
      {groups.map((group) => {
        // A position sits under its location heading only when the day shows locations.
        const Heading = showLocations && group.shoot ? 'h3' : 'h2'
        return (
          <div key={group.key} className={styles.locationGroup}>
            {showLocations && group.shoot && (
              <h2 className={styles.locationHeading} data-filming-location-heading="">
                {locationHeading(group.shoot)}
              </h2>
            )}
            {group.positions.map(({ position, number }) => {
              const windowText = windowTitle(position)
              return (
                <section key={position.key} className={`${shared.card} ${styles.position}`}>
                  <Heading>
                    {t('position', { number })} · {labels.shot(position.shot)}
                    {windowText && <span className={styles.window}> · {windowText}</span>}
                  </Heading>
                  {position.takes.map((take) => (
                    <FilmingTakeRow
                      key={take.key}
                      take={take}
                      state={day.takeState(take)}
                      showScript={day.scripts.length > 1}
                      missingWindow={missingWindowOf(position)}
                      onOpen={() => onOpenScene(take.key)}
                    />
                  ))}
                </section>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
