'use client'

import { apiFetch, authClient } from '@/lib/auth'
import { MAX_FILMING_SCRIPTS } from '@/lib/filming-day'
import type { ScriptRecord } from '@/lib/scripts-workspace'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ScriptSheet } from '../script-sheet'
import { ScriptStateSkeleton } from '../script-state-card'
import shared from '../scripts-workspace.module.css'
import styles from './filming-day.module.css'

const outlineButton = `${shared.secondaryButton} ${styles.outlineButton}`

async function loadScripts(signal: AbortSignal): Promise<ScriptRecord[]> {
  const response = await apiFetch('/api/scripts/items', { signal })
  if (!response.ok) throw new Error(`Scripts request failed (${response.status})`)
  const { scripts } = await response.json()
  return scripts
}

/** Chooses which scripts are filmed today; the day changes once the choice is confirmed. */
export function FilmingScriptPicker({
  open,
  onOpenChange,
  selected,
  onSelect
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selected: string[]
  onSelect: (ids: string[]) => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay')

  return (
    <ScriptSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('chooseScripts')}
      className={styles.panel}
    >
      <ScriptChoices
        initial={selected}
        onConfirm={(ids) => {
          onOpenChange(false)
          onSelect(ids)
        }}
      />
    </ScriptSheet>
  )
}

function ScriptChoices({
  initial,
  onConfirm
}: {
  initial: string[]
  onConfirm: (ids: string[]) => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const userID = authClient.getSnapshot().user?.id ?? ''
  const [chosen, setChosen] = useState(initial)
  const scripts = useQuery({
    queryKey: ['filming-scripts', userID],
    queryFn: ({ signal }) => loadScripts(signal)
  })
  const filmable = scripts.data?.filter((script) => script.snapshot?.scenes?.length)

  function toggle(id: string) {
    setChosen((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    )
  }

  return (
    <>
      <div className={styles.options}>
        {scripts.isPending && <ScriptStateSkeleton />}
        {scripts.isError && (
          <button
            type="button"
            className={outlineButton}
            onClick={() => void scripts.refetch()}
          >
            {t('retry')}
          </button>
        )}
        {filmable?.length === 0 && <p className={styles.noOptions}>{t('noScripts')}</p>}
        {filmable?.map((script) => {
          const checked = chosen.includes(script.id)
          return (
            <label key={script.id} className={styles.option}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && chosen.length >= MAX_FILMING_SCRIPTS}
                onChange={() => toggle(script.id)}
              />
              <span>{script.title}</span>
            </label>
          )
        })}
      </div>
      <button
        type="button"
        className={`${shared.primaryButton} ${styles.panelDone}`}
        onClick={() => onConfirm(chosen)}
      >
        {t('finish')}
      </button>
    </>
  )
}
