'use client'

import ui from '@/components/shared/reference-ui.module.css'
import { PROJECT_NAME_LIMIT } from '@/lib/publishing-projects'
import { useTranslations } from 'next-intl'
import { type FormEvent, type ReactNode, useId, useState } from 'react'
import styles from './projects.module.css'

/** The project name field with its error; the caller renders the buttons. */
export function ProjectNameForm({
  initialName = '',
  autoFocus,
  onSubmit,
  actions
}: {
  initialName?: string
  autoFocus?: boolean
  onSubmit: (name: string) => Promise<string | null>
  actions: (valid: boolean) => ReactNode
}) {
  const t = useTranslations('publishingProjects')
  const errorId = useId()
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string | null>(null)
  const trimmed = name.trim()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (trimmed) setError(await onSubmit(trimmed))
  }

  return (
    <form className={ui.form} onSubmit={(event) => void submit(event)} noValidate>
      <label className={ui.field}>
        <span>{t('nameLabel')}</span>
        <span className={`${ui.fieldBox} ${styles.nameBox}`}>
          <input
            value={name}
            autoFocus={autoFocus}
            maxLength={PROJECT_NAME_LIMIT}
            placeholder={t('namePlaceholder')}
            autoComplete="off"
            aria-invalid={error !== null}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              setName(event.target.value)
              setError(null)
            }}
          />
        </span>
        {error && (
          <p id={errorId} role="alert" className={ui.fieldError}>
            {error}
          </p>
        )}
      </label>
      {actions(trimmed.length > 0 && trimmed !== initialName)}
    </form>
  )
}
