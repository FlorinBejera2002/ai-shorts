import type { CostCall } from './types'

export const providerLabels = { openrouter: 'OpenRouter', gemini: 'Gemini' }

const usd = new Intl.NumberFormat('ro-RO', {
  style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: 2, maximumFractionDigits: 6
})

export function costAmount(value: number | null) {
  if (value === null) return '—'
  if (value > 0 && value < 0.000001) return '< 0,000001 $'
  if (value < 0 && value > -0.000001) return '> −0,000001 $'
  return usd.format(value)
}

export const utcDateTime = new Intl.DateTimeFormat('ro-RO', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC'
})

export const taskLabels: Record<string, string> = {
  highlights: 'Selecția momentelor',
  transcription: 'Transcriere clipuri',
  story_transcription: 'Transcriere montaj',
  source_analysis: 'Analiza surselor',
  music_analysis: 'Analiza muzicii',
  speech_review: 'Verificarea vorbirii',
  story_planning: 'Planificarea montajului',
  story_directing: 'Montaj video',
  story_review: 'Verificarea planului',
  transitions: 'Tranziții',
  video_review: 'Verificare video',
  scripts: 'Scenarii',
  assistant: 'Asistent',
  workspace_agent: 'Ana și Radu',
  studio_editing: 'Editare în Studio'
}

export function callStatus(call: CostCall) {
  if (!call.finishedAt) return 'În așteptare'
  if (call.httpStatus === null) return 'Fără răspuns'
  return call.httpStatus < 300 ? 'Răspuns primit' : `HTTP ${call.httpStatus}`
}

export const costSourceLabels = {
  reported: 'Raportat de furnizor', estimated: 'Estimat', verified: 'Verificat la furnizor'
}
