'use client'

import { CalendarMobileHeader } from '@/components/calendar/calendar-mobile-header'
import { ConnectionSuccessOverlay } from '@/components/calendar/connection-success-overlay'
import composer from '@/components/calendar/post-composer.module.css'
import { ProjectDialogs } from '@/components/publishing/projects/project-dialogs'
import { ProjectSwitcher } from '@/components/publishing/projects/project-switcher'
import { useProjectConnections } from '@/components/publishing/projects/use-project-connections'
import { referenceSurface } from '@/components/shared/reference-overlay'
import ui from '@/components/shared/reference-ui.module.css'
import { Button } from '@/components/ui/button'
import { useApiResource } from '@/hooks/use-api-resource'
import { useRouter } from '@/i18n/navigation'
import { type CommentThread, type PostComment, accountsWithoutComments, unansweredThreads } from '@/lib/post-comments'
import type { PublishingData } from '@/lib/publishing'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { CommentDeleteDialog } from './comment-delete-dialog'
import type { CommentActions } from './comment-item'
import { CommentResults } from './comment-results'
import styles from './comments.module.css'
import { ReconnectNotice } from './reconnect-notice'
import { useComments } from './use-comments'

const FILTERS = ['all', 'unanswered'] as const

/** Comments from Instagram and Facebook in one list, or those of the post named in the address. */
export function CommentsPage() {
  const t = useTranslations('comments')
  const calendarT = useTranslations('contentCalendar')
  const router = useRouter()
  const postId = useSearchParams().get('post')
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const [deleting, setDeleting] = useState<{ accountId: string; comment: PostComment } | null>(null)
  const publishing = useApiResource<PublishingData>('/api/publishing')
  const { projects, connectAccount, busyProvider, connectedProvider, finishConfirmation } = useProjectConnections(
    publishing.data,
    publishing.reload
  )
  const comments = useComments(projects.project?.id ?? null, postId)
  const incomplete = comments.failed || publishing.error !== null || Boolean(comments.list?.failedAccountIds.length)
  const missing = publishing.data?.engagement && !postId ? accountsWithoutComments(projects.scoped?.accounts ?? []) : []
  const threads = comments.list && (filter === 'all' ? comments.list.threads : unansweredThreads(comments.list.threads))

  function actionsFor(thread: CommentThread): CommentActions {
    return {
      reply: (comment, message) => comments.reply(thread.accountId, comment, message),
      setHidden: (comment, hidden) => comments.setHidden(thread.accountId, comment, hidden),
      requestDelete: (comment) => setDeleting({ accountId: thread.accountId, comment })
    }
  }

  function reload() {
    publishing.reload()
    comments.reload()
  }

  return (
    <div className={`${referenceSurface} dashboard-workspace ${styles.page}`} data-publish-surface="" data-comments-page="">
      <CalendarMobileHeader />
      <header className={composer.header}>
        <Button type="button" variant="ghost" className={composer.back} onClick={() => router.push('/dashboard/publish')} aria-label={calendarT('page.back')}>
          <ArrowLeft />
        </Button>
        <h1>{t('title')}</h1>
      </header>

      <div className={styles.toolbar}>
        {!postId && projects.projects.length > 1 && (
          <ProjectSwitcher projects={projects} accounts={publishing.data?.accounts ?? []} manage={false} />
        )}
        <div className={styles.filters} role="group" aria-label={t('filterLabel')}>
          {FILTERS.map((option) => (
            <button key={option} type="button" className={ui.focus} aria-pressed={filter === option} onClick={() => setFilter(option)}>
              {t(`filters.${option}`)}
            </button>
          ))}
        </div>
        <button type="button" className={`${ui.iconButton} ${ui.focus} ${styles.refresh}`} aria-label={t('refresh')} disabled={comments.refreshing} onClick={reload}>
          <RefreshCw aria-hidden="true" />
        </button>
      </div>

      {missing.map((account) => (
        <ReconnectNotice key={account.id} account={account} disabled={busyProvider !== null} onReconnect={() => void connectAccount(account.provider)} />
      ))}
      <CommentResults
        threads={threads}
        incomplete={incomplete}
        emptyTitle={missing.length ? null : t(filter === 'unanswered' ? 'emptyUnanswered' : 'empty')}
        actionsFor={actionsFor}
        onRetry={reload}
      />

      {deleting && <CommentDeleteDialog onClose={() => setDeleting(null)} onConfirm={() => comments.remove(deleting.accountId, deleting.comment)} />}
      <ProjectDialogs projects={projects} />
      {connectedProvider && <ConnectionSuccessOverlay provider={connectedProvider} onComplete={() => { finishConfirmation(); comments.reload() }} />}
    </div>
  )
}
