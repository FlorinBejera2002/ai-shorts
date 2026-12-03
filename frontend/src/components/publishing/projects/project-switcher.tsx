'use client'

import { PlatformBrandIcon } from '@/components/publishing/platform-brand-icon'
import { OverlayTitle, ReferenceOverlay, SheetMenu, referenceSurface } from '@/components/shared/reference-overlay'
import ui from '@/components/shared/reference-ui.module.css'
import { useIsMobile } from '@/hooks/use-mobile'
import { PUBLISHING_PROVIDER_CATALOG, type PublishingAccount, isPublishingAccountUsable } from '@/lib/publishing'
import type { PublishingProject } from '@/lib/publishing-projects'
import { Check, ChevronDown, Folder, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import styles from './projects.module.css'
import type { PublishingProjectsController } from './use-publishing-projects'

/** Every network in the fixed order; the ones without a connected account are faint. */
function ProjectNetworks({ accounts }: { accounts: PublishingAccount[] }) {
  return (
    <span className={styles.networks} aria-hidden="true">
      {PUBLISHING_PROVIDER_CATALOG.map(({ id }) => (
        <PlatformBrandIcon
          key={id}
          provider={id}
          className={`${styles.network} ${
            accounts.some((account) => account.provider === id && isPublishingAccountUsable(account)) ? '' : styles.networkOff
          }`}
        />
      ))}
    </span>
  )
}

/** The current project, and the list of projects with the accounts connected in each. */
export function ProjectSwitcher({
  projects,
  accounts,
  manage = true,
  disabled,
  onSelect = projects.select
}: {
  projects: PublishingProjectsController
  /** Accounts of every project. */
  accounts: PublishingAccount[]
  /** False where projects can only be chosen, such as the post form. */
  manage?: boolean
  disabled?: boolean
  onSelect?: (id: string) => void
}) {
  const t = useTranslations('publishingProjects')
  const mobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const current = projects.project
  if (!current) return null

  function choose(action: () => void) {
    setOpen(false)
    action()
  }

  const items = (
    <>
      {projects.projects.map((project: PublishingProject) => (
        <button
          key={project.id}
          type="button"
          role="menuitemradio"
          aria-checked={project.id === current.id}
          className={`${ui.item} ${styles.project}`}
          data-publishing-project={project.id}
          onClick={() => choose(() => onSelect(project.id))}
        >
          <span className={styles.projectName}>{project.name}</span>
          {project.locked && <Lock className={styles.lock} aria-label={t('locked')} />}
          <ProjectNetworks accounts={accounts.filter((account) => account.projectId === project.id)} />
          <span className={styles.check} aria-hidden="true">
            {project.id === current.id && <Check />}
          </span>
        </button>
      ))}
      {manage && (
        <>
          <hr className={`${ui.separator} ${styles.rule}`} />
          <button type="button" role="menuitem" className={ui.item} onClick={() => choose(projects.openCreate)}>
            <Plus aria-hidden="true" />
            <span>{t('new')}</span>
          </button>
          <button type="button" role="menuitem" className={ui.item} onClick={() => choose(() => projects.openRename(current))}>
            <Pencil aria-hidden="true" />
            <span>{t('rename', { name: current.name })}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-danger=""
            className={ui.item}
            onClick={() => choose(() => projects.openDelete(current))}
          >
            <Trash2 aria-hidden="true" />
            <span>{t('deleteNamed', { name: current.name })}</span>
          </button>
        </>
      )}
    </>
  )

  const trigger = (
    <button
      type="button"
      className={styles.trigger}
      disabled={disabled}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={t('current', { name: current.name })}
      data-project-trigger=""
      onClick={() => setOpen(!open)}
    >
      <Folder aria-hidden="true" />
      <span>{current.name}</span>
      {current.locked && <Lock aria-label={t('locked')} />}
      <ChevronDown aria-hidden="true" />
    </button>
  )

  if (mobile)
    return (
      <>
        {trigger}
        <ReferenceOverlay open={open} mobile described={false} onClose={() => setOpen(false)}>
          <OverlayTitle mobile>{t('title')}</OverlayTitle>
          <SheetMenu label={t('title')} className={ui.sheetList}>
            {items}
          </SheetMenu>
        </ReferenceOverlay>
      </>
    )

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor asChild>{trigger}</Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          collisionPadding={12}
          data-publish-surface=""
          aria-label={t('title')}
          className={`${referenceSurface} ${styles.popover}`}
          onInteractOutside={(event) => {
            // The trigger toggles the list itself.
            if (event.target instanceof Element && event.target.closest('[data-project-trigger]')) event.preventDefault()
          }}
        >
          <SheetMenu label={t('title')} className={`${ui.menu} ${styles.menu}`}>
            <span className={styles.menuTitle} aria-hidden="true">
              {t('title')}
            </span>
            {items}
          </SheetMenu>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
