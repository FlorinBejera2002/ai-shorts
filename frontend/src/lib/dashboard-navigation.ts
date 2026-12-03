export const dashboardNavigation = [
  {
    labelKey: 'groupStudio',
    items: [
      { href: '/dashboard', key: 'home' },
      { href: '/dashboard/studio', key: 'editor' },
      { href: '/dashboard/script-generator', key: 'scripts' },
      { href: '/dashboard/clips', key: 'clips' },
      { href: '/dashboard/publish', key: 'publish' }
    ]
  },
  {
    labelKey: 'groupWorkspace',
    items: [
      { href: '/dashboard/brand', key: 'brand' },
      { href: '/dashboard/billing', key: 'billing' },
      { href: '/dashboard/settings', key: 'settings' },
      { href: '/dashboard/feedback', key: 'feedback' }
    ]
  }
] as const

export function isDashboardRouteActive(pathname: string, href: string) {
  pathname = pathname.split('?')[0] ?? pathname
  if (href === '/dashboard') return pathname === href
  if (href === '/dashboard/clips' && pathname.startsWith('/dashboard/jobs/'))
    return true
  // The calendar URL shows the Publish page.
  if (href === '/dashboard/publish' && (pathname === '/dashboard/calendar' || pathname.startsWith('/dashboard/calendar/')))
    return true
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Pages every plan can open; the others need a plan that creates clips. */
const openToEveryPlan = ['/dashboard', '/dashboard/publish', '/dashboard/billing', '/dashboard/settings', '/dashboard/feedback']

export function needsClipPlan(pathname: string) {
  return !openToEveryPlan.some((href) => isDashboardRouteActive(pathname, href))
}

export function dashboardRouteLabel(pathname: string) {
  if (isDashboardRouteActive(pathname, '/dashboard/create')) return 'create'
  if (isDashboardRouteActive(pathname, '/dashboard/script-generator'))
    return 'scripts'
  return (
    dashboardNavigation
      .flatMap((group) => [...group.items])
      .find((item) => isDashboardRouteActive(pathname, item.href))?.key ??
    'home'
  )
}
