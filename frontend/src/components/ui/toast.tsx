'use client'

import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { create } from 'zustand'

type ToastType = 'success' | 'error' | 'info' | 'warning'

export type ToastAction = { label: string; onClick: () => void }

export type ToastOptions = {
  /** A button inside the toast, such as Retry or Undo. The toast then stays until it is used or closed. */
  action?: ToastAction
  /**
   * An Ana/Radu illustration. Illustrated toasts sit at the bottom centre;
   * every other toast stacks at the top right.
   */
  illustration?: { src: string; alt: string }
}

type Toast = {
  id: string
  type: ToastType
  message: string
  action?: ToastAction
  illustration?: ToastOptions['illustration']
  /** Set while the exit animation plays, before the toast is removed. */
  leaving: boolean
}

type ToastStore = {
  toasts: Toast[]
  /** Shows a toast and returns its id. An identical toast already on screen is reused. */
  add: (type: ToastType, message: string, options?: ToastOptions) => string
  dismiss: (id: string) => void
  /** Stops the auto-dismiss timer while the pointer or keyboard focus is on the toast. */
  pause: (id: string) => void
  resume: (id: string) => void
}

const DURATION_MS: Record<ToastType, number> = { success: 4000, info: 4000, warning: 6000, error: 6000 }
/** Matches the `--motion-toast-out-duration` exit in motion.css. */
const EXIT_MS = 260

/**
 * Auto-dismiss timers. A toast with an action has none: it stays until the user acts or
 * closes it, so keyboard and screen reader users are not raced (WCAG 2.2.1).
 */
const timers = new Map<string, { handle?: ReturnType<typeof setTimeout>; remaining: number; startedAt: number }>()

function startTimer(id: string, dismiss: (id: string) => void) {
  const timer = timers.get(id)
  if (!timer || timer.handle) return
  timer.startedAt = Date.now()
  timer.handle = setTimeout(() => {
    timers.delete(id)
    dismiss(id)
  }, timer.remaining)
}

export const useToast = create<ToastStore>((set, get) => ({
  toasts: [],
  add: (type, message, options) => {
    const same = get().toasts.find(
      (toast) =>
        !toast.leaving &&
        toast.type === type &&
        toast.message === message &&
        toast.illustration?.src === options?.illustration?.src &&
        toast.action?.label === options?.action?.label
    )
    if (same) return same.id
    const id = Math.random().toString(36).slice(2, 9)
    const toast: Toast = { id, type, message, action: options?.action, illustration: options?.illustration, leaving: false }
    set((state) => ({ toasts: [...state.toasts, toast] }))
    if (!options?.action) {
      timers.set(id, { remaining: DURATION_MS[type], startedAt: 0 })
      startTimer(id, get().dismiss)
    }
    return id
  },
  pause: (id) => {
    const timer = timers.get(id)
    if (!timer?.handle) return
    clearTimeout(timer.handle)
    timer.handle = undefined
    timer.remaining = Math.max(1000, timer.remaining - (Date.now() - timer.startedAt))
  },
  resume: (id) => startTimer(id, get().dismiss),
  dismiss: (id) => {
    const toast = get().toasts.find((item) => item.id === id)
    if (!toast || toast.leaving) return
    const timer = timers.get(id)
    if (timer?.handle) clearTimeout(timer.handle)
    timers.delete(id)
    set((state) => ({ toasts: state.toasts.map((item) => (item.id === id ? { ...item, leaving: true } : item)) }))
    setTimeout(() => set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })), EXIT_MS)
  }
}))

const iconMap = { success: CheckCircle, error: AlertCircle, warning: AlertTriangle, info: Info }
const iconColor = { success: 'text-success', error: 'text-destructive', warning: 'text-warning', info: 'text-foreground' }

function ToastAction({ toast: item, onDone }: { toast: Toast; onDone: () => void }) {
  if (!item.action) return null
  const { label, onClick } = item.action
  return (
    <button
      type="button"
      onClick={() => {
        onClick()
        onDone()
      }}
      className="shrink-0 rounded-md px-2 py-1 text-[13px] font-semibold text-foreground underline-offset-4 hover:bg-muted"
    >
      {label}
    </button>
  )
}

function CloseButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations('common')
  return (
    <button
      type="button"
      aria-label={t('close')}
      onClick={onClick}
      className="-m-1 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <X className="size-[15px]" aria-hidden="true" />
    </button>
  )
}

/**
 * Pauses the auto-dismiss timer while the pointer is over the toast or focus is inside it.
 * Items carry no role of their own: the always-mounted region they sit in already
 * announces them, and a second live role would make screen readers read them twice.
 */
function pauseProps(id: string) {
  const { pause, resume } = useToast.getState()
  return {
    onMouseEnter: () => pause(id),
    onMouseLeave: (event: React.MouseEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(document.activeElement)) resume(id)
    },
    onFocus: () => pause(id),
    onBlur: (event: React.FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) resume(id)
    }
  }
}

/**
 * A compact notice: a 32px tone ring with its icon, a 14px title, optional action and close.
 * Geometry follows the Creare clip toast: 380px at the top right, full width minus 12px gutters on phones.
 */
function CornerToast({ toast: item, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const Icon = iconMap[item.type]
  return (
    <div
      {...pauseProps(item.id)}
      data-toast={item.type}
      className={`pointer-events-auto flex items-center gap-2.5 rounded-[16px] border border-border bg-card py-3 pr-2.5 pl-3.5 shadow-[0_12px_32px_rgba(15,23,42,0.14)] ${item.leaving ? 'toast-corner-out' : 'toast-corner-in'}`}
    >
      <span
        className={`grid size-8 shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1.5px_currentColor] ${iconColor[item.type]}`}
        aria-hidden="true"
      >
        <Icon className="size-4" strokeWidth={2.5} />
      </span>
      <p className="flex-1 text-[14px] leading-[1.35] font-semibold text-card-foreground">{item.message}</p>
      <ToastAction toast={item} onDone={onDismiss} />
      <CloseButton onClick={onDismiss} />
    </div>
  )
}

/** An illustrated notice: the Ana/Radu illustration beside a title and an optional action. */
function IllustratedToast({ toast: item, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  return (
    <div
      {...pauseProps(item.id)}
      data-toast={item.type}
      data-toast-illustrated=""
      className={`pointer-events-auto flex items-center gap-3.5 rounded-md border border-border bg-card py-2.5 pr-3 pl-3 shadow-xl shadow-black/15 ${item.leaving ? 'toast-rise-out' : 'toast-rise-in'}`}
    >
      {item.illustration && (
        <img src={item.illustration.src} alt={item.illustration.alt} width={72} height={72} className="size-[72px] shrink-0 object-contain" />
      )}
      <p className="flex-1 text-[15px] font-semibold leading-snug text-card-foreground">{item.message}</p>
      <ToastAction toast={item} onDone={onDismiss} />
      <CloseButton onClick={onDismiss} />
    </div>
  )
}

/**
 * Two always-mounted live regions: compact toasts below the header (right-aligned on
 * desktop, full width on phones) and illustrated toasts at the bottom centre (above the phone dock).
 */
export function Toaster() {
  const t = useTranslations('common')
  const toasts = useToast((state) => state.toasts)
  const dismiss = useToast((state) => state.dismiss)
  const corner = toasts.filter((item) => !item.illustration)
  const illustrated = toasts.filter((item) => item.illustration)

  return (
    <>
      <section
        aria-live="polite"
        aria-label={t('notifications')}
        className="pointer-events-none fixed inset-x-[12px] top-[calc(env(safe-area-inset-top)+76px)] z-[100] flex flex-col gap-2 sm:inset-x-auto sm:right-[24px] sm:w-[380px]"
        data-toast-region="corner"
      >
        {corner.map((item) => (
          <CornerToast key={item.id} toast={item} onDismiss={() => dismiss(item.id)} />
        ))}
      </section>
      <section
        aria-live="polite"
        aria-label={t('notifications')}
        className="pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+104px)] z-[100] flex flex-col items-center gap-2 sm:bottom-6"
        data-toast-region="illustrated"
      >
        {illustrated.map((item) => (
          <IllustratedToast key={item.id} toast={item} onDismiss={() => dismiss(item.id)} />
        ))}
      </section>
    </>
  )
}
