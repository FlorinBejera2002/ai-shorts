import { useEffect, useState } from 'react'
import { api } from '../api'

type Load<T> = { data: T | null; error: string | null }
const pending = { data: null, error: null }

export function useAiCost<T>(path: string, revision: number, delay = 0): Load<T> {
  const [result, setResult] = useState<{ path: string; revision: number; load: Load<T> } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      try {
        const data = await api.request<T>(path, { signal: controller.signal })
        if (!controller.signal.aborted) setResult({ path, revision, load: { data, error: null } })
      } catch {
        if (!controller.signal.aborted) {
          setResult({ path, revision, load: { data: null, error: 'Datele de cost nu au putut fi încărcate.' } })
        }
      }
    }
    const timer = window.setTimeout(() => { void load() }, delay)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [path, revision, delay])

  return result?.path === path && (result.revision === revision || result.load.data !== null) ? result.load : pending
}
