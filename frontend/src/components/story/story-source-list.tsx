import { useEffect, useRef } from 'react'
import { useStoryLanguage } from './use-story-language'
import { useSourceReorder } from './use-source-reorder'
import { displayOrder } from './story-source-reorder'
import { type SourceRow, sourceRowName } from './story-source-model'
import { SourceCard } from './story-source-card'
import styles from './story-sources.module.css'

interface Props {
  rows: SourceRow[]
  /** Saved assets come first in `rows`; only those can be reordered. */
  assetCount: number
  reorderable: boolean
  locked: boolean
  onMove: (from: number, to: number) => void
  onRemove: (row: SourceRow) => void
  onRetry: (id: string) => void
  onReplace: (id: string) => void
  onMetadata: (id: string, seconds: number) => void
}

/** The footage grid. Saved assets can be reordered; pending and refused files stay after them. */
export function SourceList({
  rows,
  assetCount,
  reorderable,
  locked,
  onMove,
  onRemove,
  onRetry,
  onReplace,
  onMetadata
}: Props) {
  const text = useStoryLanguage()
  const listRef = useRef<HTMLOListElement>(null)
  /** Row that takes focus once a removed row leaves the list: the next row, else the previous one. */
  const focusAfterRemoval = useRef<HTMLElement | null>(null)
  const orderKey = rows
    .slice(0, assetCount)
    .map((row) => row.id)
    .join('|')
  const reorder = useSourceReorder({
    count: assetCount,
    enabled: reorderable,
    listRef,
    orderKey,
    onMove
  })

  useEffect(() => {
    const next = focusAfterRemoval.current
    if (!next) return
    focusAfterRemoval.current = null
    const target = next.isConnected
      ? next.querySelector<HTMLElement>('button:not(:disabled)')
      : null
    target?.focus()
  }, [rows])

  function removeRow(row: SourceRow) {
    const element = listRef.current?.querySelector<HTMLElement>(
      `[data-row-id="${row.id}"]`
    )
    focusAfterRemoval.current =
      (element?.nextElementSibling as HTMLElement | null) ??
      (element?.previousElementSibling as HTMLElement | null) ??
      null
    onRemove(row)
  }
  const lift = reorder.lift
  const order = displayOrder(assetCount, lift)
  const liftedRow = lift ? rows[lift.index] : undefined
  const announcement =
    lift && liftedRow
      ? `${sourceRowName(liftedRow)}: ${text(
          `position ${lift.target + 1} of ${assetCount}`,
          `poziția ${lift.target + 1} din ${assetCount}`,
          `posición ${lift.target + 1} de ${assetCount}`
        )}`
      : ''

  return (
    <>
      <p className={styles.visuallyHidden} aria-live="polite">
        {announcement}
      </p>
      <ol className={styles.grid} aria-label={text('Footage order', 'Ordinea filmărilor')} ref={listRef}>
        {rows.map((row, index) => {
          const saved = index < assetCount
          return (
            <SourceCard
              key={row.id}
              row={row}
              order={saved ? order.indexOf(index) : index}
              lifted={lift?.index === index}
              sourceIndex={saved ? index : undefined}
              grip={saved && reorderable ? reorder.gripHandlers(index) : undefined}
              locked={locked}
              onRemove={() => removeRow(row)}
              onRetry={() => onRetry(row.id)}
              onReplace={() => onReplace(row.id)}
              onMetadata={(seconds) => onMetadata(row.id, seconds)}
            />
          )
        })}
      </ol>
    </>
  )
}
