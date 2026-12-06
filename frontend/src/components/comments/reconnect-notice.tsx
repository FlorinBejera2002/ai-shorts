import { PlatformBrandIcon } from '@/components/publishing/platform-brand-icon'
import ui from '@/components/shared/reference-ui.module.css'
import type { PublishingAccount } from '@/lib/publishing'
import { useTranslations } from 'next-intl'
import styles from './comments.module.css'

/** Asks to connect an account again so its comments and statistics can be read. */
export function ReconnectNotice({ account, disabled, onReconnect }: { account: PublishingAccount; disabled: boolean; onReconnect: () => void }) {
  const t = useTranslations('comments')
  return (
    <section className={styles.notice}>
      <PlatformBrandIcon provider={account.provider} className={styles.noticeIcon} />
      <h2>{t('reconnectTitle', { account: account.username ? `@${account.username}` : account.name })}</h2>
      <button type="button" className={`${ui.button} ${ui.primary} ${ui.focus}`} disabled={disabled} onClick={onReconnect}>
        {t('reconnect')}
      </button>
    </section>
  )
}
