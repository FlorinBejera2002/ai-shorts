/** Plans that create clips. Each one also includes publishing projects. */
export const CLIP_PLAN_IDS = ['free', 'creator', 'pro', 'agency'] as const
/** Plans that only open the Publish page, sold by number of projects. */
export const PUBLISHING_PLAN_IDS = ['publish_1', 'publish_3', 'publish_5'] as const
export const BILLING_PLAN_IDS = [...CLIP_PLAN_IDS, ...PUBLISHING_PLAN_IDS] as const
export const PAID_BILLING_PLAN_IDS = ['creator', 'pro', 'agency', ...PUBLISHING_PLAN_IDS] as const
export const BILLING_LOCALES = ['en', 'ro', 'es'] as const

export type BillingPlanId = (typeof BILLING_PLAN_IDS)[number]
export type PaidBillingPlanId = (typeof PAID_BILLING_PLAN_IDS)[number]
export type PublishingPlanId = (typeof PUBLISHING_PLAN_IDS)[number]
export type PaidClipPlanId = Exclude<PaidBillingPlanId, PublishingPlanId>
export type BillingLocale = (typeof BILLING_LOCALES)[number]

export const INITIAL_FREE_CREDITS = 1000
export const CREDITS_PER_CLIP = 10

export const PLAN_CREDITS: Record<PaidClipPlanId, number> = {
  creator: 1500,
  pro: 5000,
  agency: 20000
}

/** Publishing projects of each publishing plan; the largest one has no upper limit. */
export const PUBLISHING_PLAN_PROJECTS: Record<PublishingPlanId, number> = {
  publish_1: 1,
  publish_3: 3,
  publish_5: 5
}

export function isPublishingPlanId(value: unknown): value is PublishingPlanId {
  return PUBLISHING_PLAN_IDS.some((plan) => plan === value)
}

export function estimateAvailableClips(credits: number): number {
  if (!Number.isFinite(credits) || credits <= 0) return 0
  return Math.floor(credits / CREDITS_PER_CLIP)
}

export type BillingUsage = { used: number; remaining: number }

/**
 * Share of the plan allowance used, as whole percentages. The allowance is the monthly grant
 * (or the one-time free grant); a balance above it (rollover) counts as nothing used.
 */
export function billingUsage(credits: number, plan: 'free' | PaidClipPlanId): BillingUsage {
  const allowance = plan === 'free' ? INITIAL_FREE_CREDITS : PLAN_CREDITS[plan]
  const ratio = Number.isFinite(credits) ? credits / allowance : 0
  const remaining = Math.min(100, Math.max(0, Math.round(ratio * 100)))
  return { used: 100 - remaining, remaining }
}

/** How many times the Creator allowance a paid plan includes (Creator is the standard tier). */
export function planUsageMultiple(plan: PaidClipPlanId): number {
  return Math.floor(PLAN_CREDITS[plan] / PLAN_CREDITS.creator)
}

const PLAN_RANK: Record<BillingPlanId, number> = {
  free: 0,
  publish_1: 1,
  publish_3: 2,
  publish_5: 3,
  creator: 4,
  pro: 5,
  agency: 6
}

type ValidationSuccess<T> = { success: true; data: T }
type ValidationFailure = { success: false; error: string }
export type BillingValidationResult<T> =
  | ValidationSuccess<T>
  | ValidationFailure

export type BillingInvoice = {
  id: string
  number: string
  status: string
  createdAt: string
  amount: number
  currency: string
  hostedUrl: string | null
  pdfUrl: string | null
}

export type BillingSubscription = {
  status: string
  cancelAtPeriodEnd: boolean
  currentPeriodEnd: string | null
}

export type CheckoutVerification =
  | { status: 'complete'; planId: PaidBillingPlanId }
  | { status: 'pending'; planId: PaidBillingPlanId }
  | { status: 'invalid'; planId: null }

export const CHECKOUT_CONFIRMATION_ATTEMPTS = 10
export const CHECKOUT_CONFIRMATION_INTERVAL_MS = 4000

export function shouldConfirmCheckout(
  verification: CheckoutVerification | { status: 'unavailable' } | null,
  attempts: number
): boolean {
  return (
    attempts < CHECKOUT_CONFIRMATION_ATTEMPTS &&
    (verification?.status === 'pending' || verification?.status === 'unavailable')
  )
}

