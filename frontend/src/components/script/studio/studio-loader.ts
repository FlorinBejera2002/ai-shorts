import type { CoachEnvironmentKind } from '@/lib/coach-environment'
import type { Presenter } from '@/lib/filming-setup'
import { useEffect, useSyncExternalStore } from 'react'
import type { SetKind } from './environments/environment-kit'
import type { StudioRenderer } from './studio-renderer'

type StudioStatus = 'idle' | 'loading' | 'ready' | 'failed'
type SetState = { kind: SetKind; status: Exclude<StudioStatus, 'idle'> }

/*
 * Browsers allow few WebGL contexts, so every preview shares one studio. The 3D
 * library and the chosen character load with the first preview that needs them.
 * The set of a place is shared the same way: the studio holds one set at a time,
 * and only the views that show that place wait for it.
 */
let studio: Promise<StudioRenderer> | undefined
let renderer: StudioRenderer | undefined
const statuses = new Map<Presenter, StudioStatus>()
let set: SetState | undefined
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function setStatus(presenter: Presenter, status: StudioStatus) {
  statuses.set(presenter, status)
  notify()
}

function setSetState(state: SetState) {
  set = state
  notify()
}

function closeStudio() {
  studio = undefined
  renderer = undefined
  statuses.clear()
  set = undefined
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

/** Loads the set of a place on the shared studio; a set already shown or loading is not loaded again. */
async function showSet(kind: SetKind) {
  if (!renderer) return
  if (set?.kind === kind && set.status !== 'failed') return
  setSetState({ kind, status: 'loading' })
  try {
    await renderer.setEnvironment(kind)
    if (set?.kind === kind) setSetState({ kind, status: 'ready' })
  } catch {
    if (set?.kind === kind) setSetState({ kind, status: 'failed' })
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The status of a view's set: the studio needs none, and a set waits until it is loaded. */
function setViewStatus(kind: SetKind | undefined, state: SetState | undefined): StudioStatus {
  if (!kind) return 'ready'
  return state?.kind === kind ? state.status : 'loading'
}

/** The shared studio once the character is on set and, for a place, its set is loaded. */
export function useStudio(presenter: Presenter, environment: CoachEnvironmentKind = 'studio') {
  const status = useSyncExternalStore(subscribe, () => statuses.get(presenter) ?? 'idle')
  const shown = useSyncExternalStore(subscribe, () => set)
  const idle = status === 'idle'
  // Also runs on mount, which gives a failed load another chance.
  useEffect(() => {
    void loadStudio(presenter)
  }, [presenter, idle])
  const ready = status === 'ready'
  const kind = environment === 'studio' ? undefined : environment
  useEffect(() => {
    if (ready && kind) void showSet(kind)
  }, [ready, kind])
  const effective = ready ? setViewStatus(kind, shown) : status
  return { status: effective, renderer: effective === 'ready' ? renderer : undefined }
}
