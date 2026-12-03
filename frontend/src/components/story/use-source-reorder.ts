import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, RefObject } from 'react'
import { type Point, clampIndex, nearestCell } from './story-source-reorder'

/** Touch holds this long before a card lifts, so a swipe over the grid still scrolls the page. */
const TOUCH_HOLD_MS = 250
const TOUCH_HOLD_TOLERANCE_PX = 8

export interface SourceLift {
  index: number
  target: number
  mode: 'pointer' | 'keyboard'
}

interface Options {
  /** Number of reorderable saved assets. */
  count: number
  enabled: boolean
  /** The list element whose `[data-source-index]` cards are measured for pointer drops. */
  listRef: RefObject<HTMLElement | null>
  /** Changes whenever the saved order changes; a keyboard drop waits for it to restore focus. */
  orderKey: string
  onMove: (from: number, to: number) => void
}

function listPoint(list: HTMLElement, clientX: number, clientY: number): Point {
  const box = list.getBoundingClientRect()
  return { x: clientX - box.left, y: clientY - box.top }
}

function columnCount(list: HTMLElement | null) {
  return list ? getComputedStyle(list).gridTemplateColumns.split(' ').length : 1
}

/**
 * Pointer and keyboard reordering of the footage grid. The mouse lifts a card
 * at once, touch after a short hold. Cards keep their place in the DOM while
 * one is lifted and only their grid order changes, so the drag and the focus
 * survive. Keyboard: Space lifts, arrows move, Space drops, Escape cancels.
 */
export function useSourceReorder({ count, enabled, listRef, orderKey, onMove }: Options) {
  const [lift, setLiftState] = useState<SourceLift | null>(null)
  const current = useRef<SourceLift | null>(null)
  const pointerDrag = useRef<{ pointerId: number; centres: Point[] } | null>(null)
  const cancelHold = useRef<(() => void) | null>(null)
  const moveRef = useRef(onMove)
  /** Position the keyboard-dropped card will occupy once the saved order has updated. */
  const pendingFocusIndex = useRef<number | null>(null)

  useEffect(() => {
    moveRef.current = onMove
  })

  const setLift = useCallback((next: SourceLift | null) => {
    current.current = next
    setLiftState(next)
  }, [])

  const finish = useCallback(
    (commit: boolean) => {
      const active = current.current
      pointerDrag.current = null
      setLift(null)
      if (commit && active && active.target !== active.index) {
        if (active.mode === 'keyboard') pendingFocusIndex.current = active.target
        moveRef.current(active.index, active.target)
      }
    },
    [setLift]
  )

  // The reordered card is re-inserted in the DOM, which drops focus. Put it back on its grip.
  useEffect(() => {
    const target = pendingFocusIndex.current
    if (target === null) return
    const grip = listRef.current?.querySelector<HTMLElement>(
      `[data-source-index="${target}"] [data-source-grip]`
    )
    if (grip) {
      pendingFocusIndex.current = null
      grip.focus()
    }
  }, [orderKey, listRef])

  const moveTo = useCallback(
    (target: number) => {
      const active = current.current
      if (active && active.target !== target) setLift({ ...active, target })
    },
    [setLift]
  )

  const liftWithPointer = useCallback(
    (pointerId: number, index: number) => {
      const list = listRef.current
      if (!list || current.current) return
      const centres = Array.from(list.querySelectorAll<HTMLElement>('[data-source-index]')).map(
        (card) => {
          const box = card.getBoundingClientRect()
          return listPoint(list, box.left + box.width / 2, box.top + box.height / 2)
        }
      )
      pointerDrag.current = { pointerId, centres }
      setLift({ index, target: index, mode: 'pointer' })
    },
    [listRef, setLift]
  )

  const startPointer = useCallback(
    (event: PointerEvent<HTMLElement>, index: number) => {
      if (!enabled || event.button !== 0 || current.current) return
      const { pointerId, clientX, clientY } = event
      if (event.pointerType !== 'touch') {
        event.preventDefault()
        liftWithPointer(pointerId, index)
        return
      }
      cancelHold.current?.()
      const listeners = new AbortController()
      const timer = window.setTimeout(() => {
        listeners.abort()
        liftWithPointer(pointerId, index)
      }, TOUCH_HOLD_MS)
      const cancel = () => {
        window.clearTimeout(timer)
        listeners.abort()
      }
      cancelHold.current = cancel
      const { signal } = listeners
      window.addEventListener(
        'pointermove',
        (move) => {
          if (Math.hypot(move.clientX - clientX, move.clientY - clientY) > TOUCH_HOLD_TOLERANCE_PX)
            cancel()
        },
        { signal }
      )
      window.addEventListener('pointerup', cancel, { signal })
      window.addEventListener('pointercancel', cancel, { signal })
    },
    [enabled, liftWithPointer]
  )

  // Must be attached before the touch starts: it keeps the page still while a card is held.
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const holdStill = (event: Event) => {
      if (pointerDrag.current && event.cancelable) event.preventDefault()
    }
    list.addEventListener('touchmove', holdStill, { passive: false })
    list.addEventListener('contextmenu', holdStill)
    return () => {
      cancelHold.current?.()
      list.removeEventListener('touchmove', holdStill)
      list.removeEventListener('contextmenu', holdStill)
    }
  }, [listRef])

  useEffect(() => {
    if (lift?.mode !== 'pointer') return
    const onMoveEvent = (event: globalThis.PointerEvent) => {
      const drag = pointerDrag.current
      const list = listRef.current
      if (!drag || !list || event.pointerId !== drag.pointerId) return
      moveTo(nearestCell(drag.centres, listPoint(list, event.clientX, event.clientY)))
    }
    const onEnd = (event: globalThis.PointerEvent, commit: boolean) => {
      if (event.pointerId === pointerDrag.current?.pointerId) finish(commit)
    }
    const onUp = (event: globalThis.PointerEvent) => onEnd(event, true)
    const onCancel = (event: globalThis.PointerEvent) => onEnd(event, false)
    window.addEventListener('pointermove', onMoveEvent)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    return () => {
      window.removeEventListener('pointermove', onMoveEvent)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    }
  }, [lift?.mode, finish, listRef, moveTo])

  useEffect(() => {
    if (enabled) return
    cancelHold.current?.()
    if (current.current) finish(false)
  }, [enabled, finish])

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>, index: number) => {
      if (!enabled) return
      const active = current.current
      if (!active) {
        if (event.key !== ' ') return
        event.preventDefault()
        setLift({ index, target: index, mode: 'keyboard' })
        return
      }
      if (active.mode !== 'keyboard' || active.index !== index) return
      const step = (distance: number) => {
        event.preventDefault()
        moveTo(clampIndex(active.target + distance, count))
      }
      switch (event.key) {
        case ' ':
          event.preventDefault()
          finish(true)
          break
        case 'Escape':
          event.preventDefault()
          finish(false)
          break
        case 'ArrowLeft':
          step(-1)
          break
        case 'ArrowRight':
          step(1)
          break
        case 'ArrowUp':
          step(-columnCount(listRef.current))
          break
        case 'ArrowDown':
          step(columnCount(listRef.current))
          break
      }
    },
    [count, enabled, finish, listRef, moveTo, setLift]
  )

  return {
    lift,
    /** Handlers for the drag grip of the saved asset at `index`. */
    gripHandlers: (index: number) => ({
      onPointerDown: (event: PointerEvent<HTMLElement>) => startPointer(event, index),
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => onKeyDown(event, index)
    })
  }
}
