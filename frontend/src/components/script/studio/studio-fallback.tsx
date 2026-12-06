'use client'

import type { CameraVisualization } from '@/lib/camera-visualization'
import { useMemo } from 'react'
import type { OperatorMotion } from './studio-operator'
import { studioPlan, type PlanPoint, type StudioPlan } from './studio-plan'
import styles from './studio-fallback.module.css'

/** Sizes in the studio's metres, so the drawing keeps its proportions at any width. */
const SUBJECT_RADIUS_M = 0.22
const LIGHT_RADIUS_M = 0.12
const MARK_RADIUS_M = 0.16
const MARK_FONT_M = 0.22
const CAMERA_LENGTH_M = 0.42
const CAMERA_WIDTH_M = 0.26

type StudioFallbackProps = {
  visualization: CameraVisualization
  motion?: OperatorMotion
  /** The view's name, read by screen readers. */
  label?: string
  /** Explains why the 3D studio is missing; shown under the plan. */
  errorLabel?: string
}

/** The coach's 2D plan, drawn when the browser cannot create a WebGL context. */
export function StudioFallback({ visualization, motion, label, errorLabel }: StudioFallbackProps) {
  const plan = useMemo(() => studioPlan(visualization, motion?.path.marks), [visualization, motion])
  const { viewBox } = plan
  return (
    <div className={styles.plan} data-studio-plan="">
      <svg
        className={styles.drawing}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <FieldOfView plan={plan} />
        <Route plan={plan} />
        <Light point={plan.light} />
        <Subject point={plan.subject} />
        <Camera plan={plan} />
        {plan.marks.map((mark) => (
          <Mark key={mark.id} id={mark.id} point={mark.point} />
        ))}
      </svg>
      {errorLabel ? (
        <p className={styles.caption} role="status">
          {errorLabel}
        </p>
      ) : null}
    </div>
  )
}

function FieldOfView({ plan }: { plan: StudioPlan }) {
  const { apex, left, right } = plan.fieldOfView
  return <polygon className={styles.fieldOfView} points={[apex, left, right].map(toSvg).join(' ')} />
}

function Route({ plan }: { plan: StudioPlan }) {
  if (plan.marks.length === 0) return null
  return <polyline className={styles.route} points={plan.marks.map((mark) => toSvg(mark.point)).join(' ')} />
}

function Light({ point }: { point: PlanPoint }) {
  return <circle className={styles.light} cx={point.x} cy={point.y} r={LIGHT_RADIUS_M} />
}

function Subject({ point }: { point: PlanPoint }) {
  return <circle className={styles.subject} cx={point.x} cy={point.y} r={SUBJECT_RADIUS_M} />
}

function Camera({ plan }: { plan: StudioPlan }) {
  const { position, angleDeg } = plan.camera
  return (
    <g transform={`translate(${position.x} ${position.y}) rotate(${angleDeg})`}>
      <rect
        className={styles.camera}
        x={-CAMERA_LENGTH_M / 2}
        y={-CAMERA_WIDTH_M / 2}
        width={CAMERA_LENGTH_M}
        height={CAMERA_WIDTH_M}
        rx={CAMERA_WIDTH_M / 4}
      />
    </g>
  )
}

function Mark({ id, point }: { id: string; point: PlanPoint }) {
  return (
    <g className={styles.mark}>
      <circle cx={point.x} cy={point.y} r={MARK_RADIUS_M} />
      <text x={point.x} y={point.y} fontSize={MARK_FONT_M}>
        {id}
      </text>
    </g>
  )
}

function toSvg(point: PlanPoint) {
  return `${point.x},${point.y}`
}
