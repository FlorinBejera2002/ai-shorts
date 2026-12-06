import ui from '@/components/shared/reference-ui.module.css'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import type { CommentThread } from '@/lib/post-comments'
import { useTranslations } from 'next-intl'
import type { CommentActions } from './comment-item'
import { CommentThreadCard } from './comment-thread-card'
import styles from './comments.module.css'

/** The loaded threads, or why there are none. `threads` is null until the first answer. */
export function CommentResults({
  threads,
  incomplete,
  emptyTitle,
  actionsFor,
  onRetry
}: {
  threads: CommentThread[] | null
  /** Some or all comments could not be read. */
  incomplete: boolean
  /** Shown when there is nothing to list; null when another notice explains it. */
  emptyTitle: string | null
  actionsFor: (thread: CommentThread) => CommentActions
  onRetry: () => void
}) {
  const t = useTranslations('comments')
  const calendarT = useTranslations('contentCalendar')

  if (!threads && !incomplete)
    return (
      <div className={styles.emptyState} role="status" aria-label={calendarT('loading')} aria-busy="true">
        <LoadingIndicator className="size-20" />
      </div>
    )
  if (threads?.length === 0 && !incomplete)
    return emptyTitle ? (
      <section className={styles.emptyState}>
        <h2>{emptyTitle}</h2>
      </section>
    ) : null

  return (
    <>
      {incomplete && (
        <section role="alert" className={styles.notice}>
          <h2>{t('loadFailed')}</h2>
          <button type="button" className={`${ui.button} ${ui.secondary} ${ui.focus}`} onClick={onRetry}>
            {t('retry')}
          </button>
        </section>
      )}
      <div className={styles.threads}>
        {threads?.map((thread) => (
          <CommentThreadCard key={`${thread.accountId}-${thread.postId}`} thread={thread} actions={actionsFor(thread)} />
        ))}
      </div>
    </>
  )
}
