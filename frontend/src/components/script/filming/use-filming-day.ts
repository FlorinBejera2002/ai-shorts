import { storyRequest } from '@/components/story/api'
import { withAvailableCleanup } from '@/components/story/story-audio-cleanup'
import { storyProblem } from '@/components/story/story-error'
import { validateStoryFiles } from '@/components/story/story-file-validation'
import {
  canEditStorySources,
  defaultLimits,
  defaultOptions,
  type StoryAsset,
  type StoryProject
} from '@/components/story/types'
import { useStoryLanguage } from '@/components/story/use-story-language'
import { type PendingUpload, useStoryUploads } from '@/components/story/use-story-uploads'
import { useAudioCleanupAvailability } from '@/hooks/use-audio-cleanup-availability'
import {
  type FilmingTake,
  filmingEditSettings,
  filmingPositions,
  filmingTakes,
  lensOf,
  shootDateOf
} from '@/lib/filming-day'
import { filmingDaylight } from '@/lib/filming-schedule'
import { missingReleases } from '@/lib/release-tracker'
import type { ScriptRecord } from '@/lib/scripts-workspace'
import { takeMetadataOf } from '@/lib/take-metadata'
import { toast } from '@/lib/toast'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import {
  adrItemsOfTakes,
  buildFilmingSchedule,
  dayOfTake,
  planLocationNamesOf,
  releaseStateOf
} from './filming-plan'
import { useFilmingPlanState } from './use-filming-plan-state'
import { useFilmingProjects } from './use-filming-projects'

export type TakeState = {
  status: 'empty' | 'preparing' | 'uploading' | 'checking' | 'failed' | 'done'
  percent: number
  error?: string
  videoUrl?: string
  /** The file uploaded in this session, measured by the take checks. */
  file?: File
}

const UPLOAD_STATUS = {
  queued: 'uploading',
  uploading: 'uploading',
  validating: 'checking',
  failed: 'failed',
  complete: 'done'
} as const satisfies Record<PendingUpload['status'], TakeState['status']>

