'use client'

import { LoadingIndicator } from '@/components/ui/loading-indicator'
import type { CameraViewMode, CameraVisualization } from '@/lib/camera-visualization'
import type { CoachEnvironment } from '@/lib/coach-environment'
import { useLocale } from 'next-intl'
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { useStudio } from './studio-loader'
import type { OperatorMotion } from './studio-operator'
import styles from './studio-view.module.css'

const MAX_PIXEL_RATIO = 2
/** Phones draw a set, which is more geometry and light than the studio, at a lower density. */
const MOBILE_SET_PIXEL_RATIO = 1.5

type StudioViewProps = {
  visualization: CameraVisualization
  view: CameraViewMode
  /** Playback position in seconds; 0 keeps the person still. */
  seconds?: number
  /** Distances and heights over the set; never in the camera view. */
  measures?: boolean
  /** The place filmed. Absent for the studio. */
  environment?: CoachEnvironment
  /** The walked route of a moving camera, drawn in the director and plan views. */
  motion?: OperatorMotion
  /** Omitted for thumbnails, whose control already has a name. */
  label?: string
  errorLabel?: string
  /** Laid over the recorded frame. */
  children?: ReactNode
}

/** A view of the 3D studio. The camera view keeps the proportions of the frame. */
export function StudioView({
  visualization,
  view,
  seconds = 0,
  measures = false,
  environment,
  motion,
  label,
  errorLabel,
  children
}: StudioViewProps) {
  const kind = environment?.kind ?? 'studio'
  const { status, renderer } = useStudio(visualization.scene.presenter, kind)
  const locale = useLocale()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width, height } = useCanvasSize(canvasRef, kind !== 'studio')
  const aspect = view === 'camera' ? visualization.scene.frameAspect : undefined

  useLayoutEffect(() => {
    if (!renderer || !canvasRef.current || !width || !height) return
    renderer.draw(canvasRef.current, width, height, {
      visualization,
      view,
      seconds,
      measures,
      locale,
      environment,
      motion
    })
  }, [renderer, width, height, visualization, view, seconds, measures, locale, environment, motion])

  return (
    <div className={styles.view} data-studio={status} data-studio-motion={motion ? '' : undefined}>
      <div
        className={aspect ? styles.frame : styles.fill}
        style={
          aspect ? { aspectRatio: aspect, width: `min(100cqw, calc(100cqh * ${aspect}))` } : undefined
        }
        data-studio-frame=""
      >
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          role={label ? 'img' : undefined}
          aria-label={label}
          aria-hidden={label ? undefined : true}
        />
        {status === 'ready' ? children : null}
      </div>
      {label && (status === 'idle' || status === 'loading') ? (
        <LoadingIndicator className={styles.loading} />
      ) : null}
      {errorLabel && status === 'failed' ? (
        <p className={styles.error} role="status">
          {errorLabel}
        </p>
      ) : null}
    </div>
  )
}

/** Drawing size in device pixels, known before the first paint. */
function useCanvasSize(canvasRef: React.RefObject<HTMLCanvasElement | null>, sets: boolean) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const measure = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, pixelRatioLimit(sets))
      const width = Math.round(canvas.clientWidth * ratio)
      const height = Math.round(canvas.clientHeight * ratio)
      setSize((current) =>
        current.width === width && current.height === height ? current : { width, height }
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [canvasRef, sets])
  return size
}

/** The studio keeps full density everywhere; sets are capped on touch screens. */
function pixelRatioLimit(sets: boolean) {
  if (!sets) return MAX_PIXEL_RATIO
  return window.matchMedia('(pointer: coarse)').matches ? MOBILE_SET_PIXEL_RATIO : MAX_PIXEL_RATIO
}
