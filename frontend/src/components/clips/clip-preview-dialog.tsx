'use client'

import { CloseButton, OverlayTitle, ReferenceOverlay } from '@/components/shared/reference-overlay'
import ui from '@/components/shared/reference-ui.module.css'
import { Link } from '@/i18n/navigation'
import type { LibraryClip } from '@/lib/clips-library'
import { Pencil } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import styles from './clips.module.css'

/** "9:16" → "9 / 16" for CSS aspect-ratio; portrait when unknown. */
function cssRatio(aspectRatio: string) {
  const [width, height] = aspectRatio.split(':').map(Number)
  return width > 0 && height > 0 ? `${width} / ${height}` : '9 / 16'
}

/** Plays a clip in place; Studio opens only from the Edit action. `clip` null means closed. */
export function ClipPreviewDialog({
  clip,
  mobile,
  onClose
}: {
  clip: LibraryClip | null
  mobile: boolean
  onClose: () => void
}) {
  const t = useTranslations('clipsLibrary')
  return (
    <ReferenceOverlay open={clip !== null} wide described={false} mobile={mobile} onClose={onClose}>
      {clip && (
        <>
          <div className={styles.previewHead}>
            <OverlayTitle mobile={mobile}>{clip.title}</OverlayTitle>
            {!mobile && <CloseButton onClick={onClose} />}
          </div>
          <div
            className={styles.previewStage}
            style={{ '--clip-ratio': cssRatio(clip.aspectRatio) } as CSSProperties}
          >
            {clip.fileUrl ? (
              <video
                key={clip.id}
                src={clip.fileUrl}
                poster={clip.thumbnailUrl ?? undefined}
                controls
                playsInline
                preload="metadata"
                data-clip-preview-video=""
              />
            ) : (
              clip.thumbnailUrl && <img src={clip.thumbnailUrl} alt="" />
            )}
          </div>
          <div className={ui.actions}>
            <Link
              href={`/dashboard/clips/${encodeURIComponent(clip.id)}`}
              className={`${ui.button} ${ui.primary} ${ui.focus}`}
              onClick={onClose}
              data-clip-preview-edit=""
            >
              <Pencil aria-hidden="true" />
              {t('edit')}
            </Link>
          </div>
        </>
      )}
    </ReferenceOverlay>
  )
}