/** Everything a filming day knows and does: scenes, their videos and the hand-off to editing. */
export function useFilmingDay(scriptIds: string[]) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const text = useStoryLanguage()
  const cleanup = useAudioCleanupAvailability()
  const { scripts, projects, loading, failed, reload, storeProject } = useFilmingProjects(scriptIds)
  const uploads = useStoryUploads('', storeProject)
  const [preparing, setPreparing] = useState<ReadonlySet<string>>(new Set())
  const [restarted, setRestarted] = useState<ReadonlySet<string>>(new Set())
  const creating = useRef(new Map<string, Promise<StoryProject>>())

  /** The project that can still take scenes. */
  function openProject(scriptId: string) {
    const project = projects.get(scriptId)
    return project && canEditStorySources(project) ? project : null
  }
  /** An edit already started from this script, unless the person films it again. */
  function editedProject(scriptId: string) {
    const project = projects.get(scriptId)
    return project && !canEditStorySources(project) && !restarted.has(scriptId) ? project : null
  }

  const scriptsToFilm = scripts.filter((script) => !editedProject(script.id))
  const shootDate = shootDateOf(scriptsToFilm)
  const daylight = filmingDaylight(shootDate)
  const positions = filmingPositions(scriptsToFilm, daylight)
  const takes = positions.flatMap((position) => position.takes)
  const planState = useFilmingPlanState(scripts)
  const { plan } = planState
  const releases = releaseStateOf(takes, scriptsToFilm, plan.signed)
  const schedule = buildFilmingSchedule({ takes, shoot: shootDate, days: plan.days, releases })
  const adrItems = adrItemsOfTakes(takes)
  const ticked: ReadonlySet<string> = new Set(plan.ticks)

  function assetOf(take: FilmingTake): StoryAsset | undefined {
    return openProject(take.scriptId)?.assets.find((asset) => asset.scene_id === take.sceneId)
  }
  function uploadsOf(take: FilmingTake) {
    const project = openProject(take.scriptId)
    return uploads.items.filter(
      (item) => item.projectId === project?.id && item.sceneId === take.sceneId
    )
  }

  function takeState(take: FilmingTake): TakeState {
    if (preparing.has(take.key)) return { status: 'preparing', percent: 0 }
    const latest = uploadsOf(take).at(-1)
    const upload = uploadsOf(take).findLast((item) => item.status !== 'complete')
    if (upload) {
      return {
        status: UPLOAD_STATUS[upload.status],
        percent: Math.floor((upload.bytes / upload.file.size) * 100),
        error: upload.error && problem(upload.error),
        videoUrl: upload.preview,
        file: upload.file
      }
    }
    const asset = assetOf(take)
    return asset
      ? { status: 'done', percent: 100, videoUrl: asset.proxy_url ?? asset.source_url, file: latest?.file }
      : { status: 'empty', percent: 0 }
  }

  function problem(message: string) {
    return /already used in the project/i.test(message) ? t('alreadyUsed') : storyProblem(message, text)
  }

  function createProject(script: ScriptRecord) {
    const pending = creating.current.get(script.id)
    if (pending) return pending
    const request = storyRequest<StoryProject>('/api/stories', 'POST', {
      id: crypto.randomUUID(),
      script_id: script.id,
      options: {
        ...withAvailableCleanup(defaultOptions, cleanup.available),
        ...filmingEditSettings(script)
      }
    })
      .then(async (project) => {
        await storeProject(project)
        return project
      })
      .finally(() => creating.current.delete(script.id))
    creating.current.set(script.id, request)
    return request
  }

  function markPreparing(key: string, active: boolean) {
    setPreparing((current) => {
      const next = new Set(current)
      if (active) next.add(key)
      else next.delete(key)
      return next
    })
  }

  /** Uploads the video of one scene; a newer video replaces the earlier one. */
  async function addVideo(take: FilmingTake, file: File) {
    const script = scripts.find((item) => item.id === take.scriptId)
    if (!script) return
    const invalid = validateStoryFiles([file], [], [], defaultLimits)
    if (invalid) {
      toast.error(problem(invalid))
      return
    }
    markPreparing(take.key, true)
    try {
      const project = openProject(script.id) ?? (await createProject(script))
      uploadsOf(take).forEach((item) => uploads.forget(item.id))
      uploads.enqueue([
        {
          projectId: project.id,
          file,
          order: take.order,
          sceneId: take.sceneId,
          take: takeMetadataOf(take, lensOf(take))
        }
      ])
    } catch (cause) {
      // A video filmed from here exists nowhere else, so the retry keeps the file.
      toast.error(problem(cause instanceof Error ? cause.message : ''), {
        action: { label: t('retry'), onClick: () => void addVideo(take, file) }
      })
    } finally {
      markPreparing(take.key, false)
    }
  }

  function retryUpload(take: FilmingTake) {
    uploadsOf(take).forEach((item) => uploads.retry(item.id))
  }

  /** Puts the scenes in script order and returns the project to edit. */
  async function prepareEdit(script: ScriptRecord) {
    const project = openProject(script.id)
    if (!project) return null
    const order = new Map(filmingTakes(script).map((take) => [take.sceneId, take.order]))
    const assets = project.assets.map((asset) => {
      const position = asset.scene_id ? order.get(asset.scene_id) : asset.order
      return {
        id: asset.id,
        role: asset.role,
        // The scene may have been deleted from the script after it was filmed.
        include: position === undefined ? 'excluded' : asset.include,
        order: position ?? order.size
      }
    })
    const changed = project.assets.some(
      (asset, index) =>
        asset.order !== assets[index]?.order || asset.include !== assets[index]?.include
    )
    if (changed) {
      await storeProject(
        await storyRequest<StoryProject>(`/api/stories/${project.id}`, 'PATCH', { assets })
      )
    }
    return project.id
  }

  return {
    scripts,
    daylight,
    positions,
    takes,
    loading,
    failed,
    reload,
    busy: uploads.busy || preparing.size > 0,
    /** Leaving the page would lose these videos. */
    unsaved: uploads.items.some((item) => item.status !== 'complete') || preparing.size > 0,
    takeState,
    addVideo,
    retryUpload,
    editedProject,
    prepareEdit,
    filmAgain: (scriptId: string) => setRestarted((current) => new Set(current).add(scriptId)),
    schedule,
    dayOf: (take: FilmingTake) => dayOfTake(plan.days, take),
    moveTake: (take: FilmingTake, targetDay: number) => planState.moveScene(take.key, targetDay),
    locationNames: planLocationNamesOf(takes),
    adrItems,
    releases,
    missingReleases: missingReleases(releases),
    toggleRelease: planState.toggleSigned,
    finished: plan.finished,
    setFinished: planState.setFinished,
    ticked,
    toggleTick: planState.toggleTick
  }
}

export type FilmingDay = ReturnType<typeof useFilmingDay>
