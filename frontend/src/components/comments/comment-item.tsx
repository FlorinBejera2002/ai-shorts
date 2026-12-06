'use client'

import ui from '@/components/shared/reference-ui.module.css'
import { useToast } from '@/components/ui/toast'
import { formatClipAge } from '@/lib/clip-time'
import type { PostComment } from '@/lib/post-comments'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import styles from './comments.module.css'
import { ReplyForm } from './reply-form'

export type CommentActions = {
  reply: (comment: PostComment, message: string) => Promise<void>
  setHidden: (comment: PostComment, hidden: boolean) => Promise<void>
  /** Opens the confirmation. */
  requestDelete: (comment: PostComment) => void
}

/** One comment with its actions; only top-level comments can be answered. */
export function CommentItem({ comment, actions, isReply = false }: { comment: PostComment; actions: CommentActions; isReply?: boolean }) {
  const t = useTranslations('comments')
  const locale = useLocale()
  const addToast = useToast((state) => state.add)
  const [replying, setReplying] = useState(false)
  const [busy, setBusy] = useState(false)

  async function toggleHidden() {
    setBusy(true)
    try {
      await actions.setHidden(comment, !comment.hidden)
    } catch {
      addToast('error', t('actionFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className={styles.comment} data-comment={comment.id} data-reply={isReply || undefined} data-hidden={comment.hidden || undefined}>
      <div className={styles.commentHead}>
        <strong>{comment.author || t('unknownAuthor')}</strong>
        <time dateTime={comment.createdAt}>{formatClipAge(comment.createdAt, locale)}</time>
        {comment.hidden && <span className={styles.badge}>{t('hidden')}</span>}
      </div>
      <p className={styles.text}>{comment.text}</p>
      <div className={styles.commentActions}>
        {!isReply && (
          <button type="button" className={ui.focus} aria-expanded={replying} onClick={() => setReplying((open) => !open)}>
            {t('reply')}
          </button>
        )}
        {!comment.own && (
          <button type="button" className={ui.focus} disabled={busy} onClick={() => void toggleHidden()}>
            {t(comment.hidden ? 'show' : 'hide')}
          </button>
        )}
        <button type="button" className={ui.focus} disabled={busy} data-danger="" onClick={() => actions.requestDelete(comment)}>
          {t('delete')}
        </button>
      </div>
      {replying && (
        <ReplyForm
          author={comment.author}
          onSend={async (message) => {
            await actions.reply(comment, message)
            setReplying(false)
          }}
        />
      )}
      {comment.replies && comment.replies.length > 0 && (
        <ul className={styles.replies}>
          {comment.replies.map((reply) => (
            <CommentItem key={reply.id} comment={reply} actions={actions} isReply />
          ))}
        </ul>
      )}
    </li>
  )
}
