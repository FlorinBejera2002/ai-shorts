'use client'

import { CloseButton, OverlayTitle, ReferenceOverlay } from '@/components/shared/reference-overlay'
import ui from '@/components/shared/reference-ui.module.css'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { apiResourceQuery } from '@/hooks/use-api-resource'
import { useIsMobile } from '@/hooks/use-mobile'
import { formatClipLength } from '@/lib/clip-time'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Music, Pause, Play, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import styles from './instagram-music.module.css'

export type InstagramTrack = {
  id: string
  title: string
  artist: string
  durationMs: number
  coverUrl?: string
  previewUrl?: string
}

const SEARCH_DELAY = 350

/** Searches Instagram's library; the trending tracks show until something is typed. */
export function InstagramMusicDialog({
  accountId,
  onChoose,
  onClose
}: {
  accountId: string
  onChoose: (track: InstagramTrack) => void
  onClose: () => void
}) {
  const t = useTranslations('publishing.music')
  const mobile = useIsMobile()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [playing, setPlaying] = useState<InstagramTrack | null>(null)
  const delay = useRef<number | undefined>(undefined)
  const { data, isError, isFetching, refetch } = useQuery({
    ...apiResourceQuery<{ tracks: InstagramTrack[] }>(`/api/publishing/accounts/${accountId}/music?${new URLSearchParams({ q: query })}`),
    placeholderData: keepPreviousData,
    retry: false
  })

  useEffect(() => () => window.clearTimeout(delay.current), [])

  function type(value: string) {
    setSearch(value)
    window.clearTimeout(delay.current)
    delay.current = window.setTimeout(() => setQuery(value.trim()), SEARCH_DELAY)
  }

  return (
    <ReferenceOverlay open wide described={false} mobile={mobile} onClose={onClose}>
      <div className={ui.sheetHead}>
        <OverlayTitle mobile={mobile}>{t('label')}</OverlayTitle>
        <span className={styles.spacer} />
        <CloseButton onClick={onClose} />
      </div>
      <label className={ui.fieldBox}>
        <Search className={styles.searchIcon} aria-hidden="true" />
        <input type="search" value={search} maxLength={100} placeholder={t('search')} aria-label={t('search')} onChange={(event) => type(event.target.value)} />
        {isFetching && <LoadingIndicator className="size-4" />}
      </label>
      {isError && (
        <div role="alert" className={styles.notice}>
          {t('error')}
          <button type="button" className={`${ui.button} ${ui.secondary} ${ui.focus}`} onClick={() => void refetch()}>
            {t('retry')}
          </button>
        </div>
      )}
      {!isError && data && !data.tracks.length && <p className={styles.notice}>{t('empty')}</p>}
      {!isError && (
        <ul className={styles.tracks} aria-busy={isFetching}>
          {data?.tracks.map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              playing={playing?.id === track.id}
              onPlay={() => setPlaying((current) => (current?.id === track.id ? null : track))}
              onChoose={() => onChoose(track)}
            />
          ))}
        </ul>
      )}
      {playing?.previewUrl && (
        // biome-ignore lint/a11y/useMediaCaption: a music sample has no speech to caption.
        <audio key={playing.id} src={playing.previewUrl} autoPlay onEnded={() => setPlaying(null)} onError={() => setPlaying(null)} />
      )}
    </ReferenceOverlay>
  )
}

function TrackRow({ track, playing, onPlay, onChoose }: { track: InstagramTrack; playing: boolean; onPlay: () => void; onChoose: () => void }) {
  const t = useTranslations('publishing.music')
  return (
    <li className={styles.track} data-music-track={track.id}>
      <button type="button" className={`${styles.trackChoice} ${ui.focus}`} onClick={onChoose}>
        <span className={styles.cover}>
          {track.coverUrl ? <img src={track.coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <Music aria-hidden="true" />}
        </span>
        <span className={styles.trackText}>
          <strong>{track.title}</strong>
          <span>{[track.artist, track.durationMs > 0 && formatClipLength(track.durationMs / 1000)].filter(Boolean).join(' · ')}</span>
        </span>
      </button>
      {track.previewUrl && (
        <button type="button" className={`${ui.iconButton} ${ui.focus} ${styles.play}`} aria-pressed={playing} aria-label={t(playing ? 'pause' : 'play', { title: track.title })} onClick={onPlay}>
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
      )}
    </li>
  )
}
