import type { CoachEnvironment } from '@/lib/coach-environment'
import type { Presenter } from '@/lib/filming-setup'
import { useEffect, useSyncExternalStore } from 'react'
import type { StudioRenderer } from './studio-renderer'

type StudioStatus = 'idle' | 'loading' | 'ready' | 'failed'
/** The set shown on the studio. The photo is loaded after the set, so `photo` is set once it can be drawn. */
type SetState = { key: string; status: Exclude<StudioStatus, 'idle'>; photo: boolean }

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
/** Set when the browser cannot create a WebGL context; the views then draw a 2D plan. */
let webglUnavailable = false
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

/**
 * Opens the shared studio. A failed download of the 3D library clears the studio so a
 * later load tries again; only a renderer that cannot start marks WebGL as unavailable.
 */
async function openStudio() {
  try {
    const { StudioRenderer } = await import('./studio-renderer')
    renderer = createRenderer(StudioRenderer)
    return renderer
  } catch (error) {
    studio = undefined
    throw error
  }
}

function createRenderer(Renderer: typeof StudioRenderer): StudioRenderer {
  try {
    return new Renderer(closeStudio)
  } catch (error) {
    webglUnavailable = true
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

/** What the set of a scene depends on: its kind, its place and the light the photo has to match. */
function setKeyOf(environment: CoachEnvironment): string {
  return [environment.kind, environment.place, environment.timeOfDay, environment.sky].join('|')
}

/**
 * Loads the set of a scene on the shared studio, then its photo. The procedural set is
 * ready first, so the view draws it while the photo loads. A set already shown or loading is not loaded again.
 */
async function showSet(environment: CoachEnvironment) {
  if (!renderer || environment.kind === 'studio') return
  const key = setKeyOf(environment)
  if (set?.key === key && set.status !== 'failed') return
  setSetState({ key, status: 'loading', photo: false })
  try {
    await renderer.setEnvironment(environment.kind)
  } catch {
    if (set?.key === key) setSetState({ key, status: 'failed', photo: false })
    return
  }
  if (set?.key !== key) return
  setSetState({ key, status: 'ready', photo: false })
  // Without its photo a place keeps its procedural set; the view then draws that set.
  const photo = await renderer.loadPhoto(environment).catch((error: unknown) => {
    console.warn('The place photo did not load; the procedural set stays.', error)
    return false
  })
  if (set?.key === key) setSetState({ key, status: 'ready', photo })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The status of a view's set: the studio needs none, and a set waits until it is loaded. */
function setViewStatus(key: string | undefined, state: SetState | undefined): StudioStatus {
  if (key === undefined) return 'ready'
  return state?.key === key ? state.status : 'loading'
}

/**
 * The shared studio once the character is on set and, for a place, its set is loaded.
 * `unsupported` means no WebGL context can be created here, so a failed view draws the 2D plan.
 */
export function useStudio(presenter: Presenter, environment?: CoachEnvironment) {
  const status = useSyncExternalStore(subscribe, () => statuses.get(presenter) ?? 'idle')
  const shown = useSyncExternalStore(subscribe, () => set)
  const idle = status === 'idle'
  // Also runs on mount, which gives a failed load another chance.
  useEffect(() => {
    void loadStudio(presenter)
  }, [presenter, idle])
  const ready = status === 'ready'
  const setScene = environment && environment.kind !== 'studio' ? environment : undefined
  useEffect(() => {
    if (ready && setScene) void showSet(setScene)
  }, [ready, setScene])
  const key = setScene && setKeyOf(setScene)
  const effective = ready ? setViewStatus(key, shown) : status
  return {
    status: effective,
    renderer: effective === 'ready' ? renderer : undefined,
    unsupported: webglUnavailable,
    /** The photographed place of the scene is on the studio and drawn in place of the procedural set. */
    photoReady: key !== undefined && shown?.key === key && shown.photo
  }
}
