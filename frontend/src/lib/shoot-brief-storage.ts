import { type Production, defaultProduction, normalizeProduction } from './shoot'

/** The plan used last, so the brief of a new script starts from it. */
const STORAGE_KEY = 'sneepcut.script-brief.production'

export function readLastProduction(): Production {
  try {
    const stored = normalizeProduction(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
    return stored.locations.length > 0 ? stored : defaultProduction()
  } catch {
    return defaultProduction()
  }
}

export function saveLastProduction(production: Production) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(production))
  } catch {
    /* Storage may be disabled; the brief then starts from the defaults. */
  }
}
