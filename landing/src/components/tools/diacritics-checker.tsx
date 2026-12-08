'use client'

import { useId, useMemo, useState } from 'react'
import type { DiacriticsToolUi } from '@/content/tools/romanian-diacritics'
import { fixRomanianDiacritics } from '@/lib/diacritics'
import styles from './tools.module.css'

export function DiacriticsChecker({ ui }: { ui: DiacriticsToolUi }) {
  const id = useId()
  const [input, setInput] = useState('')
  const [copied, setCopied] = useState(false)
  const result = useMemo(() => fixRomanianDiacritics(input), [input])
  const hasText = input.trim().length > 0

  function update(value: string) {
    setInput(value)
    setCopied(false)
  }

  async function copy() {
    if (!hasText) return
    try {
      await navigator.clipboard.writeText(result.text)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const summary = !hasText
    ? ui.empty
    : result.total === 0
      ? ui.noFixes
      : ui.fixesTotal.replace('{count}', String(result.total))

  return (
    <div className={`card ${styles.checker}`}>
      <div className={styles.fields}>
        <div className={styles.field}>
          <label htmlFor={`${id}-input`} className={styles.label}>
            {ui.inputLabel}
          </label>
          <textarea
            id={`${id}-input`}
            className={styles.textarea}
            rows={8}
            value={input}
            spellCheck={false}
            lang="ro"
            onChange={(event) => update(event.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`${id}-output`} className={styles.label}>
            {ui.outputLabel}
          </label>
          <textarea id={`${id}-output`} className={styles.textarea} rows={8} value={result.text} readOnly lang="ro" />
        </div>
      </div>

      <div className={styles.actions}>
        <button type="button" className="btn btn-primary" aria-disabled={!hasText} onClick={copy}>
          {ui.copy}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => update(ui.exampleText)}>
          {ui.example}
        </button>
        <button type="button" className="btn btn-secondary" aria-disabled={!hasText} onClick={() => hasText && update('')}>
          {ui.clear}
        </button>
      </div>

      <div role="status" className={styles.status}>
        <p className={styles.summary}>{summary}</p>
        {result.fixes.length > 0 ? (
          <ul className={styles.fixes}>
            {result.fixes.map((fix) => (
              <li key={fix.from}>
                <span lang="ro">
                  {fix.from} → {fix.to}
                </span>{' '}
                <span className="muted">
                  × {fix.count}, {ui.kinds[fix.kind]}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {result.noDiacritics ? <p className={styles.warning}>{ui.noDiacritics}</p> : null}
        {copied ? <p className={styles.summary}>{ui.copied}</p> : null}
      </div>

      <p className={`muted ${styles.privacy}`}>{ui.privacy}</p>
    </div>
  )
}
