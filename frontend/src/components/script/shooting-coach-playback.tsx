'use client'

import { Pause, Play, RotateCcw, Ruler, Volume2, VolumeX } from 'lucide-react'
import type { ShootingCoachLabels } from './shooting-coach'
import styles from './shooting-coach.module.css'
import { formatTime } from './shooting-coach-utils'

type PlaybackLabels = Pick<
  ShootingCoachLabels,
  'restart' | 'play' | 'pause' | 'measures' | 'mute' | 'unmute'
>

type ShootingCoachPlaybackProps = {
  labels: PlaybackLabels
  playing: boolean
  sound: boolean
  elapsed: number
  totalDuration: number
  measures: boolean
  /** Measures apply to the director and top views, not the camera view. */
  showMeasures: boolean
  onRestart: () => void
  onTogglePlayback: () => void
  onToggleSound: () => void
  onToggleMeasures: () => void
}

/** The stage's playback row: restart, play or pause, time, measures and sound. */
export function ShootingCoachPlayback({
  labels,
  playing,
  sound,
  elapsed,
  totalDuration,
  measures,
  showMeasures,
  onRestart,
  onTogglePlayback,
  onToggleSound,
  onToggleMeasures
}: ShootingCoachPlaybackProps) {
  return (
    <div className={styles.playback}>
      <button
        type="button"
        className={styles.stageButton}
        onClick={onRestart}
        aria-label={labels.restart}
        title={labels.restart}
      >
        <RotateCcw aria-hidden="true" />
      </button>
      <button
        type="button"
        className={styles.playButton}
        onClick={onTogglePlayback}
        data-coach-play=""
        aria-label={playing ? labels.pause : labels.play}
        title={playing ? labels.pause : labels.play}
      >
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
      <p className={styles.time}>
        {formatTime(elapsed)} / {formatTime(totalDuration)}
      </p>
      {showMeasures ? (
        <button
          type="button"
          className={styles.stageButton}
          onClick={onToggleMeasures}
          aria-pressed={measures}
          aria-label={labels.measures}
          title={labels.measures}
          data-coach-measures=""
        >
          <Ruler aria-hidden="true" />
        </button>
      ) : null}
      <button
        type="button"
        className={styles.stageButton}
        onClick={onToggleSound}
        aria-label={sound ? labels.mute : labels.unmute}
        title={sound ? labels.mute : labels.unmute}
      >
        {sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
      </button>
    </div>
  )
}
