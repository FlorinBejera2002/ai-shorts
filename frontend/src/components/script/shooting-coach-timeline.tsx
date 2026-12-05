'use client'

import { type KeyboardEvent, useRef } from 'react'
import type { CoachScene, ShootingCoachLabels } from './shooting-coach'
import { clamp, formatLabel, sceneDuration } from './shooting-coach-utils'
import styles from './shooting-coach.module.css'

/** The scenes as a proportional timeline; arrow keys and Home/End move between them. */
export function ShootingCoachTimeline({
  scenes,
  labels,
  activeIndex,
  elapsed,
  sceneStarts,
  onSeek
}: {
  scenes: CoachScene[]
  labels: Pick<ShootingCoachLabels, 'timeline' | 'timelineScene' | 'seconds'>
  activeIndex: number
  /** Playback time on the whole script's clock. */
  elapsed: number
  sceneStarts: number[]
  onSeek: (index: number) => void
}) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([])

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = scenes.length - 1
    const nextIndex = KEY_TARGETS[event.key]?.(index, last)
    if (nextIndex === undefined) return
    event.preventDefault()
    onSeek(nextIndex)
    buttons.current[nextIndex]?.focus()
  }

  return (
    <nav className={styles.timeline} aria-label={labels.timeline}>
      {scenes.map((item, index) => {
        const current = index === activeIndex
        const name = formatLabel(labels.timelineScene, { number: index + 1 })
        const progress = clamp(((elapsed - (sceneStarts[index] ?? 0)) / sceneDuration(item)) * 100, 0, 100)
        return (
          <button
            key={String(item.scene_number) + '-' + String(index)}
            ref={(element) => {
              buttons.current[index] = element
            }}
            type="button"
            data-coach-scene={index}
            onClick={() => onSeek(index)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={styles.timelineScene}
            style={{ flexGrow: sceneDuration(item) }}
            aria-label={name}
            aria-current={current ? 'step' : undefined}
            tabIndex={current ? 0 : -1}
          >
            <span className={styles.timelineName}>{name}</span>
            <span className={styles.timelineNumber} aria-hidden="true">
              {index + 1}
            </span>
            <span className={styles.timelineDuration}>{formatLabel(labels.seconds, { count: sceneDuration(item) })}</span>
            {current ? <span className={styles.progress} style={{ width: String(progress) + '%' }} /> : null}
          </button>
        )
      })}
    </nav>
  )
}

/** The scene an arrow or Home/End key moves to, from the scene at `index` of `last`. */
const KEY_TARGETS: Record<string, (index: number, last: number) => number> = {
  ArrowRight: (index, last) => Math.min(last, index + 1),
  ArrowDown: (index, last) => Math.min(last, index + 1),
  ArrowLeft: (index) => Math.max(0, index - 1),
  ArrowUp: (index) => Math.max(0, index - 1),
  Home: () => 0,
  End: (_index, last) => last
}
