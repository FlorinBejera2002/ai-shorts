'use client'

import { PlatformBrandIcon } from '@/components/publishing/platform-brand-icon'
import { referenceSurface } from '@/components/shared/reference-overlay'
import ui from '@/components/shared/reference-ui.module.css'
import { PUBLISHING_PROVIDER_CATALOG } from '@/lib/publishing'
import { useTranslations } from 'next-intl'
import { ProjectNameForm } from './project-name-form'
import styles from './projects.module.css'
import type { PublishingProjectsController } from './use-publishing-projects'

/** Shown before any project exists: a project is the place where accounts are connected. */
export function FirstProject({ projects }: { projects: PublishingProjectsController }) {
  const t = useTranslations('publishingProjects')
  return (
    <section className={`${referenceSurface} ${styles.first}`} data-first-project="">
      <span className={styles.firstNetworks} aria-hidden="true">
        {PUBLISHING_PROVIDER_CATALOG.map(({ id }) => (
          <PlatformBrandIcon key={id} provider={id} className={styles.firstNetwork} />
        ))}
      </span>
      <h2 className={styles.firstTitle}>{t('first')}</h2>
      <div className={styles.firstForm}>
        <ProjectNameForm
          onSubmit={projects.create}
          actions={(valid) => (
            <button type="submit" className={`${ui.button} ${ui.primary} ${ui.focus}`} disabled={!valid || projects.busy}>
              {t('create')}
            </button>
          )}
        />
      </div>
    </section>
  )
}
