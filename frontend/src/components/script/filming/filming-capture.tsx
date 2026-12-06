'use client'

import type { FilmingTake } from '@/lib/filming-day'
import { activePhoneLens } from '@/lib/filming-setup'
import { FolderOpen, Video } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ChangeEvent, useRef, useSyncExternalStore } from 'react'
import shared from '../scripts-workspace.module.css'
import { FilmingStatus } from './filming-status'
import { FilmingTakeChecks } from './filming-take-checks'
import type { TakeState } from './use-filming-day'
import styles from './filming-day.module.css'
import { outlineButtonClass } from './filming-buttons'

const touchQuery = '(pointer: coarse)'

function subscribeToTouch(callback: () => void) {
  const media = window.matchMedia(touchQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

/** Only a phone or tablet opens its camera from a file field. */
function useTouchDevice() {
  return useSyncExternalStore(
    subscribeToTouch,
    () => window.matchMedia(touchQuery).matches,
    () => false
  )
}

/** Films with the phone's own camera or takes an existing video, then moves on. */
export function FilmingCapture({
  take,
  state,
  last,
  onVideo,
  onRetry,
  onNext
}: {
  take: FilmingTake
  state: TakeState
  last: boolean
  onVideo: (file: File) => void
  onRetry: () => void
  onNext: () => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const cameraInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const opensCamera = useTouchDevice() && take.setup.device === 'phone'
  const filmed = state.status !== 'empty'
  const preparing = state.status === 'preparing'
  const frontCamera = activePhoneLens(take.shot, take.setup) === 'front'

  /** Opens the camera, or the file chooser where no camera is offered, for this scene again. */
  function retake() {
    ;(opensCamera ? cameraInput : fileInput).current?.click()
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Choosing the same file again must still count as a change.
    event.target.value = ''
    if (file) onVideo(file)
  }

  return (
    <footer className={styles.capture}>
      <input
        ref={cameraInput}
        type="file"
        accept="video/*"
        capture={frontCamera ? 'user' : 'environment'}
        hidden
        aria-label={t('film')}
        onChange={choose}
      />
      <input
        ref={fileInput}
        type="file"
        accept="video/*,.mov,.mkv"
        hidden
        aria-label={t('chooseVideo')}
        onChange={choose}
        data-filming-file=""
      />

      {filmed && (
        <div className={styles.captureStatus}>
          <FilmingStatus state={state} />
          {state.status === 'failed' && (
            <button type="button" className={styles.textButton} onClick={onRetry}>
              {t('retry')}
            </button>
          )}
          {state.error && <p>{state.error}</p>}
          {state.status === 'done' && state.file && (
            <FilmingTakeChecks take={take} file={state.file} onRetake={retake} />
          )}
        </div>
      )}

      <div className={styles.captureActions}>
        {filmed && (
          <button
            type="button"
            className={shared.primaryButton}
            onClick={onNext}
            data-filming-next=""
          >
            {t(last ? 'finish' : 'next')}
          </button>
        )}
        {opensCamera && (
          <button
            type="button"
            className={filmed ? outlineButtonClass : shared.primaryButton}
            disabled={preparing}
            onClick={() => cameraInput.current?.click()}
            data-filming-camera=""
          >
            <Video aria-hidden="true" />
            {t(filmed ? 'filmAgain' : 'film')}
          </button>
        )}
        <button
          type="button"
          className={filmed || opensCamera ? outlineButtonClass : shared.primaryButton}
          disabled={preparing}
          onClick={() => fileInput.current?.click()}
        >
          <FolderOpen aria-hidden="true" />
          {t('chooseVideo')}
        </button>
      </div>
    </footer>
  )
}
