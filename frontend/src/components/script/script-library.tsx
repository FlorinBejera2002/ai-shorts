'use client'

import type { ScriptRecord } from '@/lib/scripts-workspace'
import { Link } from '@/i18n/navigation'
import { Archive, Clapperboard, Plus, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { ScriptLibraryCard } from './script-library-card'
import { ScriptStateCard } from './script-state-card'
import shared from './scripts-workspace.module.css'
import styles from './script-library.module.css'

type ScriptLibraryProps = {
  records: ScriptRecord[]
  query: string
  includeArchived: boolean
  busy: boolean
  error: string
  creating: boolean
  onQueryChange: (value: string) => void
  onArchivedChange: (value: boolean) => void
  onRetry: () => void
  onOpen: (record: ScriptRecord) => void
  onNew: () => void
}

export function ScriptLibrary({
  records,
  query,
  includeArchived,
  busy,
  error,
  creating,
  onQueryChange,
  onArchivedChange,
  onRetry,
  onOpen,
  onNew
}: ScriptLibraryProps) {
  const t = useTranslations('scriptGenerator')
  const filtered = Boolean(query.trim()) || includeArchived

  function content() {
    if (error) {
      return (
        <ScriptStateCard
          role="alert"
          tone="danger"
          title={t('workspace.loadErrorTitle')}
          illustration={{ src: '/illustrations/load-error.webp', alt: '' }}
          className={styles.state}
        >
          <p className={styles.stateDetail}>{error}</p>
          <button type="button" className={shared.darkButton} onClick={onRetry}>
            {t('workspace.retry')}
          </button>
        </ScriptStateCard>
      )
    }
    if (records.length === 0 && busy) {
      return (
        <div className={styles.grid} aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className={styles.placeholder} />
          ))}
        </div>
      )
    }
    if (records.length === 0) {
      return (
        <ScriptStateCard
          title={t(filtered ? 'workspace.noResults' : 'workspace.emptyTitle')}
          illustration={{
            src: filtered ? '/illustrations/clips-noresults.webp' : '/illustrations/library-empty.webp',
            alt: ''
          }}
          className={styles.state}
        >
          {!filtered && (
            <button
              type="button"
              className={shared.primaryButton}
              onClick={onNew}
              disabled={creating}
            >
              {t('workspace.newScenario')}
            </button>
          )}
        </ScriptStateCard>
      )
    }
    return (
      <div className={styles.grid}>
        {records.map((record) => (
          <ScriptLibraryCard key={record.id} record={record} onOpen={onOpen} />
        ))}
      </div>
    )
  }

  return (
    <section
      className={styles.library}
      aria-labelledby="script-library-heading"
      aria-busy={busy}
      data-script-library=""
    >
      <h1 id="script-library-heading" className="sr-only">
        {t('workspace.title')}
      </h1>

      <div className={styles.filters}>
        <label className={styles.search}>
          <Search aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t('workspace.searchPlaceholder')}
            aria-label={t('workspace.searchLabel')}
          />
        </label>
        <label className={styles.archivedSwitch}>
          {t('workspace.archivedFilter')}
          <input
            type="checkbox"
            role="switch"
            checked={includeArchived}
            onChange={(event) => onArchivedChange(event.target.checked)}
          />
        </label>
        <button
          type="button"
          className={styles.archivedToggle}
          aria-pressed={includeArchived}
          aria-label={t('workspace.showArchived')}
          onClick={() => onArchivedChange(!includeArchived)}
        >
          <Archive aria-hidden="true" />
        </button>
        <Link
          href="/dashboard/script-generator/film"
          className={`${shared.secondaryButton} ${styles.newButton} ${styles.filmLink}`}
          data-script-film=""
        >
          <Clapperboard aria-hidden="true" />
          <span className={styles.newLabel}>{t('filmingDay.title')}</span>
        </Link>
        <button
          type="button"
          className={`${shared.primaryButton} ${styles.newButton}`}
          onClick={onNew}
          disabled={creating}
          data-script-new=""
        >
          <Plus aria-hidden="true" />
          <span className={styles.newLabel}>{t('workspace.newScenario')}</span>
        </button>
      </div>

      {!error && !busy && records.length > 0 && (
        <p className={styles.count} data-script-count="">
          {t('workspace.libraryCount', { count: records.length })}
          {includeArchived && ` ${t('workspace.archivedInclusive')}`}
        </p>
      )}

      {content()}
    </section>
  )
}
