import { apiFetch } from '@/lib/auth'
import { type ProjectErrorCode, type PublishingProject, isProjectErrorCode } from '@/lib/publishing-projects'

export class ProjectRequestError extends Error {
  constructor(readonly code: ProjectErrorCode | null) {
    super(code ?? 'Project request failed')
    this.name = 'ProjectRequestError'
  }
}

async function request(path: string, method: string, body?: { name: string }): Promise<unknown> {
  const response = await apiFetch(`/api/publishing/projects${path}`, {
    method,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
  })
  const result: unknown = await response.json().catch(() => null)
  if (response.ok) return result
  const code = result && typeof result === 'object' && 'code' in result ? result.code : null
  throw new ProjectRequestError(isProjectErrorCode(code) ? code : null)
}

export async function createProject(name: string): Promise<PublishingProject> {
  const { project } = (await request('', 'POST', { name })) as { project: PublishingProject }
  return project
}

export const renameProject = (id: string, name: string) => request(`/${encodeURIComponent(id)}`, 'PATCH', { name })

export const deleteProject = (id: string) => request(`/${encodeURIComponent(id)}`, 'DELETE')

/** Makes an already connected account the one this project uses on its network. */
export const assignAccountToProject = (projectId: string, accountId: string) =>
  request(`/${encodeURIComponent(projectId)}/accounts/${encodeURIComponent(accountId)}`, 'PUT')
