'use client'

import { useToast } from '@/components/ui/toast'
import type { PublishingAccount, PublishingData } from '@/lib/publishing'
import {
  type PublishingProject,
  type UpgradeReason,
  accountsWithoutProject,
  publishingBlock,
  resolveProject,
  scopeToProject
} from '@/lib/publishing-projects'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { ProjectRequestError, assignAccountToProject, createProject, deleteProject, renameProject } from './project-request'
import { useSelectedProject } from './selected-project'

export type ProjectDialog =
  | { kind: 'create' }
  | { kind: 'rename' | 'delete'; project: PublishingProject }
  | { kind: 'upgrade'; reason: UpgradeReason }

const NO_PROJECTS: PublishingProject[] = []

/** The chosen project, its accounts, and the actions that manage projects. */
export function usePublishingProjects(data: PublishingData | null, reload: () => void, preferredId?: string | null) {
  const t = useTranslations('publishingProjects')
  const addToast = useToast((state) => state.add)
  const selected = useSelectedProject()
  const [dialog, setDialog] = useState<ProjectDialog | null>(null)
  const [busy, setBusy] = useState(false)
  const projects = data?.projects ?? NO_PROJECTS
  const access = data?.access
  const project = resolveProject(projects, preferredId ?? selected.id)
  const projectId = project?.id ?? null
  const scoped = useMemo(() => (data ? scopeToProject(data, projectId) : null), [data, projectId])
  const spareAccounts = useMemo(() => (data ? accountsWithoutProject(data) : []), [data])

  /** Runs one change at a time; returns the translated error, or null when it succeeded. */
  async function run(action: () => Promise<unknown>): Promise<string | null> {
    if (busy) return null
    setBusy(true)
    try {
      await action()
      setDialog(null)
      reload()
      return null
    } catch (error) {
      const code = error instanceof ProjectRequestError ? error.code : null
      return t(`errors.${code ?? 'failed'}`)
    } finally {
      setBusy(false)
    }
  }

  function openCreate() {
    const limit = access?.projectLimit ?? null
    const full = limit !== null && projects.length >= limit
    setDialog(full ? { kind: 'upgrade', reason: 'project_limit' } : { kind: 'create' })
  }

  async function reportFailure(result: Promise<string | null>) {
    const message = await result
    if (message) addToast('error', message)
  }

  return {
    projects,
    access,
    project,
    scoped,
    spareAccounts,
    dialog,
    busy,
    block: publishingBlock(project, access),
    select: selected.select,
    openCreate,
    openRename: (target: PublishingProject) => setDialog({ kind: 'rename', project: target }),
    openDelete: (target: PublishingProject) => setDialog({ kind: 'delete', project: target }),
    openUpgrade: (reason: UpgradeReason) => setDialog({ kind: 'upgrade', reason }),
    closeDialog: () => {
      if (!busy) setDialog(null)
    },
    create: (name: string) => run(async () => selected.select((await createProject(name)).id)),
    rename: (target: PublishingProject, name: string) => run(() => renameProject(target.id, name)),
    remove: (target: PublishingProject) => reportFailure(run(() => deleteProject(target.id))),
    assignAccount: (account: PublishingAccount) =>
      project ? reportFailure(run(() => assignAccountToProject(project.id, account.id))) : Promise.resolve()
  }
}

export type PublishingProjectsController = ReturnType<typeof usePublishingProjects>
