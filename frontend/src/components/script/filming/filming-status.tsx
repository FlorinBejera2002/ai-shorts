'use client'

import { Check, CircleAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'
import shared from '../scripts-workspace.module.css'
import type { TakeState } from './use-filming-day'
import styles from './filming-day.module.css'

function StatusMark({ status }: { status: TakeState['status'] }) {
  if (status === 'empty') return null
  if (status === 'done') return <Check aria-hidden="true" />
  if (status === 'failed') return <CircleAlert aria-hidden="true" />
  return <span className={shared.spinner} aria-hidden="true" />
}

/** Where the video of a scene is. The compact form shows only a mark. */
export function FilmingStatus({ state, compact = false }: { state: TakeState; compact?: boolean }) {
  const t = useTranslations('scriptGenerator.filmingDay.status')

  return (
    <span
      className={styles.status}
      data-filming-status={state.status}
      role={compact ? undefined : 'status'}
    >
      <StatusMark status={state.status} />
      <span className={compact ? 'sr-only' : undefined}>
        {state.status === 'uploading'
          ? t('uploading', { percent: state.percent })
          : t(state.status)}
      </span>
    </span>
  )
}
