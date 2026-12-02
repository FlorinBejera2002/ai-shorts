'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'

/** Localize the required fields still empty, or return null when both are present. */
export function useMissingFeedbackHint(categoryMissing: boolean, messageMissing: boolean) {
  const t = useTranslations('feedback')
  const locale = useLocale()
  const list = useMemo(() => new Intl.ListFormat(locale, { type: 'conjunction' }), [locale])
  const missing = [
    ...(categoryMissing ? [t('missingCategory')] : []),
    ...(messageMissing ? [t('missingMessage')] : [])
  ]
  return missing.length > 0 ? t('missingFields', { fields: list.format(missing) }) : null
}
