/** Fixes for Romanian text: cedilla ş/ţ, tilde ã, and UTF-8 read as Windows-1252. */

export type DiacriticFixKind = 'encoding' | 'cedilla' | 'tilde'

type Rule = { kind: DiacriticFixKind; from: string; to: string }

// Order matters: broken encodings contain Ã, which the tilde rule would otherwise catch.
const RULES: Rule[] = [
  { kind: 'encoding', from: 'È™', to: 'ș' },
  { kind: 'encoding', from: 'È˜', to: 'Ș' },
  { kind: 'encoding', from: 'È›', to: 'ț' },
  { kind: 'encoding', from: 'Èš', to: 'Ț' },
  { kind: 'encoding', from: 'Äƒ', to: 'ă' },
  { kind: 'encoding', from: 'Ä‚', to: 'Ă' },
  { kind: 'encoding', from: 'Ã¢', to: 'â' },
  { kind: 'encoding', from: 'Ã‚', to: 'Â' },
  { kind: 'encoding', from: 'Ã®', to: 'î' },
  { kind: 'encoding', from: 'ÃŽ', to: 'Î' },
  { kind: 'cedilla', from: 'ş', to: 'ș' },
  { kind: 'cedilla', from: 'Ş', to: 'Ș' },
  { kind: 'cedilla', from: 'ţ', to: 'ț' },
  { kind: 'cedilla', from: 'Ţ', to: 'Ț' },
  { kind: 'tilde', from: 'ã', to: 'ă' },
  { kind: 'tilde', from: 'Ã', to: 'Ă' }
]

export type DiacriticFix = { kind: DiacriticFixKind; from: string; to: string; count: number }

export type DiacriticResult = {
  text: string
  fixes: DiacriticFix[]
  total: number
  /** Long text with none of ă, â, î, ș, ț: probably typed without diacritics. */
  noDiacritics: boolean
}

const ROMANIAN_LETTERS = /[ăâîșțĂÂÎȘȚ]/
const LONG_TEXT = 60

export function fixRomanianDiacritics(input: string): DiacriticResult {
  // NFC joins letters typed as s + combining comma or cedilla into one character.
  let text = input.normalize('NFC')
  const fixes: DiacriticFix[] = []
  for (const rule of RULES) {
    const count = text.split(rule.from).length - 1
    if (count === 0) continue
    text = text.split(rule.from).join(rule.to)
    fixes.push({ ...rule, count })
  }
  const total = fixes.reduce((sum, fix) => sum + fix.count, 0)
  const letters = text.replace(/[^\p{L}]/gu, '').length
  return { text, fixes, total, noDiacritics: letters >= LONG_TEXT && !ROMANIAN_LETTERS.test(text) }
}
