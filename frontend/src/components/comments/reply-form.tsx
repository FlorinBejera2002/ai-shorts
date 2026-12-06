'use client'

import ui from '@/components/shared/reference-ui.module.css'
import { useTranslations } from 'next-intl'
import { type FormEvent, useState } from 'react'
import styles from './comments.module.css'

const REPLY_LIMIT = 2200

/** Keeps the typed text when the network refuses the reply. */
export function ReplyForm({ author, onSend }: { author: string; onSend: (message: string) => Promise<void> }) {
  const t = useTranslations('comments')
  const [message, setMessage] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle')
  const sending = state === 'sending'

  async function submit(event: FormEvent) {
    event.preventDefault()
    setState('sending')
    try {
      await onSend(message.trim())
    } catch {
      setState('failed')
    }
  }

  return (
    <form className={styles.replyForm} onSubmit={(event) => void submit(event)}>
      <textarea
        // biome-ignore lint/a11y/noAutofocus: the field opens on the user's own request to reply.
        autoFocus
        rows={2}
        maxLength={REPLY_LIMIT}
        value={message}
        disabled={sending}
        aria-label={t('replyTo', { author })}
        placeholder={t('replyTo', { author })}
        onChange={(event) => setMessage(event.target.value)}
      />
      {state === 'failed' && (
        <p role="alert" className={ui.fieldError}>
          {t('actionFailed')}
        </p>
      )}
      <button type="submit" className={`${ui.button} ${ui.primary} ${ui.focus} ${styles.send}`} disabled={sending || !message.trim()} aria-busy={sending || undefined}>
        {t(sending ? 'sending' : 'send')}
      </button>
    </form>
  )
}
