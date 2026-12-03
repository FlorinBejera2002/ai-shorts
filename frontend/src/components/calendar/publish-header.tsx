import { ProjectSwitcher } from '@/components/publishing/projects/project-switcher'
import type { PublishingProjectsController } from '@/components/publishing/projects/use-publishing-projects'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import type { PublishingData, PublishingProvider } from '@/lib/publishing'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { CalendarAccountAvatars } from './calendar-account-avatars'
import styles from './calendar-publishing.module.css'

/** The page title, the current project with its accounts, and the new post action. */
export function PublishHeader({
  projects,
  data,
  error,
  busyProvider,
  onReload,
  onConnect,
  onCreatePost
}: {
  projects: PublishingProjectsController
  data: PublishingData | null
  error: string | null
  busyProvider: PublishingProvider | null
  onReload: () => void
  onConnect: (provider: PublishingProvider, consent?: boolean) => Promise<void>
  onCreatePost: () => void
}) {
  const t = useTranslations('contentCalendar')
  const projectT = useTranslations('publishingProjects')
  const freePosts = projects.access?.freePosts

  if (data && !projects.project)
    return (
      <header className={styles.header} data-empty="">
        <h1 className={styles.headerTitle}>{t('title')}</h1>
      </header>
    )

  return (
    <header className={styles.header}>
      <h1 className={styles.headerTitle}>{t('title')}</h1>
      <div className={styles.project}>
        <ProjectSwitcher projects={projects} accounts={data?.accounts ?? []} />
        <CalendarAccountAvatars
          data={projects.scoped}
          spareAccounts={projects.spareAccounts}
          onUseAccount={projects.assignAccount}
          error={error}
          onReload={onReload}
          onConnect={onConnect}
          busyProvider={busyProvider}
        />
      </div>
      <div className={styles.headerActions}>
        {freePosts && (
          <Link href="/dashboard/billing" className={styles.freePosts} data-free-posts="">
            {projectT('freePosts', freePosts)}
          </Link>
        )}
        <Button onClick={onCreatePost} className={styles.newPost} aria-label={t('actions.newPost')}>
          <Plus />
          <span>{t('actions.newPost')}</span>
        </Button>
      </div>
    </header>
  )
}
