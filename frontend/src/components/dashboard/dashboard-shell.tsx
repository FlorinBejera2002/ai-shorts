'use client'

import { AppSidebar } from '@/components/dashboard/app-sidebar'
import { ClipPlanRequired } from '@/components/dashboard/clip-plan-required'
import { useClipCreationLocked } from '@/components/dashboard/sidebar-usage'
import { MobileDashboardDock } from '@/components/dashboard/mobile-dashboard-dock'
import { WorkspaceSearch } from '@/components/dashboard/workspace-search'
import { WorkspaceAgent } from '@/components/workspace-agent/workspace-agent'
import { AgentActivity } from '@/components/workspace-agent/agent-activity'
import { activityMatchesRoute, useAgentActivity } from '@/components/workspace-agent/activity'
import { useLocation } from 'react-router-dom'
import { Separator } from '@/components/ui/separator'
import {
  SidebarProvider,
  SidebarTrigger,
  useSidebar
} from '@/components/ui/sidebar'
import { usePathname } from '@/i18n/navigation'
import { dashboardRouteLabel, needsClipPlan } from '@/lib/dashboard-navigation'
import { MotionConfig } from 'framer-motion'
import { Clapperboard } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect } from 'react'
import './studio-shell.css'

/**
 * Names each dashboard page in the browser tab and for screen readers (WCAG 2.4.2).
 * RouteEffects sets the site-wide title earlier in the same commit; this effect runs
 * after it, so it re-runs on every pathname change, even when the label is unchanged.
 */
function useDashboardPageTitle(pageLabel: string, pathname: string) {
  useEffect(() => {
    document.title = `${pageLabel} — Sneep Cut`
  }, [pageLabel, pathname])
}

function DashboardContent({ clipsLocked, children }: { clipsLocked: boolean; children: React.ReactNode }) {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const location = useLocation()
  const activity = useAgentActivity()
  const activeHere = activityMatchesRoute(activity, pathname, location.search)
  const { open, isMobile, openMobile } = useSidebar()
  const pageLabel = t(dashboardRouteLabel(pathname))
  useDashboardPageTitle(pageLabel, pathname)
  const label = isMobile
    ? openMobile
      ? t('closeMenu')
      : t('openMenu')
    : open
      ? t('collapseSidebar')
      : t('expandSidebar')

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="studio-topbar sticky top-0 z-30 hidden h-16 shrink-0 items-center gap-3 border-b px-6 lg:flex">
        <div className="studio-topbar-start flex min-w-0 items-center gap-3">
          <SidebarTrigger
            aria-label={label}
            title={label}
            aria-expanded={isMobile ? openMobile : open}
            aria-controls="dashboard-navigation"
            className="hidden size-9 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground lg:inline-flex"
          />
          <Separator orientation="vertical" className="!h-4 max-lg:hidden" />
          <div className="studio-breadcrumb flex min-w-0 items-center gap-2 text-xs">
            <Clapperboard
              aria-hidden="true"
              className="hidden size-4 text-primary sm:block"
            />
            <span className="hidden text-muted-foreground sm:inline">
              {t('workspace')}
            </span>
            <span aria-hidden="true" className="hidden text-border sm:inline">
              /
            </span>
            <span className="truncate font-medium">{pageLabel}</span>
          </div>
        </div>
        <div id="studio-section-navigation" className="min-w-0" />
        <div className="ml-auto hidden shrink-0 items-center gap-2 sm:gap-4 lg:flex">
          <WorkspaceSearch />
        </div>
      </header>
      <main
        id="dashboard-main"
        tabIndex={-1}
        className="min-w-0 flex-1 pb-24 outline-none lg:pb-0"
      >
        <div data-agent-route-active={activeHere || undefined} className="page-shell studio-page studio-page-enter relative py-5 sm:py-6">
          {activeHere && activity && <AgentActivity activity={activity} />}
          {clipsLocked && needsClipPlan(pathname) ? <ClipPlanRequired /> : children}
        </div>
      </main>
    </div>
  )
}

export function DashboardShell({
  children,
  defaultOpen
}: { children: React.ReactNode; defaultOpen: boolean }) {
  const t = useTranslations('nav')
  const clipsLocked = useClipCreationLocked()
  return (
    <MotionConfig reducedMotion="user">
      <SidebarProvider
        defaultOpen={defaultOpen}
        id="dashboard-shell"
        className="bg-background text-foreground"
      >
        <a
          href="#dashboard-main"
          className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-lg focus:translate-y-0"
        >
          {t('skipContent')}
        </a>
        <AppSidebar clipsLocked={clipsLocked} />
        <MobileDashboardDock clipsLocked={clipsLocked} />
        <DashboardContent clipsLocked={clipsLocked}>{children}</DashboardContent>
        {!clipsLocked && <WorkspaceAgent />}
      </SidebarProvider>
    </MotionConfig>
  )
}
