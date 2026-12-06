'use client'

import {
  type FilmingSetup,
  SCENE_ROLES,
  type SceneRole,
  resolveShot,
  spokenSeconds
} from '@/lib/filming-setup'
import type { ScriptScene } from '@/lib/scripts-workspace'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { ScriptDurationInput } from './script-duration-input'
import { ScriptShotPicker } from './script-shot-picker'
import type { CoachScene } from './shooting-coach'
import { cleanDialogue } from './shooting-coach-utils'
import shared from './scripts-workspace.module.css'
import styles from './script-document.module.css'

type EditableField = 'text_overlay' | 'music_mood' | 'transition'

const TEXT_FIELDS: { key: EditableField; label: string }[] = [
  { key: 'text_overlay', label: 'overlayLabel' },
  { key: 'music_mood', label: 'musicLabel' },
  { key: 'transition', label: 'transitionLabel' }
]

interface Props {
  scene: ScriptScene
  setup: FilmingSetup
  index: number
  count: number
  expanded: boolean
  onToggle: () => void
  onUpdate: (patch: Partial<CoachScene>) => void
  onMove: (direction: -1 | 1) => void
  onDelete: () => void
}

/** One scene: the selected scene shows its fields, others a one-line row. */
export function ScriptSceneEditor({
  scene,
  setup,
  index,
  count,
  expanded,
  onToggle,
  onUpdate,
  onMove,
  onDelete
}: Props) {
  const t = useTranslations('scriptGenerator')
  const id = useId()
  const title = t('sceneN', { n: index + 1 })
  const duration = t('workspace.secondsSpaced', { count: scene.duration_seconds })
  const preview =
    cleanDialogue(scene.dialogue) ||
    scene.visual_description ||
    title
  const speech = spokenSeconds(cleanDialogue(scene.dialogue))
  const speechTooLong = speech > scene.duration_seconds

  return (
    <section
      className={styles.scene}
      aria-label={title}
      data-expanded={expanded}
      data-script-scene={index + 1}
      data-scene-id={scene.editor_id}
    >
      {expanded ? (
        <div className={styles.sceneHeader}>
          <button
            type="button"
            className={styles.sceneToggle}
            aria-expanded="true"
            aria-controls={`${id}-fields`}
            onClick={onToggle}
          >
            <span className={styles.sceneNumber}>{index + 1}</span>
            <span className={styles.sceneHeading}>
              <span className={styles.sceneName}>{title} · </span>
              {duration}
            </span>
          </button>
          <button
            type="button"
            className={styles.sceneAction}
            aria-label={t('workspace.moveUp')}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ChevronUp aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.sceneAction}
            aria-label={t('workspace.moveDown')}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            <ChevronDown aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.sceneAction}
            aria-label={t('workspace.deleteScene')}
            onClick={onDelete}
          >
            <X aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={styles.sceneRow}
          aria-expanded="false"
          aria-controls={`${id}-fields`}
          onClick={onToggle}
        >
          <span className={styles.sceneNumber}>{index + 1}</span>
          <span className={styles.sceneLine}>
            <span className="sr-only">{title}: </span>
            {preview}
          </span>
          <span className={styles.sceneDuration}>{duration}</span>
          <ChevronDown className={styles.sceneChevron} aria-hidden="true" />
        </button>
      )}
      <div id={`${id}-fields`} className={styles.sceneFields} hidden={!expanded}>
        <div className={styles.tile} data-wide data-field="visual_description">
          <label htmlFor={`${id}-visual_description`}>{t('visualLabel')}</label>
          <textarea
            id={`${id}-visual_description`}
            className={styles.tileControl}
            value={scene.visual_description}
            rows={1}
            onChange={(event) => onUpdate({ visual_description: event.target.value })}
          />
        </div>
        <div className={styles.tile} data-wide data-field="shot">
          <label htmlFor={`${id}-shot`}>{t('filming.shotLabel')}</label>
          <ScriptShotPicker
            id={`${id}-shot`}
            value={resolveShot(scene)}
            setup={setup}
            onValueChange={(shot) =>
              // A movement was written for the previous framing.
              onUpdate({
                shot,
                camera_movement: t('filming.staticCamera'),
                camera_movement_type: 'static',
                camera_movement_direction: 'none'
              })
            }
          />
        </div>
        <div className={styles.tile} data-field="role">
          <label htmlFor={`${id}-role`}>{t('filming.roleLabel')}</label>
          <select
            id={`${id}-role`}
            className={`${shared.control} ${styles.tileControl}`}
            value={scene.role ?? ''}
            onChange={(event) => onUpdate({ role: event.target.value as SceneRole })}
          >
            {!scene.role && <option value="">—</option>}
            {SCENE_ROLES.map((role) => (
              <option key={role} value={role}>
                {t(`filming.role.${role}`)}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.tile} data-field="duration_seconds">
          <ScriptDurationInput
            id={`${id}-duration`}
            label={t('filming.sceneDurationLabel')}
            className={styles.tileControl}
            value={scene.duration_seconds}
            onValueChange={(duration_seconds) => onUpdate({ duration_seconds })}
          />
        </div>
        <div className={styles.tile} data-wide data-field="dialogue">
          <span className={styles.tileHeader}>
            <label htmlFor={`${id}-dialogue`}>{t('dialogueLabel')}</label>
            {speech > 0 && (
              <span
                id={`${id}-speech`}
                className={styles.speechTime}
                data-too-long={speechTooLong}
              >
                {t(speechTooLong ? 'filming.speechTooLong' : 'filming.speechTime', {
                  count: speech
                })}
              </span>
            )}
          </span>
          <textarea
            id={`${id}-dialogue`}
            className={styles.tileControl}
            aria-describedby={speech > 0 ? `${id}-speech` : undefined}
            value={scene.dialogue}
            rows={1}
            onChange={(event) => onUpdate({ dialogue: event.target.value })}
          />
        </div>
        {TEXT_FIELDS.map(({ key, label }) => (
          <div key={key} className={styles.tile} data-field={key}>
            <label htmlFor={`${id}-${key}`}>{t(label)}</label>
            <input
              id={`${id}-${key}`}
              className={styles.tileControl}
              value={scene[key]}
              onChange={(event) => onUpdate({ [key]: event.target.value })}
            />
          </div>
        ))}
      </div>
    </section>
  )
}
