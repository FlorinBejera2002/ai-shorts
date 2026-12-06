'use client'

import type { FilmingTake } from '@/lib/filming-day'
import { isIndoorEnvironment } from '@/lib/coach-environment'
import { placeCamera } from '@/lib/filming-setup'
import { motionGeometryOf, sceneMotionOf } from '@/lib/scene-motion'
import { ChevronLeft, MoveDiagonal, Pin } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { cleanDialogue, sceneDuration } from '../shooting-coach-utils'
import { useFilmingLabels } from '../use-filming-labels'
import { FilmingCapture } from './filming-capture'
import { FilmingMotionCard } from './filming-motion-card'
import { FilmingStage } from './filming-stage'
import type { FilmingDay } from './use-filming-day'
import styles from './filming-day.module.css'

/** One scene per screen: where the camera goes, what to say and the video itself. */
export function FilmingScene({
  day,
  take,
  onBack,
  onNext
}: {
  day: FilmingDay
  take: FilmingTake
  onBack: () => void
  onNext: () => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const tCoach = useTranslations('scriptGenerator.coach')
  const state = day.takeState(take)
  const labels = useFilmingLabels()
  const production = day.scripts.find((script) => script.id === take.scriptId)?.snapshot?.production
  // The camera is limited by the ceiling only indoors, as the coach places it.
  const indoor = isIndoorEnvironment(take.scene.shoot, production)
  const dialogue = cleanDialogue(take.scene.dialogue)
  const sceneMotion = useMemo(
    () =>
      sceneMotionOf({
        shoot: take.scene.shoot,
        durationSeconds: sceneDuration(take.scene),
        sceneNumber: take.scene.scene_number,
        geometry: motionGeometryOf(placeCamera(take.shot, take.setup, { indoor }))
      }),
    [take, indoor]
  )
  // The first scene filmed from a position is the one the camera moves for.
  const moves = day.positions.some((position) => position.takes[0] === take)
  const last = day.takes.every(
    (item) => item === take || day.takeState(item).status !== 'empty'
  )

  return (
    <section className={styles.scene} data-filming-scene={take.key}>
      <header className={styles.header}>
        <button type="button" className={styles.back} aria-label={t('title')} onClick={onBack}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <div className={styles.sceneHeading}>
          <h1>{t('scene', { number: take.order + 1 })}</h1>
          {day.scripts.length > 1 && <p>{take.scriptTitle}</p>}
        </div>
        <span className={styles.counter}>
          {t('takeCount', { current: day.takes.indexOf(take) + 1, total: day.takes.length })}
        </span>
      </header>

      <div className={styles.sceneBody}>
        <FilmingStage take={take} videoUrl={state.videoUrl} indoor={indoor} sceneMotion={sceneMotion} />
        <div className={styles.guide}>
          <CameraPlace take={take} moves={moves} indoor={indoor} />
          {sceneMotion && <FilmingMotionCard sceneMotion={sceneMotion} lens={labels.lens(take.shot, take.setup)} />}
          <blockquote className={styles.line} data-empty={!dialogue}>
            {dialogue || tCoach('noDialogue')}
          </blockquote>
          {take.scene.visual_description && (
            <p className={styles.action}>{take.scene.visual_description}</p>
          )}
        </div>
      </div>

      <FilmingCapture
        take={take}
        state={state}
        last={last}
        onVideo={(file) => void day.addVideo(take, file)}
        onRetry={() => day.retryUpload(take)}
        onNext={onNext}
      />
    </section>
  )
}

function CameraPlace({ take, moves, indoor }: { take: FilmingTake; moves: boolean; indoor: boolean }) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const labels = useFilmingLabels()
  const placement = placeCamera(take.shot, take.setup, { indoor })
  const device = take.setup.device === 'phone' ? 'phone' : 'other'

  return (
    <div className={styles.camera} data-filming-moves={moves}>
      {moves ? <MoveDiagonal aria-hidden="true" /> : <Pin aria-hidden="true" />}
      <div>
        <strong>{t(moves ? `moveDevice.${device}` : `keepDevice.${device}`)}</strong>
        <span>
          {t('placement', {
            distance: labels.metres(placement.distance),
            height: labels.metres(placement.height)
          })}
        </span>
        <span>
          {labels.shot(take.shot)} · {labels.lens(take.shot, take.setup)}
        </span>
      </div>
    </div>
  )
}
