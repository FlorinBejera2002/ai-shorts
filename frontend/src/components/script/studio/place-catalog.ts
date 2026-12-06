import type { CoachPlace } from '@/lib/coach-place'

const CATALOG_URL = '/coach/places/places.json'

let catalog: Promise<readonly CoachPlace[]> | undefined

/** The photographed places, fetched once. A failed fetch is retried by the next request. */
export function loadPlaceCatalog(): Promise<readonly CoachPlace[]> {
  catalog ??= fetchCatalog().catch((error: unknown) => {
    catalog = undefined
    throw error
  })
  return catalog
}

async function fetchCatalog(): Promise<readonly CoachPlace[]> {
  const response = await fetch(CATALOG_URL)
  if (!response.ok) throw new Error(`The place catalogue did not load (${response.status}).`)
  return (await response.json()) as CoachPlace[]
}
