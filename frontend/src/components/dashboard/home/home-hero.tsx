'use client'

import { useAuth } from '@/components/auth/use-auth'
import { Link } from '@/i18n/navigation'
import { ChevronRight, FileText, Sparkles, Upload, Youtube } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { HomeCreateBar } from './home-create-bar'
import styles from './home.module.css'

const START_TILES = [
  { key: 'uploadVideo', href: '/dashboard/create?mode=upload', icon: Upload },
  { key: 'youtubeAccount', href: '/dashboard/create?mode=youtube&source=library', icon: Youtube },
  { key: 'writeScript', href: '/dashboard/script-generator', icon: FileText }
] as const

/** "Ce creăm azi?" card. `firstRun` shows the larger new-account version with the illustration. */
export function HomeHero({ firstRun = false }: { firstRun?: boolean }) {
  const t = useTranslations('dashboard.home')
  const { user } = useAuth()
  const firstName = user?.name?.trim().split(/\s+/)[0]
  const greeting = (
    <div className={styles.greeting}>
      <span>{firstName ? t('greeting', { name: firstName }) : t('greetingFallback')}</span>
      <h1 id="home-hero-title">{t(firstRun ? 'firstTitle' : 'title')}</h1>
    </div>
  )

  if (firstRun) {
    return (
      <section
        className={`${styles.card} ${styles.hero} ${styles.heroFirst}`}
        aria-labelledby="home-hero-title"
        data-home-hero="first-run"
        data-home-refresh-anchor=""
      >
        <div className={styles.heroCopy}>
          {greeting}
          <HomeCreateBar />
        </div>
        <img
          className={styles.heroIllustration}
          src="/illustrations/library-empty.webp"
          alt={t('firstIllustrationAlt')}
          width={250}
          height={250}
          decoding="async"
        />
      </section>
    )
  }

  return (
    <section
      className={`${styles.card} ${styles.hero}`}
      aria-labelledby="home-hero-title"
      data-home-hero="default"
      data-home-refresh-anchor=""
    >
      <div className={styles.heroTop}>
        {greeting}
        <Link href="/dashboard/create" className={styles.primaryButton} data-home-new-clip="">
          <Sparkles aria-hidden="true" />
          {t('create')}
        </Link>
      </div>
      <nav className={styles.startTiles} aria-label={t('shortcutsLabel')}>
        {START_TILES.map(({ key, href, icon: Icon }) => (
          <Link
            key={key}
            href={href}
            className={`${styles.startTile} ${styles.focusable}`}
            data-home-upload={key === 'uploadVideo' ? '' : undefined}
          >
            <span className={styles.iconTile}><Icon aria-hidden="true" /></span>
            <span className={styles.startTileLabel}>{t(`shortcuts.${key}`)}</span>
            <ChevronRight className={styles.chevron} aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </section>
  )
}
