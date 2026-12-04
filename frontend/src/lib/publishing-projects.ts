import type { PublishingAccount, PublishingData } from './publishing'

/** A named group of connected accounts, one per network. */
export type PublishingProject = {
  id: string
  name: string
  /** True when the current plan includes fewer projects than the account has. */
  locked: boolean
}

export type PublishingAccess = {
  /** Null when the plan has no fixed number of projects. */
  projectLimit: number | null
  /** Null when posts are not counted. */
  freePosts: { used: number; limit: number } | null
}

/** Plan rules that only an upgrade can lift. */
export const UPGRADE_REASONS = ['project_limit', 'project_locked', 'free_posts_used'] as const
export type UpgradeReason = (typeof UPGRADE_REASONS)[number]

/** Codes of the project and plan errors the API returns and the interface translates. */
export const PROJECT_ERROR_CODES = [
  ...UPGRADE_REASONS,
  'mixed_projects',
  'project_not_found',
  'project_name_invalid',
  'project_name_taken',
  'account_in_other_project',
  'project_unavailable',
  'music_account_missing'
] as const
export type ProjectErrorCode = (typeof PROJECT_ERROR_CODES)[number]

export const PROJECT_NAME_LIMIT = 40

export function isProjectErrorCode(value: unknown): value is ProjectErrorCode {
  return PROJECT_ERROR_CODES.some((code) => code === value)
}

export function isUpgradeReason(value: unknown): value is UpgradeReason {
  return UPGRADE_REASONS.some((code) => code === value)
}

/** The project the user last chose, or the first one their plan can publish from. */
export function resolveProject(projects: PublishingProject[], selectedId: string | null): PublishingProject | null {
  return (
    projects.find((project) => project.id === selectedId) ??
    projects.find((project) => !project.locked) ??
    projects[0] ??
    null
  )
}

/** The same publishing data, limited to the accounts of one project. */
export function scopeToProject(data: PublishingData, projectId: string | null): PublishingData {
  return { ...data, accounts: data.accounts.filter((account) => account.projectId === projectId && projectId !== null) }
}

/** Connected accounts that no project uses, such as the other Pages of a Facebook login. */
export function accountsWithoutProject(data: PublishingData): PublishingAccount[] {
  return data.accounts.filter((account) => !account.projectId && account.status === 'connected')
}

/**
 * Posts belong to the project of their accounts. Drafts without accounts, and posts whose
 * accounts left every project, stay visible in each project.
 */
export function postsOfProject<Post extends { accountIds?: string[] }>(
  posts: Post[],
  accounts: PublishingAccount[],
  projectId: string | null
): Post[] {
  if (projectId === null) return posts
  const projectByAccount = new Map(accounts.map((account) => [account.id, account.projectId]))
  return posts.filter((post) => {
    const projects = (post.accountIds ?? []).map((id) => projectByAccount.get(id)).filter(Boolean)
    return projects.length === 0 || projects.includes(projectId)
  })
}

/** The project an existing post belongs to, through its accounts. */
export function projectOfPost(accounts: PublishingAccount[], accountIds: string[] = []): string | null {
  const selected = new Set(accountIds)
  return accounts.find((account) => account.projectId && selected.has(account.id))?.projectId ?? null
}

/** Why the plan stops a new post in this project, if it does. */
export function publishingBlock(project: PublishingProject | null, access: PublishingAccess | undefined): UpgradeReason | null {
  if (project?.locked) return 'project_locked'
  if (access?.freePosts && access.freePosts.used >= access.freePosts.limit) return 'free_posts_used'
  return null
}
