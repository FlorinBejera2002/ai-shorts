'use client'

import type { FilmingTake } from '@/lib/filming-day'
import { ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cleanDialogue } from '../shooting-coach-utils'
import { FilmingStatus } from './filming-status'
import type { TakeState } from './use-filming-day'
import styles from './filming-day.module.css'

export function FilmingTakeRow({
  take,
  state,
  showScript,
  onOpen
}: {
  take: FilmingTake
  state: TakeState
  showScript: boolean
  onOpen: () => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay')

  return (
    <button type="button" className={styles.take} onClick={onOpen} data-filming-take={take.key}>
      <span className={styles.takeText}>
        <span className={styles.takeMeta}>
          {t('scene', { number: take.order + 1 })}
          {showScript && ` · ${take.scriptTitle}`}
        </span>
        <span className={styles.takeLine}>
          {cleanDialogue(take.scene.dialogue) || take.scene.visual_description}
        </span>
      </span>
      <FilmingStatus state={state} compact />
      <ChevronRight className={styles.chevron} aria-hidden="true" />
    </button>
  )
}
