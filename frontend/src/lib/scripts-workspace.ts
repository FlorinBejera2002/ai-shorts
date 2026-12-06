import type { CoachScene } from '@/components/script/shooting-coach'
import type { FilmingSetup } from './filming-setup'
import type { Production } from './shoot'

export type ScriptScene = CoachScene & { editor_id?: string }

/**
 * Names a scene for good, also after it moves. Scripts saved without ids fall
 * back to the scene number they were written with, and keep it once edited.
 */
export function sceneKey(scene: ScriptScene) {
  return scene.editor_id ?? `scene-${scene.scene_number}`
}

export type GeneratedScript = {
  title: string
  hook: string
  scenes: ScriptScene[]
  call_to_action: string
  caption: string
  hashtags: string[]
  total_duration_seconds: number
  equipment_suggestions: string[]
  filming_tips: string[]
  /** Absent in scripts saved before equipment could be chosen. */
  setup?: FilmingSetup
  /** Locations, team and equipment. Absent in scripts saved before the brief had them. */
  production?: Production
}

export type ScriptRecord = {
  id: string
  title: string
  status: string
  topic: string
  platform: string
  language: string
  targetDurationSeconds: number
  tone: string
  style: string
  audience: string
  revision: number
  snapshot: GeneratedScript
  archived: boolean
  createdAt: string
  updatedAt: string
}

export type ScriptVersion = {
  id: string
  versionNumber: number
  changeType: string
  summary: string
  createdAt: string
}

export function emptyScript(title = 'Untitled script'): GeneratedScript {
  return {
    title,
    hook: '',
    scenes: [],
    call_to_action: '',
    caption: '',
    hashtags: [],
    total_duration_seconds: 30,
    equipment_suggestions: [],
    filming_tips: []
  }
}
