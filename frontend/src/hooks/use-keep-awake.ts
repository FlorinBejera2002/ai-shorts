import { useEffect } from 'react'

/** Keeps the screen on while `active`; a locked phone pauses the page and its uploads. */
export function useKeepAwake(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let released = false

    // The browser drops the lock whenever the page is hidden, e.g. behind the camera.
    async function request() {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (released) void next.release()
        else lock = next
      } catch {
        // Low battery mode refuses the lock; uploads continue without it.
      }
    }

    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      released = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [active])
}
