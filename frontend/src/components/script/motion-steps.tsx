'use client'

import type { MotionStepLine } from '@/lib/motion-coach'
import type { MotionLabels } from './use-motion-labels'
import styles from './shooting-coach.module.css'

/** The numbered steps of a move, with the active one marked when the playback has a time. */
export function MotionStepList({
  lines,
  labels,
  activeIndex,
  className
}: {
  lines: MotionStepLine[]
  labels: MotionLabels
  /** The step the playback is in; omitted where no playback runs, as on the filming day. */
  activeIndex?: number
  className?: string
}) {
  return (
    <ol className={className ?? styles.motionSteps} data-coach-steps="">
      {lines.map((line, index) => {
        const active = index === activeIndex
        return (
          <li key={`${line.kind}-${line.mark}-${line.startSeconds}`} data-active={active} aria-current={active ? 'step' : undefined}>
            <span>{index + 1} · {labels.step(line)}</span>
          </li>
        )
      })}
    </ol>
  )
}
