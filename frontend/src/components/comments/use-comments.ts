import { requestJson } from '@/components/calendar/calendar-request'
import { apiResourceQuery } from '@/hooks/use-api-resource'
import { type CommentList, type PostComment, changeComment } from '@/lib/post-comments'
import { useQuery, useQueryClient } from '@tanstack/react-query'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

/**
 * Comments of a project, or of one post. Actions update the list only after the
 * network confirmed them, and throw otherwise.
 */
export function useComments(projectId: string | null, postId: string | null) {
  const queryClient = useQueryClient()
  const params = new URLSearchParams(postId ? { postId } : { projectId: projectId ?? '' })
  const options = apiResourceQuery<CommentList>(`/api/publishing/comments?${params}`)
  const query = useQuery({ ...options, enabled: Boolean(postId || projectId), refetchOnWindowFocus: true })

  function update(accountId: string, id: string, change: (comment: PostComment) => PostComment | null) {
    queryClient.setQueryData<CommentList>(options.queryKey, (list) => list && changeComment(list, accountId, id, change))
  }
  const endpoint = (accountId: string, id: string) => `/api/publishing/accounts/${accountId}/comments/${encodeURIComponent(id)}`

  return {
    list: query.data ?? null,
    failed: query.isError,
    refreshing: query.isFetching,
    reload: () => void query.refetch(),
    async reply(accountId: string, comment: PostComment, message: string) {
      const reply = await requestJson<PostComment>(`${endpoint(accountId, comment.id)}/replies`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ message })
      })
      update(accountId, comment.id, (current) => ({ ...current, replies: [...(current.replies ?? []), reply] }))
    },
    async setHidden(accountId: string, comment: PostComment, hidden: boolean) {
      await requestJson(endpoint(accountId, comment.id), { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify({ hidden }) })
      update(accountId, comment.id, (current) => ({ ...current, hidden }))
    },
    async remove(accountId: string, comment: PostComment) {
      await requestJson(endpoint(accountId, comment.id), { method: 'DELETE' })
      update(accountId, comment.id, () => null)
    }
  }
}

export type CommentsController = ReturnType<typeof useComments>
