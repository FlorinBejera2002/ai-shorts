import { PlatformBrandIcon } from '@/components/publishing/platform-brand-icon'
import ui from '@/components/shared/reference-ui.module.css'
import type { CommentThread } from '@/lib/post-comments'
import { ArrowUpRight } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { type CommentActions, CommentItem } from './comment-item'
import styles from './comments.module.css'

/** A post and the comments under it. */
export function CommentThreadCard({ thread, actions }: { thread: CommentThread; actions: CommentActions }) {
  const t = useTranslations('comments')
  const locale = useLocale()
  return (
    <article className={styles.thread} data-comment-thread={thread.postId}>
      <header className={styles.post}>
        <span className={styles.postMedia}>
          {thread.imageUrl && <img src={thread.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />}
          <PlatformBrandIcon provider={thread.provider} className={styles.platform} />
        </span>
        <div className={styles.postText}>
          <h2>{thread.caption || t('untitled')}</h2>
          <time dateTime={thread.createdAt}>{new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(thread.createdAt))}</time>
        </div>
        {thread.url && (
          <a href={thread.url} target="_blank" rel="noopener noreferrer" className={`${ui.iconButton} ${ui.focus} ${styles.open}`} aria-label={t('openPost')}>
            <ArrowUpRight aria-hidden="true" />
          </a>
        )}
      </header>
      {thread.comments.length > 0 ? (
        <ul className={styles.comments}>
          {thread.comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} actions={actions} />
          ))}
        </ul>
      ) : (
        <p className={styles.noComments}>{t('empty')}</p>
      )}
    </article>
  )
}
