'use client'

import {
  DeleteIllustration,
  OverlayActions,
  OverlayDescription,
  OverlayTitle,
  ReferenceOverlay
} from '@/components/shared/reference-overlay'
import ui from '@/components/shared/reference-ui.module.css'
import { useIsMobile } from '@/hooks/use-mobile'
import { useRouter } from '@/i18n/navigation'
import { useTranslations } from 'next-intl'
import { ProjectNameForm } from './project-name-form'
import type { PublishingProjectsController } from './use-publishing-projects'

/** Create, rename, delete and upgrade dialogs; mounted once by each page that manages projects. */
export function ProjectDialogs({ projects }: { projects: PublishingProjectsController }) {
  const t = useTranslations('publishingProjects')
  const router = useRouter()
  const mobile = useIsMobile()
  const { dialog, busy, closeDialog } = projects
  if (!dialog) return null

  if (dialog.kind === 'delete') {
    return (
      <ReferenceOverlay open alert busy={busy} mobile={mobile} onClose={closeDialog}>
        <div className={ui.dialogHead}>
          <DeleteIllustration alt={t('deleteIllustration')} />
          <OverlayTitle mobile={mobile}>{t('deleteTitle', { name: dialog.project.name })}</OverlayTitle>
          <OverlayDescription mobile={mobile}>{t('deleteDescription')}</OverlayDescription>
        </div>
        <OverlayActions
          cancel={t('cancel')}
          confirm={t('delete')}
          tone="danger"
          busy={busy}
          onCancel={closeDialog}
          onConfirm={() => void projects.remove(dialog.project)}
        />
      </ReferenceOverlay>
    )
  }

  if (dialog.kind === 'upgrade') {
    return (
      <ReferenceOverlay open described={false} mobile={mobile} onClose={closeDialog}>
        <div className={ui.dialogHead}>
          <OverlayTitle mobile={mobile}>
            {t(`upgrade.${dialog.reason}`, {
              count: projects.access?.projectLimit ?? 1,
              limit: projects.access?.freePosts?.limit ?? 3
            })}
          </OverlayTitle>
        </div>
        <OverlayActions
          cancel={t('cancel')}
          confirm={t('seePlans')}
          tone="primary"
          busy={false}
          onCancel={closeDialog}
          onConfirm={() => router.push('/dashboard/billing')}
        />
      </ReferenceOverlay>
    )
  }

  const renaming = dialog.kind === 'rename' ? dialog.project : null
  return (
    <ReferenceOverlay open described={false} busy={busy} mobile={mobile} onClose={closeDialog}>
      <div className={ui.dialogHead}>
        <OverlayTitle mobile={mobile}>{t(renaming ? 'renameTitle' : 'new')}</OverlayTitle>
      </div>
      <ProjectNameForm
        initialName={renaming?.name}
        autoFocus
        onSubmit={(name) => (renaming ? projects.rename(renaming, name) : projects.create(name))}
        actions={(valid) => (
          <OverlayActions
            cancel={t('cancel')}
            confirm={t(renaming ? 'save' : 'create')}
            tone="primary"
            submit
            busy={busy}
            disabled={!valid}
            onCancel={closeDialog}
          />
        )}
      />
    </ReferenceOverlay>
  )
}
