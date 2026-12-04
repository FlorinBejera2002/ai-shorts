'use client'

import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { useSocialConnection } from '@/hooks/use-social-connection'
import { apiResourceQuery } from '@/hooks/use-api-resource'
import type { InstagramMusic } from '@/lib/content-calendar'
import type { PublishingAccount, PublishingData } from '@/lib/publishing'
import { useQueryClient } from '@tanstack/react-query'
import { Music, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ConnectionSuccessOverlay } from './connection-success-overlay'
import styles from './instagram-music.module.css'
import { InstagramMusicDialog } from './instagram-music-dialog'
import { OptionsRow } from './post-options-ui'

const VOLUMES = ['volume', 'videoVolume'] as const

/** Chooses a track from Instagram's library for a Reel, with the volume of the track and of the video. */
export function InstagramMusicField({
  account,
  idPrefix,
  disabled,
  value,
  onChange
}: {
  account: PublishingAccount
  idPrefix: string
  disabled: boolean
  value: InstagramMusic | null
  onChange: (music: InstagramMusic | null) => void
}) {
  const t = useTranslations('publishing.music')
  const queryClient = useQueryClient()
  const [choosing, setChoosing] = useState(false)
  const reload = () => void queryClient.invalidateQueries({ queryKey: apiResourceQuery<PublishingData>('/api/publishing').queryKey })
  const { connect, busyProvider, connectedProvider, finishConfirmation } = useSocialConnection(reload, account.projectId ?? null)
  const buttonId = `${idPrefix}-music`

  return (
    <>
      <OptionsRow
        htmlFor={buttonId}
        label={t('label')}
        control={
          <>
            <Button
              id={buttonId}
              type="button"
              variant="ghost"
              className={styles.choose}
              disabled={disabled || busyProvider !== null}
              onClick={() => (account.musicReady ? setChoosing(true) : void connect('facebook', false, 'instagram_music'))}
            >
              <Music aria-hidden="true" />
              <span>{value ? [value.title, value.artist].filter(Boolean).join(' · ') : t(account.musicReady ? 'choose' : 'connect')}</span>
            </Button>
            {value && (
              <Button type="button" variant="ghost" size="icon" className={styles.clear} disabled={disabled} aria-label={t('remove')} onClick={() => onChange(null)}>
                <X aria-hidden="true" />
              </Button>
            )}
          </>
        }
      />
      {value &&
        VOLUMES.map((key) => (
          <OptionsRow
            key={key}
            nested
            label={t(key)}
            control={
              <>
                <Slider
                  aria-label={t(key)}
                  min={1}
                  max={100}
                  className={styles.volume}
                  value={[value[key]]}
                  disabled={disabled}
                  onValueChange={([volume = value[key]]) => onChange({ ...value, [key]: volume })}
                />
                <output className={styles.volumeValue}>{value[key]}%</output>
              </>
            }
          />
        ))}
      {choosing && (
        <InstagramMusicDialog
          accountId={account.id}
          onClose={() => setChoosing(false)}
          onChoose={(track) => {
            onChange({ id: track.id, title: track.title, artist: track.artist, volume: value?.volume ?? 100, videoVolume: value?.videoVolume ?? 30 })
            setChoosing(false)
          }}
        />
      )}
      {connectedProvider && <ConnectionSuccessOverlay provider="instagram" onComplete={finishConfirmation} />}
    </>
  )
}
