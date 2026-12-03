import { useSocialConnection } from '@/hooks/use-social-connection'
import { type PublishingData, type PublishingProvider, isPublishingAccountUsable } from '@/lib/publishing'
import { useMemo } from 'react'
import { usePublishingProjects } from './use-publishing-projects'

/** The current project, the accounts it can publish with, and the action that connects another one. */
export function useProjectConnections(data: PublishingData | null, reload: () => void, preferredId?: string | null) {
  const projects = usePublishingProjects(data, reload, preferredId)
  const { project, scoped, openUpgrade } = projects
  const { connect, ...connection } = useSocialConnection(reload, project?.id ?? null)

  const accounts = useMemo(() => {
    const supported = new Set(
      scoped?.providers.filter((provider) => provider.supportsPublishing).map((provider) => provider.id)
    )
    return (scoped?.accounts ?? []).filter(
      (account) => isPublishingAccountUsable(account) && supported.has(account.provider)
    )
  }, [scoped])

  /** A project beyond the plan cannot connect accounts until the plan includes it. */
  async function connectAccount(provider: PublishingProvider, consent?: boolean) {
    if (project?.locked) openUpgrade('project_locked')
    else await connect(provider, consent)
  }

  return { ...connection, projects, accounts, connectAccount }
}
