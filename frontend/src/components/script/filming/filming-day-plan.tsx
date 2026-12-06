'use client'

import { type FilmingTake, sunWindowKindOf } from '@/lib/filming-day'
import { formatLocalTime } from '@/lib/sun-position'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'
import shared from '../scripts-workspace.module.css'
import type { ScheduleBlock, ScheduleDay, ScheduleRow } from './filming-plan'
import type { FilmingDay } from './use-filming-day'
import styles from './filming-day.module.css'
import { outlineButtonClass } from './filming-buttons'

const MS_PER_MINUTE = 60_000

/** The day a scene moves to from where it is: the next day, or back to the first. */
function otherDay(current: number) {
  return current === 1 ? 2 : 1
}

/** The planned order of the shoot, day by day: scenes with their travel and breaks, then what waits. */
export function FilmingDayPlan({ day }: { day: FilmingDay }) {
  const t = useTranslations('scriptGenerator.filmingDay.plan')
  const { schedule } = day

  return (
    <section className={`${shared.card} ${styles.plan}`} data-filming-plan="">
      <h2 className={styles.cardTitle}>{t('title')}</h2>
      {schedule ? (
        schedule.days.map((planDay) => (
          <PlanDay key={planDay.day} day={day} planDay={planDay} timeZone={schedule.timeZone} />
        ))
      ) : (
        <p className={styles.daylightEmpty}>{t('noDate')}</p>
      )}
    </section>
  )
}

function PlanDay({ day, planDay, timeZone }: { day: FilmingDay; planDay: ScheduleDay; timeZone: string }) {
  const t = useTranslations('scriptGenerator.filmingDay.plan')
  const locale = useLocale()
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
    [locale]
  )
  const dateLabel = dateFormat.format(new Date(`${planDay.date}T12:00:00Z`))

  return (
    <div className={styles.planDay} data-filming-plan-day={planDay.day}>
      <h3>
        {t('day', { number: planDay.day })} · {dateLabel}
      </h3>
      {planDay.rows.length === 0 && planDay.blocked.length === 0 ? (
        <p className={styles.daylightEmpty}>{t('emptyDay')}</p>
      ) : (
        <ol className={styles.planRows}>
          {planDay.rows.map((row) => (
            <PlanRowItem key={rowKey(row)} day={day} row={row} timeZone={timeZone} />
          ))}
        </ol>
      )}
      {planDay.blocked.length > 0 && (
        <div className={styles.planBlocked} data-filming-plan-blocked="">
          <h4>{t('blockedTitle')}</h4>
          <ul>
            {planDay.blocked.map((block) => (
              <BlockedItem key={block.take.key} day={day} block={block} timeZone={timeZone} />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function rowKey(row: ScheduleRow) {
  return row.kind === 'scene' ? row.take.key : `${row.kind}-${row.start.getTime()}`
}

function PlanRowItem({ day, row, timeZone }: { day: FilmingDay; row: ScheduleRow; timeZone: string }) {
  const t = useTranslations('scriptGenerator.filmingDay.plan')
  const span = `${formatLocalTime(row.start, timeZone)}–${formatLocalTime(row.end, timeZone)}`
  const minutes = Math.round((row.end.getTime() - row.start.getTime()) / MS_PER_MINUTE)

  if (row.kind !== 'scene') {
    return (
      <li className={styles.planTransit} data-filming-plan-row={row.kind}>
        <span className={styles.planTime}>{span}</span>
        <span>{t(row.kind, { minutes })}</span>
      </li>
    )
  }
  return (
    <li className={styles.planScene} data-filming-plan-row="scene" data-filming-plan-scene={row.take.key}>
      <span className={styles.planTime}>{span}</span>
      <SceneTitle day={day} take={row.take} />
      <MoveButton day={day} take={row.take} />
    </li>
  )
}

function BlockedItem({ day, block, timeZone }: { day: FilmingDay; block: ScheduleBlock; timeZone: string }) {
  return (
    <li className={styles.planScene} data-filming-plan-blocked-scene={block.take.key}>
      <BlockReason block={block} timeZone={timeZone} />
      <SceneTitle day={day} take={block.take} />
      <MoveButton day={day} take={block.take} />
    </li>
  )
}

/** Why a scene is not placed: a guardian's consent, or a light window it does not fit in. */
function BlockReason({ block, timeZone }: { block: ScheduleBlock; timeZone: string }) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const kind = block.take.planned && sunWindowKindOf(block.take.planned.timeOfDay)
  const text =
    block.reason === 'outside_window' && block.window
      ? t('plan.overflow.outside_window', {
          window: kind ? t('windowName.' + kind) : '',
          from: formatLocalTime(block.window.start, timeZone),
          to: formatLocalTime(block.window.end, timeZone)
        })
      : t('plan.overflow.' + block.reason)
  return <span className={styles.planReason}>{text}</span>
}

function SceneTitle({ day, take }: { day: FilmingDay; take: FilmingTake }) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const tBrief = useTranslations('scriptGenerator.shootBrief')
  const location = take.planned?.location
  const place = location ? location.label.trim() || tBrief(`place.${location.place}`) : ''
  return (
    <span className={styles.planSceneTitle}>
      {t('scene', { number: take.order + 1 })}
      {place && ` · ${place}`}
      {day.scripts.length > 1 && ` · ${take.scriptTitle}`}
    </span>
  )
}

function MoveButton({ day, take }: { day: FilmingDay; take: FilmingTake }) {
  const t = useTranslations('scriptGenerator.filmingDay.plan')
  const target = otherDay(day.dayOf(take))
  return (
    <button
      type="button"
      className={`${outlineButtonClass} ${styles.planMove}`}
      onClick={() => day.moveTake(take, target)}
      data-filming-move=""
    >
      {t('move', { day: target })}
    </button>
  )
}
