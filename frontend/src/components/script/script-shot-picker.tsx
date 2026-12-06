'use client'

import { buildCameraVisualization } from '@/lib/camera-visualization'
import {
  type FilmingSetup,
  type ShotId,
  availableShots,
  placeCamera
} from '@/lib/filming-setup'
import { ChevronDown, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Popover } from 'radix-ui'
import { useMemo, useState } from 'react'
import { handleRadioKeys } from './script-radio-keys'
import { ScriptSheet } from './script-sheet'
import { scriptSurfaceClass, scriptSurfaceProps } from './script-theme'
import { StudioView } from './studio/studio-view'
import { useCompactLayout } from './use-compact-layout'
import { useFilmingLabels } from './use-filming-labels'
import shared from './scripts-workspace.module.css'
import editorStyles from './script-editor.module.css'
import styles from './script-shot-picker.module.css'

type ScriptShotPickerProps = {
  id: string
  value: ShotId
  setup: FilmingSetup
  onValueChange: (shot: ShotId) => void
}

/** Shows the scene's framing and lets the person pick another one by sight. */
export function ScriptShotPicker({ id, value, setup, onValueChange }: ScriptShotPickerProps) {
  const t = useTranslations('scriptGenerator')
  const labels = useFilmingLabels()
  const compact = useCompactLayout()
  const [open, setOpen] = useState(false)
  const title = t('filming.shotLabel')
  const trigger = (
    <button
      id={id}
      type="button"
      className={styles.trigger}
      aria-haspopup="dialog"
      data-shot={value}
      onClick={compact ? () => setOpen(true) : undefined}
    >
      <ShotThumbnail shot={value} setup={setup} className={styles.triggerThumbnail} />
      <span className={styles.triggerName}>{labels.shot(value)}</span>
      <ChevronDown aria-hidden="true" />
    </button>
  )
  const options = (
    <ShotOptions
      label={title}
      value={value}
      setup={setup}
      onValueChange={onValueChange}
      onDone={() => setOpen(false)}
    />
  )

  if (compact) {
    return (
      <>
        {trigger}
        <ScriptSheet open={open} onOpenChange={setOpen} title={title} className={styles.sheet}>
          {options}
        </ScriptSheet>
      </>
    )
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          collisionPadding={16}
          className={`${scriptSurfaceClass} ${editorStyles.versionsPanel} ${styles.panel}`}
          aria-label={title}
          {...scriptSurfaceProps}
        >
          <div className={editorStyles.versionsHeader}>
            <h2>{title}</h2>
            <Popover.Close
              className={`${shared.iconButton} ${editorStyles.closeButton}`}
              aria-label={t('workspace.close')}
            >
              <X aria-hidden="true" />
            </Popover.Close>
          </div>
          {options}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function ShotOptions({
  label,
  value,
  setup,
  onValueChange,
  onDone
}: Omit<ScriptShotPickerProps, 'id'> & { label: string; onDone: () => void }) {
  const labels = useFilmingLabels()
  const shots = availableShots(setup.device, value)

  return (
    <div role="radiogroup" aria-label={label} className={styles.options}>
      {shots.map((shot, index) => (
        <button
          key={shot}
          type="button"
          role="radio"
          aria-checked={shot === value}
          tabIndex={shot === value ? 0 : -1}
          className={styles.option}
          data-shot-option={shot}
          onClick={() => {
            onValueChange(shot)
            onDone()
          }}
          onKeyDown={(event) => {
            const next = handleRadioKeys(event, index, shots.length)
            if (next !== null) onValueChange(shots[next]!)
          }}
        >
          <ShotThumbnail shot={shot} setup={setup} className={styles.thumbnail} />
          <span>{labels.shot(shot)}</span>
        </button>
      ))}
    </div>
  )
}

/** What the chosen equipment records for a shot. */
function ShotThumbnail({
  shot,
  setup,
  className
}: {
  shot: ShotId
  setup: FilmingSetup
  className?: string
}) {
  const visualization = useMemo(
    () => buildCameraVisualization(placeCamera(shot, setup).scene),
    [shot, setup]
  )
  return (
    <span className={className} aria-hidden="true">
      <StudioView visualization={visualization} view="camera" />
    </span>
  )
}