export function safeStripeDestination(
  value: unknown,
  kind: 'checkout' | 'portal'
): string | null {
  const safe = safeHttpsUrl(value)
  if (!safe) return null
  const url = new URL(safe)
  const hostname = kind === 'checkout' ? 'checkout.stripe.com' : 'billing.stripe.com'
  return url.hostname === hostname && !url.username && !url.password && !url.port
    ? url.toString()
    : null
}

export function hostedBillingDestination(
  response: unknown,
  requestedKind: 'checkout' | 'portal'
): string | null {
  if (!isRecord(response)) return null
  const kind = 'kind' in response ? response.kind : requestedKind === 'portal' ? 'portal' : null
  if (kind !== 'checkout' && kind !== 'portal') return null
  if (requestedKind === 'portal' && kind !== 'portal') return null
  return safeStripeDestination(response.url, kind)
}

export function subscriptionPeriodKind(
  subscription: BillingSubscription | null
): 'renews' | 'ends' | 'period' | 'none' {
  if (!subscription || isTerminalSubscriptionStatus(subscription.status)) return 'none'
  if (subscription.cancelAtPeriodEnd) return 'ends'
  if (subscription.status === 'active' || subscription.status === 'trialing') return 'renews'
  return 'period'
}

export function needsSubscriptionConfirmation(
  effectivePlan: BillingPlanId,
  subscription: BillingSubscription | null,
  hasBillingProfile: boolean,
  creditsUnlimited = false
): boolean {
  return !creditsUnlimited && hasBillingProfile && effectivePlan === 'free' &&
    (subscription?.status === 'active' || subscription?.status === 'trialing')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  allowedKeys: readonly string[]
): boolean {
  return Object.keys(value).every((key) => allowedKeys.includes(key))
}

export function isBillingPlanId(value: unknown): value is BillingPlanId {
  return (
    typeof value === 'string' &&
    BILLING_PLAN_IDS.includes(value as BillingPlanId)
  )
}

export function isPaidBillingPlanId(
  value: unknown
): value is PaidBillingPlanId {
  return (
    typeof value === 'string' &&
    PAID_BILLING_PLAN_IDS.includes(value as PaidBillingPlanId)
  )
}

export function normalizeBillingPlan(value: unknown): BillingPlanId {
  return isBillingPlanId(value) ? value : 'free'
}

export function normalizeBillingLocale(value: unknown): BillingLocale {
  return typeof value === 'string' &&
    BILLING_LOCALES.includes(value as BillingLocale)
    ? (value as BillingLocale)
    : 'en'
}

export function validateCheckoutPayload(
  payload: unknown
): BillingValidationResult<{
  planId: PaidBillingPlanId
  locale: BillingLocale
}> {
  if (!isRecord(payload) || !hasOnlyKeys(payload, ['planId', 'locale'])) {
    return { success: false, error: 'invalid_body' }
  }

  if (!isPaidBillingPlanId(payload.planId)) {
    return { success: false, error: 'invalid_plan' }
  }

  if (
    payload.locale !== undefined &&
    (typeof payload.locale !== 'string' ||
      !BILLING_LOCALES.includes(payload.locale as BillingLocale))
  ) {
    return { success: false, error: 'invalid_locale' }
  }

  return {
    success: true,
    data: {
      planId: payload.planId,
      locale: normalizeBillingLocale(payload.locale)
    }
  }
}

export function validatePortalPayload(
  payload: unknown
): BillingValidationResult<{ locale: BillingLocale }> {
  if (!isRecord(payload) || !hasOnlyKeys(payload, ['locale'])) {
    return { success: false, error: 'invalid_body' }
  }

  if (
    payload.locale !== undefined &&
    (typeof payload.locale !== 'string' ||
      !BILLING_LOCALES.includes(payload.locale as BillingLocale))
  ) {
    return { success: false, error: 'invalid_locale' }
  }

  return {
    success: true,
    data: { locale: normalizeBillingLocale(payload.locale) }
  }
}

export function canStartPlanCheckout(
  currentPlan: BillingPlanId,
  targetPlan: PaidBillingPlanId
): boolean {
  return PLAN_RANK[targetPlan] > PLAN_RANK[currentPlan]
}

export function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null

  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

export function isTerminalSubscriptionStatus(status: unknown): boolean {
  return status === 'canceled' || status === 'incomplete_expired'
}
