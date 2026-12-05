'use client'

import { Switch } from '@/components/ui/switch'
import styles from '../script-brief.module.css'

/** A label with its on/off switch at the end of the row. */
export function ShootSwitchRow({
  id,
  label,
  checked,
  onCheckedChange
}: {
  id: string
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <label htmlFor={id} className={styles.switchRow}>
      <span>{label}</span>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  )
}
