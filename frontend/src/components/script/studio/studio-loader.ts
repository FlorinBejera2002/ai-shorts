import type { Presenter } from '@/lib/filming-setup'
import { useEffect, useSyncExternalStore } from 'react'
import type { StudioRenderer } from './studio-renderer'

type StudioStatus = 'idle' | 'loading' | 'ready' | 'failed'

/*
 * Browsers allow few WebGL contexts, so every preview shares one studio. The 3D
 * library and the chosen character load with the first preview that needs them.
 */
let studio: Promise<StudioRenderer> | undefined
let renderer: StudioRenderer | undefined
const statuses = new Map<Presenter, StudioStatus>()
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function setStatus(presenter: Presenter, status: StudioStatus) {
  statuses.set(presenter, status)
  notify()
}

function closeStudio() {
  studio = undefined
  renderer = undefined
  statuses.clear()
  notify()
}

async function openStudio() {
  try {
    const { StudioRenderer } = await import('./studio-renderer')
    renderer = new StudioRenderer(closeStudio)
    return renderer
  } catch (error) {
    studio = undefined
    throw error
  }
}

async function loadStudio(presenter: Presenter) {
  const status = statuses.get(presenter)
  if (status === 'loading' || status === 'ready') return
  setStatus(presenter, 'loading')
  studio ??= openStudio()
  const opening = studio
  let result: StudioStatus = 'ready'
  try {
    // A character that fails to load leaves the studio open for the other one.
    await (await opening).prepare(presenter)
  } catch {
    result = 'failed'
  }
  // After a lost context the status belongs to the studio that replaced this one.
  const replaced = studio !== undefined && studio !== opening
  const lost = result === 'ready' && studio !== opening
  if (!replaced && !lost) setStatus(presenter, result)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The shared studio once the character is on set. */
export function useStudio(presenter: Presenter) {
  const status = useSyncExternalStore(subscribe, () => statuses.get(presenter) ?? 'idle')
  const idle = status === 'idle'
  // Also runs on mount, which gives a failed load another chance.
  useEffect(() => {
    void loadStudio(presenter)
  }, [presenter, idle])
  return { status, renderer: status === 'ready' ? renderer : undefined }
}
