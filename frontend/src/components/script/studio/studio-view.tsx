'use client'

import { LoadingIndicator } from '@/components/ui/loading-indicator'
import type { CameraViewMode, CameraVisualization } from '@/lib/camera-visualization'
import { useLocale } from 'next-intl'
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { useStudio } from './studio-loader'
import styles from './studio-view.module.css'

const MAX_PIXEL_RATIO = 2

type StudioViewProps = {
  visualization: CameraVisualization
  view: CameraViewMode
  /** Playback position in seconds; 0 keeps the person still. */
  seconds?: number
  /** Distances and heights over the set; never in the camera view. */
  measures?: boolean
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
  label,
  errorLabel,
  children
}: StudioViewProps) {
  const { status, renderer } = useStudio(visualization.scene.presenter)
  const locale = useLocale()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width, height } = useCanvasSize(canvasRef)
  const aspect = view === 'camera' ? visualization.scene.frameAspect : undefined

  useLayoutEffect(() => {
    if (!renderer || !canvasRef.current || !width || !height) return
    renderer.draw(canvasRef.current, width, height, { visualization, view, seconds, measures, locale })
  }, [renderer, width, height, visualization, view, seconds, measures, locale])

  return (
    <div className={styles.view} data-studio={status}>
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
function useCanvasSize(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const measure = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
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
  }, [canvasRef])
  return size
}
