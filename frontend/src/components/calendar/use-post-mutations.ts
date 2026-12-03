import { useToast } from '@/components/ui/toast'
import type { ContentPlatform } from '@/lib/content-calendar'
import { type QueryFilters, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { type CalendarResponse, type PostResponse, requestJson } from './calendar-request'
import type { PostFormPayload } from './calendar-utils'

const calendarQueries: QueryFilters = {
  queryKey: ['api-resource'],
  predicate: (query) => typeof query.queryKey[1] === 'string' && query.queryKey[1].startsWith('/api/calendar?')
}

/** Saves or deletes the post of the editor page; without an id, saving creates a post. */
export function usePostMutations(postId: string | undefined, onSaved: () => void) {
  const t = useTranslations('contentCalendar')
  const toast = useToast()
  const queryClient = useQueryClient()

  async function save(payload: PostFormPayload) {
    const { post } = await requestJson<PostResponse>(postId ? `/api/calendar/${postId}` : '/api/calendar', {
      method: postId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    // Reopening initializes the form from cache before a background fetch finishes.
    await queryClient.cancelQueries(calendarQueries)
    queryClient.setQueriesData<CalendarResponse>(
      calendarQueries,
      (cached) => cached && { ...cached, posts: cached.posts.map((item) => (item.id === post.id ? post : item)) }
    )
    void queryClient.invalidateQueries(calendarQueries)
    onSaved()
    const publishing = payload.status === 'publish' || post.status === 'publishing'
    toast.add('success', t(publishing ? 'toasts.publishing' : postId ? 'toasts.updated' : 'toasts.created'))
  }

  async function deletePost(platforms: ContentPlatform[]) {
    if (!postId) return
    await requestJson<{ deleted: boolean; deletedPlatforms: string[] }>(`/api/calendar/${postId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platforms })
    })
    toast.add('success', t('toasts.deleted'))
  }

  return { save, deletePost }
}
