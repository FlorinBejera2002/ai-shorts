export type ProviderName = 'openrouter' | 'gemini'

export type ProviderCost = {
  name: ProviderName
  attempts: number
  unknown: number
  recordedUsd: number | null
  billedUsd: number | null
  differenceUsd: number | null
  reference: string | null
  updatedAt: string | null
  status: 'missing_billing' | 'incomplete' | 'difference' | 'matched' | 'no_activity'
}

export type CostSummary = {
  attempts: number
  unknown: number
  unattributed: number
  deliveredClips: number
  totalUsd: number | null
  costPerClipUsd: number | null
  generationUnknown: number
  providers: ProviderCost[]
}

export type CostUser = {
  id: string
  email: string
  name: string | null
  attempts: number
  unknown: number
  deliveredClips: number
  totalUsd: number | null
  costPerClipUsd: number | null
}

export type CostCall = {
  id: string
  provider: ProviderName
  model: string
  task: string
  userEmail: string | null
  jobId: string | null
  clipId: string | null
  providerId: string | null
  startedAt: string
  finishedAt: string | null
  httpStatus: number | null
  costSource: 'reported' | 'estimated' | 'verified' | null
  costUsd: number | null
  usage: {
    inputTokens: number
    outputTokens: number
    cachedTokens?: number
    thinkingTokens?: number
    audioSeconds?: number
  } | null
}

export type ClipCost = {
  id: string
  jobId: string
  title: string | null
  userEmail: string | null
  workflow: string
  deliveredAt: string
  usd: number | null
  unknown: number
}

export type CostPage<T> = { items: T[]; total: number; page: number; pageSize: number }
