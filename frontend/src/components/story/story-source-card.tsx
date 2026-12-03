import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { useLocale } from 'next-intl'
import { AlertTriangle, Check, Clock, RefreshCw, Upload, X } from 'lucide-react'
import { useStoryLanguage } from './use-story-language'
import {
  type SourceRow,
  type SourceRowState,
  sourceRowName,
  sourceRowState,
  sourceUploadPercent
} from './story-source-model'
import { SourceThumb } from './story-source-thumb'
import styles from './story-sources.module.css'

interface SourceGripHandlers {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

interface Props {
  row: SourceRow
  /** 0-based place in the grid as shown, including while a card is being moved. */
  order: number
  lifted: boolean
  /** Index among saved assets; present only for cards that can be reordered. */
  sourceIndex?: number
  /** Drag handlers, or undefined while this card cannot be moved. */
  grip?: SourceGripHandlers
  /** Removal is hidden while the project is locked. */
  locked: boolean
  onRemove: () => void
  onRetry: () => void
  onReplace: () => void
  onMetadata: (seconds: number) => void
}

const testIDs = {
  asset: 'validated-source',
  upload: 'pending-source',
  rejected: 'rejected-source'
} as const

/** One footage card: the image, its upload state and its actions. The name is for tooltips and screen readers. */
export function SourceCard({
  row,
  order,
  lifted,
  sourceIndex,
  grip,
  locked,
  onRemove,
  onRetry,
  onReplace,
  onMetadata
}: Props) {
  const text = useStoryLanguage()
  const name = sourceRowName(row)
  const state = sourceRowState(row)

  return (
    <li
      data-testid={testIDs[row.kind]}
      data-row-id={row.id}
      data-state={state}
      data-lifted={lifted}
      data-source-index={sourceIndex}
      className={styles.tile}
      style={{ order }}
      title={name}
    >
      <SourceThumb
        thumbnailURL={row.kind === 'asset' ? row.asset.thumbnail_url : undefined}
        videoURL={rowVideoURL(row)}
        onMetadata={row.kind === 'upload' ? onMetadata : undefined}
      />
      <span className={styles.visuallyHidden} data-testid="source-name">
        {name}
      </span>
      {sourceIndex !== undefined && (
        <button
          type="button"
          data-source-grip
          className={styles.grip}
          disabled={!grip}
          aria-label={`${text('Drag to move', 'Trage pentru a muta')} ${name}`}
          {...grip}
        />
      )}
      <SourceBadge row={row} state={state} />
      {state === 'failed' && (
        <CardAction
          label={`${text('Retry', 'Reîncearcă')} ${name}`}
          className={styles.recoverAction}
          onClick={onRetry}
        >
          <RefreshCw size={16} aria-hidden="true" />
        </CardAction>
      )}
      {state === 'rejected' && (
        <CardAction
          label={`${text('Replace', 'Înlocuiește')} ${name}`}
          className={styles.recoverAction}
          onClick={onReplace}
        >
          <Upload size={16} aria-hidden="true" />
        </CardAction>
      )}
      {(row.kind === 'upload' || !locked) && (
        <CardAction
          label={`${row.kind === 'upload' ? text('Cancel upload', 'Anulează încărcarea') : text('Remove', 'Elimină')} ${name}`}
          className={styles.removeAction}
          onClick={onRemove}
        >
          <X size={14} aria-hidden="true" />
        </CardAction>
      )}
    </li>
  )
}

/** Video used when there is no thumbnail and for the metadata probe: the stored proxy for saved footage. */
function rowVideoURL(row: SourceRow) {
  if (row.kind === 'asset') return row.asset.proxy_url || row.asset.source_url
  if (row.kind === 'upload') return row.upload.preview
  return undefined
}

function CardAction({
  label,
  className,
  onClick,
  children
}: {
  label: string
  className: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`${styles.cardAction} ${className}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/** Upload state over the image: a progress ring while the file is sent, then a tick. */
function SourceBadge({ row, state }: { row: SourceRow; state: SourceRowState }) {
  const text = useStoryLanguage()
  const locale = useLocale()
  switch (state) {
    case 'uploaded':
      return (
        <Badge tone="success" label={text('Uploaded', 'Încărcat')}>
          <Check size={15} strokeWidth={3} aria-hidden="true" />
        </Badge>
      )
    case 'uploading':
      return <ProgressBadge percent={row.kind === 'upload' ? sourceUploadPercent(row.upload) : 0} />
    case 'validating':
      return (
        <Badge label={text('Validating', 'Se validează')}>
          <ProgressRing percent={30} spinning />
        </Badge>
      )
    case 'paused': {
      const retryAt = row.kind === 'upload' ? row.upload.retryAt : undefined
      const time = retryAt
        ? new Date(retryAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
        : ''
      return (
        <Badge label={`${text('Retry at', 'Reîncearcă la')} ${time}`}>
          <Clock size={14} strokeWidth={2.5} aria-hidden="true" />
        </Badge>
      )
    }
    case 'failed':
      return (
        <Badge tone="danger" alert label={text('Upload failed', 'Încărcare eșuată')}>
          <AlertTriangle size={14} strokeWidth={2.5} aria-hidden="true" />
        </Badge>
      )
    case 'rejected':
      return (
        <Badge tone="danger" label={text('Unsupported format', 'Format neacceptat')}>
          <AlertTriangle size={14} strokeWidth={2.5} aria-hidden="true" />
        </Badge>
      )
    case 'waiting':
      return (
        <Badge label={text('Waiting', 'În așteptare')}>
          <ProgressRing percent={0} />
        </Badge>
      )
  }
}

function Badge({
  label,
  tone,
  alert = false,
  children
}: {
  label: string
  tone?: 'success' | 'danger'
  alert?: boolean
  children: ReactNode
}) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {children}
      <span className={styles.visuallyHidden} role={alert ? 'alert' : undefined}>
        {label}
      </span>
    </span>
  )
}

function ProgressBadge({ percent }: { percent: number }) {
  const text = useStoryLanguage()
  return (
    <span
      className={styles.badge}
      role="progressbar"
      aria-label={text('Upload progress', 'Progresul încărcării')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <ProgressRing percent={percent} />
    </span>
  )
}

/** Share of the ring that is filled; it turns while the remaining time is unknown. */
function ProgressRing({ percent, spinning = false }: { percent: number; spinning?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className={styles.progressRing} data-spinning={spinning} aria-hidden="true">
      <circle cx="9" cy="9" r="7" />
      {percent > 0 && (
        <circle
          cx="9"
          cy="9"
          r="7"
          pathLength={100}
          strokeDasharray={`${percent} 100`}
          className={styles.progressArc}
        />
      )}
    </svg>
  )
}
