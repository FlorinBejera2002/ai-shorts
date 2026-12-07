import { Tabs as Primitive } from 'radix-ui'
import { useLayoutEffect, useRef } from 'react'
import { cn } from '../../lib/utils'
import './animated-tabs-list.css'

type Props = {
  label: string
  value: string
  items: readonly { value: string; label: string }[]
  className?: string
}

export function AnimatedTabsList({ label, value, items, className }: Props) {
  const listRef = useRef<HTMLDivElement>(null)
  const highlightRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const list = listRef.current
    const highlight = highlightRef.current
    if (!list || !highlight || !CSS.supports('clip-path', 'inset(0 round 1px)')) return
    const buttons = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    const selected = buttons.find((button) => button.dataset.tabValue === value)
    if (!selected) return

    const positionHighlight = () => {
      const bounds = highlight.getBoundingClientRect()
      const active = selected.getBoundingClientRect()
      const start = Math.max(0, active.left - bounds.left)
      const end = Math.max(0, bounds.right - active.right)
      highlight.style.clipPath = `inset(0px ${end}px 0px ${start}px round var(--animated-tabs-radius))`
      list.dataset.highlightReady = 'true'
    }

    positionHighlight()
    const observer = new ResizeObserver(positionHighlight)
    observer.observe(list)
    buttons.forEach((button) => observer.observe(button))
    return () => observer.disconnect()
  }, [items, value])

  return <Primitive.List ref={listRef} data-slot="tabs-list" aria-label={label} className={cn('animated-tabs-list', className)}>
    {items.map((item) => <Primitive.Trigger className="animated-tabs-item" key={item.value} value={item.value}
      data-tab-value={item.value}>{item.label}</Primitive.Trigger>)}
    <div ref={highlightRef} className="animated-tabs-highlight" aria-hidden="true">
      {items.map((item) => <span className="animated-tabs-item" key={item.value}>{item.label}</span>)}
    </div>
  </Primitive.List>
}
