'use client'

import { Link, useRouter } from '@/i18n/navigation'
import { filmingTakes } from '@/lib/filming-day'
import type { ScriptRecord } from '@/lib/scripts-workspace'
import { toast } from '@/lib/toast'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import shared from '../scripts-workspace.module.css'
import type { FilmingDay } from './use-filming-day'
import styles from './filming-day.module.css'

const outlineButton = `${shared.secondaryButton} ${styles.outlineButton}`

const editHref = (projectId: string) => `/dashboard/create?mode=upload&story=${projectId}`

/** One script of the day: how much is filmed and the way to its edit. */
export function FilmingScriptCard({
  day,
  script,
  onRemove
}: {
  day: FilmingDay
  script: ScriptRecord
  onRemove?: () => void
}) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const edited = day.editedProject(script.id)

  return (
    <article className={`${shared.card} ${styles.script}`} data-filming-script={script.id}>
      <div className={styles.scriptHeading}>
        <h2>{script.title}</h2>
        {onRemove && (
          <button
            type="button"
            className={styles.remove}
            aria-label={t('removeScript', { title: script.title })}
            disabled={day.unsaved}
            onClick={onRemove}
          >
            <X aria-hidden="true" />
          </button>
        )}
      </div>
      {edited ? (
        <div className={styles.scriptActions}>
          <Link href={editHref(edited.id)} className={shared.primaryButton}>
            {t('openEdit')}
          </Link>
          <button
            type="button"
            className={outlineButton}
            onClick={() => day.filmAgain(script.id)}
          >
            {t('filmAgain')}
          </button>
        </div>
      ) : (
        <ScriptProgress day={day} script={script} />
      )}
    </article>
  )
}

function ScriptProgress({ day, script }: { day: FilmingDay; script: ScriptRecord }) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const router = useRouter()
  const [opening, setOpening] = useState(false)
  const statuses = filmingTakes(script).map((take) => day.takeState(take).status)
  const done = statuses.filter((status) => status === 'done').length

  async function edit() {
    setOpening(true)
    try {
      const projectId = await day.prepareEdit(script)
      if (projectId) router.push(editHref(projectId))
    } catch {
      toast.error(t('openFailed'))
    } finally {
      setOpening(false)
    }
  }

  return (
    <>
      <p className={styles.progressLabel}>{t('progress', { done, total: statuses.length })}</p>
      <progress
        className={styles.progress}
        value={done}
        max={Math.max(1, statuses.length)}
        aria-label={script.title}
      />
      {done > 0 && (
        <div className={styles.scriptActions}>
          <button
            type="button"
            className={done === statuses.length ? shared.primaryButton : outlineButton}
            // Opening the edit leaves this page, which would stop any upload.
            disabled={day.unsaved || opening}
            onClick={() => void edit()}
            data-filming-edit=""
          >
            {t('edit')}
          </button>
        </div>
      )}
    </>
  )
}
