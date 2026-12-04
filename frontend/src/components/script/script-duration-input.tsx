'use client'

import { useState } from 'react'

const MAX_SCENE_SECONDS = 180

/** Whole seconds; the field may be empty while typing but never saves empty. */
export function ScriptDurationInput({
  id,
  label,
  className,
  value,
  onValueChange
}: {
  id: string
  label: string
  className?: string
  value: number
  onValueChange: (seconds: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_SCENE_SECONDS}
        step={1}
        className={className}
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value)
          const seconds = event.target.valueAsNumber
          if (Number.isInteger(seconds) && seconds >= 1 && seconds <= MAX_SCENE_SECONDS) {
            onValueChange(seconds)
          }
        }}
        onBlur={() => setDraft(null)}
      />
    </>
  )
}
