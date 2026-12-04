'use client'

import { PublishingPlatformIcon } from '@/components/publishing/publishing-platform-icon'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { ContentPlatform } from '@/lib/content-calendar'
import type { MetaPostFormat } from '@/lib/story-post'
import { useTranslations } from 'next-intl'
import styles from './post-composer.module.css'

const FORMATS: MetaPostFormat[] = ['post', 'story']

/** Post or story, for the selected Instagram and Facebook accounts only. */
export function ComposerFormat({ platforms, value, disabled, onChange }: {
  platforms: ContentPlatform[]
  value: MetaPostFormat
  disabled: boolean
  onChange: (format: MetaPostFormat) => void
}) {
  const t = useTranslations('contentCalendar.composer')
  return (
    <div className={styles.format}>
      <Tabs value={value} onValueChange={next => onChange(next as MetaPostFormat)} className="gap-0">
        <TabsList className={styles.modeTabs} aria-label={t('format')}>
          {FORMATS.map(format => (
            <TabsTrigger key={format} value={format} disabled={disabled} className={styles.modeTab}>
              {t(`formats.${format}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <span className={styles.optionPlatforms} aria-hidden="true">
        {platforms.map(platform => (
          <span key={platform} className={styles.optionPlatform} data-provider={platform}>
            <PublishingPlatformIcon platform={platform} />
          </span>
        ))}
      </span>
    </div>
  )
}
