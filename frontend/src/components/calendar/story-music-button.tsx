'use client'

import { Button } from '@/components/ui/button'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { useStoryShare } from '@/hooks/use-story-share'
import type { ScheduledPostRecord } from '@/lib/content-calendar'
import { Music } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { ComposerFieldError } from './post-composer-sections'
import styles from './post-composer.module.css'

/** Instagram's music library exists only in its own app, so the story is finished there. */
export function StoryMusicButton({ post, disabled }: { post: ScheduledPostRecord; disabled: boolean }) {
  const t = useTranslations('contentCalendar.composer')
  const { supported, state, share } = useStoryShare(post)
  if (!supported) return null
  return (
    <>
      <Button type="button" variant="outline" className={styles.storyMusic} disabled={disabled || state === 'loading'} onClick={() => void share()}>
        {state === 'loading' ? <LoadingIndicator className="size-4" /> : <Music className="size-4" aria-hidden="true" />}
        {t(state === 'ready' ? 'openInstagram' : 'addMusic')}
      </Button>
      <ComposerFieldError id="story-music-error" message={state === 'error' ? t('musicError') : undefined} />
    </>
  )
}
