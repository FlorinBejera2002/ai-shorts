'use client'

import { Link } from '@/i18n/navigation'
import { useTranslations } from 'next-intl'
import styles from './auth-canvas.module.css'

type AuthTab = 'login' | 'register'

const TABS: { key: AuthTab; href: '/login' | '/register' }[] = [
  { key: 'login', href: '/login' },
  { key: 'register', href: '/register' }
]

/**
 * Sign in / create account switch shown at the top of the auth card.
 * The items navigate between pages, so they are links in a named nav with
 * `aria-current`, not an ARIA tablist (which promises tab panels and arrow keys).
 */
export function AuthCanvasTabs({ active }: { active: AuthTab }) {
  const t = useTranslations('auth')
  const tc = useTranslations('authCanvas')
  const labels: Record<AuthTab, string> = {
    login: t('signIn'),
    register: t('createAccount')
  }

  return (
    <nav aria-label={tc('tabsLabel')} className={styles.tabs}>
      {TABS.map((tab) => {
        const selected = tab.key === active
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={selected ? 'page' : undefined}
            className={
              selected ? `${styles.tab} ${styles.tabActive}` : styles.tab
            }
          >
            {labels[tab.key]}
          </Link>
        )
      })}
    </nav>
  )
}
