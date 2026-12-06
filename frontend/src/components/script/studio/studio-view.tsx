'use client'

import { LoadingIndicator } from '@/components/ui/loading-indicator'
import type { CameraViewMode, CameraVisualization } from '@/lib/camera-visualization'
import type { CoachEnvironment } from '@/lib/coach-environment'
import { FULL_FRAME_BUDGET, type FrameBudget, type FrameQuality, recordFrame } from '@/lib/frame-budget'
import type { Rig } from '@/lib/shoot'
import { useLocale } from 'next-intl'
import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { StudioFallback } from './studio-fallback'
import { useStudio } from './studio-loader'
import type { OperatorMotion } from './studio-operator'
import styles from './studio-view.module.css'

const MAX_PIXEL_RATIO = 2
/** Touch screens draw the set views at a lower density, which keeps the frame rate up. The studio keeps MAX_PIXEL_RATIO. */
const TOUCH_PIXEL_RATIO = 1.5
const TOUCH_QUERY = '(pointer: coarse)'

type StudioViewProps = {
  visualization: CameraVisualization
  view: CameraViewMode
  /** Playback position in seconds; 0 keeps the person still. */
  seconds?: number
  /** Distances and heights over the set; never in the camera view. */
  measures?: boolean
  /** The place filmed. Absent for the studio. */
  environment?: CoachEnvironment
  /** The rig that holds the device; a tripod is drawn when absent. */
  rig?: Rig
  /** The walked route of a moving camera, drawn in the director and plan views. */
  motion?: OperatorMotion
  /** Omitted for thumbnails, whose control already has a name. */
  label?: string
  errorLabel?: string
  /** Laid over the recorded frame. */
  children?: ReactNode
  /** Beside the recorded frame, clear of the person; over its edge when the frame fills the view. */
  aside?: ReactNode
}

/** A view of the 3D studio. The camera view keeps the proportions of the frame. */
export function StudioView({
  visualization,
  view,
  seconds = 0,
  measures = false,
  environment,
  motion,
  rig,
  label,
  errorLabel,
  children,
  aside
}: StudioViewProps) {
  const kind = environment?.kind ?? 'studio'
  const { status, renderer, unsupported, photoReady } = useStudio(visualization.scene.presenter, environment)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useStudioDraw(canvasRef, renderer, kind === 'studio', {
    visualization,
    view,
    seconds,
    measures,
    environment,
    motion,
    rig,
    photoReady
  })
  const aspect = view === 'camera' ? visualization.scene.frameAspect : undefined
  const showPlan = status === 'failed' && unsupported
  const ready = status === 'ready'
  const frameWidth = aspect ? `min(100cqw, calc(100cqh * ${aspect}))` : undefined

  return (
    <div
      className={styles.view}
      data-studio={status}
      data-studio-motion={motion ? '' : undefined}
      style={frameWidth ? ({ '--frame-width': frameWidth } as React.CSSProperties) : undefined}
    >
      {showPlan ? (
        <StudioFallback visualization={visualization} motion={motion} label={label} errorLabel={errorLabel} />
      ) : null}
      <StudioFrame canvasRef={canvasRef} aspect={aspect} frameWidth={frameWidth} hidden={showPlan} label={label}>
        {ready ? children : null}
      </StudioFrame>
      {ready && aside && !showPlan ? <div className={styles.aside}>{aside}</div> : null}
      <StudioStatus status={status} label={label} errorLabel={showPlan ? undefined : errorLabel} />
    </div>
  )
}

type StudioFrameProps = {
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  /** Set for the camera view, which keeps the proportions of the recorded frame. */
  aspect?: number
  frameWidth?: string
  hidden: boolean
  label?: string
  children?: ReactNode
}

/** The canvas, either filling the view or kept to the recorded frame, with what is laid over it. */
function StudioFrame({ canvasRef, aspect, frameWidth, hidden, label, children }: StudioFrameProps) {
  return (
    <div
      className={aspect ? styles.frame : styles.fill}
      style={aspect ? { aspectRatio: aspect, width: frameWidth } : undefined}
      data-studio-frame=""
      hidden={hidden}
    >
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      />
      {children}
    </div>
  )
}

/** The loading mark while the studio loads, or the error text when it failed without a plan view. */
function StudioStatus({ status, label, errorLabel }: { status: StudioStatusKind; label?: string; errorLabel?: string }) {
  if (label && (status === 'idle' || status === 'loading')) return <LoadingIndicator className={styles.loading} />
  if (errorLabel && status === 'failed') {
    return (
      <p className={styles.error} role="status">
        {errorLabel}
      </p>
    )
  }
  return null
}

type StudioStatusKind = ReturnType<typeof useStudio>['status']
type StudioRenderer = NonNullable<ReturnType<typeof useStudio>['renderer']>
type DrawInput = Pick<StudioViewProps, 'visualization' | 'view' | 'environment' | 'motion' | 'rig'> & {
  seconds: number
  measures: boolean
  /** The place's photo is ready to replace its procedural set, so the view is drawn again. */
  photoReady: boolean
}

/** Draws the shot into the canvas whenever it or the canvas size changes, at the current frame quality. */
function useStudioDraw(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  renderer: StudioRenderer | null | undefined,
  isStudio: boolean,
  { visualization, view, seconds, measures, environment, motion, rig, photoReady }: DrawInput
) {
  const locale = useLocale()
  const { width, height } = useCanvasSize(canvasRef, isStudio)
  const { quality, reportDraw } = useFrameQuality()
  useLayoutEffect(() => {
    if (!renderer || !canvasRef.current || !width || !height) return
    const started = performance.now()
    renderer.draw(canvasRef.current, width, height, {
      visualization,
      view,
      seconds,
      measures,
      locale,
      environment,
      rig,
      motion,
      quality
    })
    reportDraw(started)
  }, [
    canvasRef,
    renderer,
    width,
    height,
    visualization,
    view,
    seconds,
    measures,
    locale,
    environment,
    motion,
    rig,
    quality,
    photoReady,
    reportDraw
  ])
}

/**
 * The view's draw quality, lowered while its draws run slower than 30 fps. Each draw
 * is timed; the budget decides the quality of the next one.
 */
function useFrameQuality() {
  const [quality, setQuality] = useState<FrameQuality>('full')
  const budget = useRef<FrameBudget>(FULL_FRAME_BUDGET)
  const reportDraw = useCallback((started: number) => {
    const finished = performance.now()
    budget.current = recordFrame(budget.current, { at: finished, costMs: finished - started })
    setQuality(budget.current.quality)
  }, [])
  return { quality, reportDraw }
}

/** Drawing size in device pixels, known before the first paint. */
function useCanvasSize(canvasRef: React.RefObject<HTMLCanvasElement | null>, isStudio: boolean) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const measure = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, pixelRatioLimit(isStudio))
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
  }, [canvasRef, isStudio])
  return size
}

/** The studio keeps full density on every device; set views on a touch screen draw at 1.5. */
function pixelRatioLimit(isStudio: boolean) {
  if (isStudio) return MAX_PIXEL_RATIO
  return window.matchMedia(TOUCH_QUERY).matches ? TOUCH_PIXEL_RATIO : MAX_PIXEL_RATIO
}
