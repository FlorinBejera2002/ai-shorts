import type { PublishingStats } from '@/lib/content-calendar'
import { POST_STAT_KEYS, type PostStatKey } from '@/lib/post-stats'
import { Bookmark, Eye, Heart, type LucideIcon, MessageCircle, Send, Users } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import styles from './post-stats.module.css'

const ICONS: Record<PostStatKey, LucideIcon> = {
  views: Eye,
  reach: Users,
  likes: Heart,
  comments: MessageCircle,
  shares: Send,
  saves: Bookmark
}

/** The figures a network reported for a published post; unknown ones are left out. */
export function PostStats({ stats, className }: { stats: PublishingStats; className?: string }) {
  const t = useTranslations('contentCalendar.stats')
  const locale = useLocale()
  const reported = POST_STAT_KEYS.filter((key) => stats[key] !== undefined)
  if (!reported.length) return null
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 })
  return (
    <dl className={`${styles.stats} ${className ?? ''}`} data-post-stats="">
      {reported.map((key) => {
        const Icon = ICONS[key]
        const value = stats[key] ?? 0
        return (
          <div key={key} className={styles.stat} title={`${t(key)}: ${value.toLocaleString(locale)}`}>
            <dt>
              <Icon aria-hidden="true" />
              <span className="sr-only">{t(key)}</span>
            </dt>
            <dd>{compact.format(value)}</dd>
          </div>
        )
      })}
    </dl>
  )
}
