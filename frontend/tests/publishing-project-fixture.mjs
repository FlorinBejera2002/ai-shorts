/** The synthetic project that holds every connected account in the browser fixtures. */
export const projectId = '00000000-0000-4000-8000-0000000009a1'

/** The project part of the `/api/publishing` response, for a plan with three projects. */
export const projectAccess = {
  projects: [{ id: projectId, name: 'lordinspired', locked: false }],
  access: { projectLimit: 3, freePosts: null }
}
