import type { ScriptRecord } from '@/lib/scripts-workspace'
import { useState } from 'react'

/** What the person records on a filming day. It stays on this device for the same set of scripts. */
export type FilmingPlanState = {
  /** Checklist items ticked. */
  ticks: string[]
  /** The day each scene is moved to, by scene key; a scene not listed is on day 1. */
  days: Record<string, number>
  /** Releases ticked or signed. */
  signed: string[]
  /** Whether the day is marked finished. */
  finished: boolean
}

const EMPTY_PLAN: FilmingPlanState = { ticks: [], days: {}, signed: [], finished: false }

function storageKey(scripts: ScriptRecord[]) {
  return `sneepcut.filming-day.${scripts.map((script) => script.id).sort().join(',')}`
}

function stringsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/** Only whole day numbers from 1 are kept; anything else is dropped. */
function daysOf(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] => Number.isInteger(entry[1]) && entry[1] >= 1
    )
  )
}

function parsePlan(raw: unknown): FilmingPlanState {
  const saved = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    ticks: stringsOf(saved.ticks),
    days: daysOf(saved.days),
    signed: stringsOf(saved.signed),
    finished: saved.finished === true
  }
}

function readPlan(key: string): FilmingPlanState {
  try {
    return parsePlan(JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return EMPTY_PLAN
  }
}

function writePlan(key: string, plan: FilmingPlanState) {
  try {
    localStorage.setItem(key, JSON.stringify(plan))
  } catch {
    /* Storage may be disabled; the choices then last until the page closes. */
  }
}

function toggled(values: string[], value: string): string[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}

/**
 * The person's choices for the filming day of these scripts. Each change is saved at
 * once, so a reload keeps the ticks, the moved scenes and the finished day.
 */
export function useFilmingPlanState(scripts: ScriptRecord[]) {
  const key = storageKey(scripts)
  const [stored, setStored] = useState(() => ({ key, plan: readPlan(key) }))
  // Another set of scripts has its own choices.
  const plan = stored.key === key ? stored.plan : readPlan(key)

  function update(change: (current: FilmingPlanState) => FilmingPlanState) {
    const next = change(plan)
    writePlan(key, next)
    setStored({ key, plan: next })
  }

  return {
    plan,
    toggleTick: (id: string) => update((current) => ({ ...current, ticks: toggled(current.ticks, id) })),
    toggleSigned: (id: string) => update((current) => ({ ...current, signed: toggled(current.signed, id) })),
    moveScene: (sceneKey: string, day: number) =>
      update((current) => ({ ...current, days: { ...current.days, [sceneKey]: day } })),
    setFinished: (finished: boolean) => update((current) => ({ ...current, finished }))
  }
}
