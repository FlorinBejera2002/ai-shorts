'use client'

import { apiFetch } from '@/lib/auth'
import type { ScheduledPostRecord } from '@/lib/content-calendar'
import { useEffect, useRef, useState } from 'react'

export type StoryShareState = 'idle' | 'loading' | 'ready' | 'error'

/** Instagram appears in the share menu of phones; computers have no app that accepts a story. */
function canShareFiles() {
  if (!window.matchMedia('(pointer: coarse)').matches || !navigator.canShare) return false
  return navigator.canShare({ files: [new File([''], 'story.jpg', { type: 'image/jpeg' })] })
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/quicktime': 'mov'
}

async function loadStoryFile(post: ScheduledPostRecord, signal: AbortSignal) {
  const query = new URLSearchParams(post.clip
    ? { clip: post.clip.id }
    : { reference: post.media[0]?.reference ?? '' })
  const response = await apiFetch(`/api/publishing/media/story?${query}`, { signal })
  if (!response.ok) throw new Error('Story media request failed')
  const { url } = await response.json() as { url: string }
  const download = await fetch(url, { signal, cache: 'no-store' })
  if (!download.ok) throw new Error('Story media download failed')
  const blob = await download.blob()
  return new File([blob], `story.${EXTENSIONS[blob.type] ?? 'mp4'}`, { type: blob.type })
}

/**
 * Hands the story file to the phone's share menu. Browsers allow sharing only
 * right after a tap, so a slow download finishes as `ready` and waits for another tap.
 */
export function useStoryShare(post: ScheduledPostRecord) {
  const [supported] = useState(canShareFiles)
  const [state, setState] = useState<StoryShareState>('idle')
  const file = useRef<File | null>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])

  async function openShareMenu(prepared: File) {
    try {
      await navigator.share({ files: [prepared] })
      setState('ready')
    } catch (error) {
      const name = error instanceof DOMException ? error.name : ''
      // AbortError: the person closed the menu. NotAllowedError: the tap expired while downloading.
      setState(name === 'AbortError' || name === 'NotAllowedError' ? 'ready' : 'error')
    }
  }

  async function share() {
    if (file.current) return openShareMenu(file.current)
    const request = new AbortController()
    controller.current = request
    setState('loading')
    try {
      file.current = await loadStoryFile(post, request.signal)
    } catch {
      if (!request.signal.aborted) setState('error')
      return
    }
    if (!request.signal.aborted) await openShareMenu(file.current)
  }

  return { supported, state, share }
}
