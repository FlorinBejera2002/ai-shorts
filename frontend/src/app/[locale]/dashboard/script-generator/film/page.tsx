'use client'

import { useHideMobileDock } from '@/components/dashboard/mobile-dock-visibility'
import { WorkspaceMobileHeader } from '@/components/dashboard/workspace-mobile-header'
import { FilmingDayView } from '@/components/script/filming/filming-day'
import { scriptSurfaceClass, scriptSurfaceProps } from '@/components/script/script-theme'
import styles from '@/components/script/scripts-workspace.module.css'
import { parseFilmingScripts } from '@/lib/filming-day'
import { useSearchParams } from 'next/navigation'

export default function FilmingDayPage() {
  const params = useSearchParams()
  useHideMobileDock(true)
  return (
    <div
      className={`${scriptSurfaceClass} ${styles.workspace}`}
      data-script-view="editor"
      {...scriptSurfaceProps}
    >
      <WorkspaceMobileHeader />
      <FilmingDayView
        scriptIds={parseFilmingScripts(params.get('scripts'))}
        sceneKey={params.get('scene')}
      />
    </div>
  )
}
