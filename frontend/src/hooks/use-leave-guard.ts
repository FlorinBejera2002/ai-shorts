import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

/**
 * While `active`, stops links that leave the current page and holds their
 * destination until the person decides. Closing the tab shows the browser's own warning.
 */
export function useLeaveGuard(active: boolean) {
  const navigate = useNavigate()
  const [destination, setDestination] = useState<string | null>(null)

  useEffect(() => {
    if (!active) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    function hold(event: MouseEvent) {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return
      const link = event.target instanceof Element ? event.target.closest('a') : null
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      if (link.origin !== location.origin || link.pathname === location.pathname) return
      event.preventDefault()
      event.stopPropagation()
      setDestination(link.pathname + link.search + link.hash)
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', hold, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', hold, true)
    }
  }, [active])

  return {
    leaving: active && destination !== null,
    stay: () => setDestination(null),
    leave: () => {
      if (destination) void navigate(destination)
    }
  }
}
