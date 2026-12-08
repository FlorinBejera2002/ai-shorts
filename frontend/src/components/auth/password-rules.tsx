'use client'

import { Check } from 'lucide-react'
import type { PasswordCheck } from './password-policy'
import styles from './auth-canvas.module.css'

/**
 * Live password checklist; each rule fills its dot once it passes.
 * Link it to the password field with `aria-describedby={id}`; every rule also
 * states met/unmet in text, because the dot alone is invisible to screen readers.
 */
export function PasswordRules({
  id,
  checks,
  metLabel,
  unmetLabel
}: {
  id: string
  checks: PasswordCheck[]
  metLabel: string
  unmetLabel: string
}) {
  return (
    <ul id={id} className={styles.rules}>
      {checks.map((check) => (
        <li
          key={check.id}
          className={
            check.passed ? `${styles.rule} ${styles.rulePassed}` : styles.rule
          }
        >
          <span className={styles.ruleMark} aria-hidden="true">
            {check.passed && <Check width={9} height={9} strokeWidth={3} />}
          </span>
          {check.label}
          <span className="sr-only">
            {`: ${check.passed ? metLabel : unmetLabel}`}
          </span>
        </li>
      ))}
    </ul>
  )
}
