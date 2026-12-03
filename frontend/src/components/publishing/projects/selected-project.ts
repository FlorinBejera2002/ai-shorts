import { create } from 'zustand'

const storageKey = 'sneepcut:publishing-project:v1'

function stored(): string | null {
  try {
    return localStorage.getItem(storageKey)
  } catch {
    return null
  }
}

/** The chosen project, shared by Publish, the post form and Settings and kept between visits. */
export const useSelectedProject = create<{ id: string | null; select: (id: string) => void }>()((set) => ({
  id: stored(),
  select: (id) => {
    set({ id })
    try {
      localStorage.setItem(storageKey, id)
    } catch {
      // The choice still applies to this visit when browser storage is unavailable.
    }
  }
}))
