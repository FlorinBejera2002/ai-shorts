import { useEffect, useRef, useState } from 'react'
import { FileVideo } from 'lucide-react'
import styles from './story-sources.module.css'

interface Props {
  thumbnailURL?: string
  /** Playable source for a frame when no thumbnail exists yet. */
  videoURL?: string
  /** Reports the duration of a local file once its metadata loads. */
  onMetadata?: (seconds: number) => void
}

/** Preview image that fills a footage card. */
export function SourceThumb({ thumbnailURL, videoURL, onMetadata }: Props) {
  if (thumbnailURL) return <img src={thumbnailURL} alt="" className={styles.thumb} />
  if (!videoURL) return <FrameFallback />
  // Every project refresh signs a new link; the path tells whether the file changed.
  return <VideoFrame key={videoURL.split('?')[0]} url={videoURL} onMetadata={onMetadata} />
}

/** First frame of a video. Saved footage loads only near the viewport, so a long list stays light. */
function VideoFrame({ url, onMetadata }: { url: string; onMetadata?: Props['onMetadata'] }) {
  const [source] = useState(url)
  const [failed, setFailed] = useState(false)
  const [visible, setVisible] = useState(false)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (!video.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setVisible(true)
        observer.disconnect()
      },
      { rootMargin: '200px' }
    )
    observer.observe(video.current)
    return () => observer.disconnect()
  }, [])

  if (failed) return <FrameFallback />
  return (
    <video
      ref={video}
      // Safari paints a frame only when the link names a start time.
      src={visible || onMetadata ? `${source}#t=0.1` : undefined}
      preload="metadata"
      muted
      playsInline
      aria-hidden="true"
      className={styles.thumb}
      onError={() => setFailed(true)}
      onLoadedMetadata={(event) => {
        const seconds = event.currentTarget.duration
        if (onMetadata && Number.isFinite(seconds)) onMetadata(seconds)
      }}
    />
  )
}

function FrameFallback() {
  return (
    <span className={styles.thumbFallback} aria-hidden="true">
      <FileVideo size={22} />
    </span>
  )
}
