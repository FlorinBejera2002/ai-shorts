import { storyRequest } from '@/components/story/api'
import { canEditStorySources, type StoryProject } from '@/components/story/types'
import { apiFetch, authClient } from '@/lib/auth'
import type { ScriptRecord } from '@/lib/scripts-workspace'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

async function loadScript(id: string, signal: AbortSignal): Promise<ScriptRecord | null> {
  const response = await apiFetch(`/api/scripts/items/${id}`, { signal })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Script request failed (${response.status})`)
  return (await response.json()).script
}

/** The project still collecting scenes of a script, otherwise its latest edit. */
async function loadProject(scriptId: string, signal: AbortSignal): Promise<StoryProject | null> {
  const { stories } = await storyRequest<{
    stories: Pick<StoryProject, 'id' | 'status' | 'current_version'>[]
  }>(`/api/stories?script_id=${scriptId}`, 'GET', undefined, signal)
  const project = stories.find(canEditStorySources) ?? stories[0]
  return project
    ? storyRequest<StoryProject>(`/api/stories/${project.id}`, 'GET', undefined, signal)
    : null
}

/** Loads the chosen scripts and the project each one is filmed into. */
export function useFilmingProjects(scriptIds: string[]) {
  const queryClient = useQueryClient()
  const userID = authClient.getSnapshot().user?.id ?? ''
  const scripts = useQueries({
    queries: scriptIds.map((id) => ({
      queryKey: ['filming-script', userID, id],
      queryFn: ({ signal }: { signal: AbortSignal }) => loadScript(id, signal)
    }))
  })
  const projects = useQueries({
    queries: scriptIds.map((id) => ({
      queryKey: ['filming-project', userID, id],
      queryFn: ({ signal }: { signal: AbortSignal }) => loadProject(id, signal)
    }))
  })

  /** Stores a project the server just returned, here and for Create clip. */
  const storeProject = useCallback(
    async (project?: StoryProject) => {
      if (!project?.script_id) return
      const queryKey = ['filming-project', userID, project.script_id]
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, project)
      queryClient.setQueryData(['story', userID, project.id], project)
      void queryClient.invalidateQueries({ queryKey: ['stories', userID] })
      // Two scenes registered together may answer out of order.
      void queryClient.invalidateQueries({ queryKey })
    },
    [queryClient, userID]
  )
  const queries = [...scripts, ...projects]

  return {
    scripts: scripts.flatMap(({ data }) => (data ? [data] : [])),
    projects: new Map(scriptIds.map((id, index) => [id, projects[index]?.data ?? null])),
    loading: queries.some((query) => query.isPending),
    failed: queries.some((query) => query.isError && query.data === undefined),
    reload: () => queries.forEach((query) => void (query.isError && query.refetch())),
    storeProject
  }
}
