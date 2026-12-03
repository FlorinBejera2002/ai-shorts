'use client'

import { ProjectDialogs } from '@/components/publishing/projects/project-dialogs'
import { ProjectSwitcher } from '@/components/publishing/projects/project-switcher'
import { useProjectConnections } from '@/components/publishing/projects/use-project-connections'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useApiResource } from '@/hooks/use-api-resource'
import { useRouter } from '@/i18n/navigation'
import type { PublishingData } from '@/lib/publishing'
import { projectOfPost } from '@/lib/publishing-projects'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { CalendarConnections } from './calendar-connections'
import type { CalendarResponse } from './calendar-request'
import { addLocalDays, normalizeScheduledPost, safeTimeZone, startOfLocalDay } from './calendar-utils'
import { ConnectionSuccessOverlay } from './connection-success-overlay'
import composerStyles from './post-composer.module.css'
import { PostDialog } from './post-dialog'
import { PostEditorPlaceholder } from './post-editor-placeholder'
import theme from './publishing-theme.module.css'
import { usePostMutations } from './use-post-mutations'

type CalendarPost = CalendarResponse['posts'][number]

/** The day from the address, such as 2026-12-24, when it is a real date. */
function parseRequestedDate(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Loads the post and the publishing accounts, then opens the form. */
export function PostEditorPage({ postId }: { postId?: string }) {
  const router = useRouter()
  const search = useSearchParams()
  const [today] = useState(() => startOfLocalDay(new Date()))
  const requestedDate = search.get('date')
  const selectedDate = parseRequestedDate(requestedDate) ?? today
  const params = new URLSearchParams({
    start: selectedDate.toISOString(),
    end: addLocalDays(selectedDate, 1).toISOString()
  })
  const calendar = useApiResource<CalendarResponse>(`/api/calendar?${params}`)
  const publishing = useApiResource<PublishingData>('/api/publishing')
  const post = calendar.data?.posts.find((item) => item.id === postId)
  const error = calendar.error ?? publishing.error
  const close = () => router.push('/dashboard/publish')
  const reload = () => {
    calendar.reload()
    publishing.reload()
  }
  const placeholder = { editing: Boolean(postId), onRetry: error ? reload : undefined, onClose: close }

  if (!calendar.data || !publishing.data)
    return <PostEditorPlaceholder {...placeholder} problem={error ? 'errors.load' : null} />
  if (postId && !post) return <PostEditorPlaceholder {...placeholder} problem="errors.notFound" />
  if (post?.status === 'published' || post?.status === 'publishing')
    return <PostEditorPlaceholder {...placeholder} problem="toasts.locked" />

  return (
    <PostEditor
      key={`${postId ?? 'new'}-${requestedDate ?? ''}-${search.get('clip') ?? ''}`}
      post={post}
      selectedDate={selectedDate}
      clips={calendar.data.clips}
      data={publishing.data}
      error={publishing.error}
      onReload={publishing.reload}
      onClose={close}
    />
  )
}

/** The post form with the project it publishes from. */
function PostEditor({
  post,
  selectedDate,
  clips,
  data,
  error,
  onReload,
  onClose
}: {
  post?: CalendarPost
  selectedDate: Date
  clips: CalendarResponse['clips']
  data: PublishingData
  error: string | null
  onReload: () => void
  onClose: () => void
}) {
  const t = useTranslations('contentCalendar')
  const search = useSearchParams()
  const [connectionsOpen, setConnectionsOpen] = useState(false)
  const [chosenProject, setChosenProject] = useState<string | null>(null)
  // An existing post opens in the project its accounts belong to.
  const { projects, accounts, connectAccount, busyProvider, connectedProvider, finishConfirmation } =
    useProjectConnections(data, onReload, chosenProject ?? projectOfPost(data.accounts, post?.accountIds))
  const { project, scoped } = projects
  const { save, deletePost } = usePostMutations(post?.id, onReload)

  function chooseProject(id: string) {
    setChosenProject(id)
    projects.select(id)
  }

  return (
    <>
      <PostDialog
        presentation="page"
        mode={post ? 'edit' : 'create'}
        selectedDate={selectedDate}
        initialTime={search.get('time') ?? undefined}
        initialClipId={search.get('clip') ?? undefined}
        initialStatus={search.get('mode') === 'publish' ? 'publish' : undefined}
        onConnectRequest={() => (project ? setConnectionsOpen(true) : projects.openCreate())}
        projectId={project?.id}
        projectControl={
          projects.projects.length > 1 && (
            <ProjectSwitcher projects={projects} accounts={data.accounts} manage={false} onSelect={chooseProject} />
          )
        }
        post={post && normalizeScheduledPost(post)}
        clips={clips}
        youtubeAuditApproved={data.providers.some((provider) => provider.id === 'youtube' && provider.youtubeAuditApproved)}
        publishingClips={data.clips}
        publishingAccounts={accounts}
        platformConnectionsLoaded
        timeZone={safeTimeZone()}
        onSave={save}
        onDelete={post && deletePost}
        onClose={onClose}
      />
      <Dialog open={connectionsOpen} onOpenChange={setConnectionsOpen}>
        <DialogContent
          className={`${theme.surface} ${composerStyles.connectionsDialog}`}
          overlayClassName={theme.overlay}
          data-publish-surface=""
          aria-describedby={undefined}
        >
          <DialogTitle>{t('connections.title')}</DialogTitle>
          <CalendarConnections
            data={scoped}
            error={error}
            onReload={onReload}
            onConnect={connectAccount}
            busyProvider={busyProvider}
          />
          <Button type="button" variant="outline" onClick={() => setConnectionsOpen(false)}>
            {t('actions.done')}
          </Button>
        </DialogContent>
      </Dialog>
      <ProjectDialogs projects={projects} />
      {connectedProvider && <ConnectionSuccessOverlay provider={connectedProvider} onComplete={finishConfirmation} />}
    </>
  )
}
