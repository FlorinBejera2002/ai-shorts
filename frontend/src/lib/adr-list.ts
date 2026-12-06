import type { AudioCapture } from './shoot'

/*
 * Lines recorded live in a noisy place are picked up again in the studio (ADR). Only
 * scenes that record speech live are listed: a voice-over, a music-only scene or a later
 * pickup has no live line to replace. The noise comes from the scene's audio plan, the
 * same value the coach sound band reads, so both views agree.
 */

export type AdrItem = {
  sceneKey: string
  /** The line to record again, trimmed. */
  line: string
}

export type AdrScene = {
  key: string
  dialogue: string
  capture: AudioCapture
  /** True when the scene is recorded in a noisy place (see isNoisyAudio). */
  noisy: boolean
}

const LIVE_SPEECH_CAPTURES: readonly AudioCapture[] = ['live_sync', 'live_backup']

function adrItemOf(scene: AdrScene): AdrItem | null {
  const line = scene.dialogue.trim()
  if (line === '' || !scene.noisy || !LIVE_SPEECH_CAPTURES.includes(scene.capture)) return null
  return { sceneKey: scene.key, line }
}

/** The lines to record again, in script order. */
export function adrItemsOf(scenes: AdrScene[]): AdrItem[] {
  return scenes.flatMap((scene) => {
    const item = adrItemOf(scene)
    return item ? [item] : []
  })
}
