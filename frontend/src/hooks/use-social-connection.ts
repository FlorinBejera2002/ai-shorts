'use client'

import { SocialConnectionReturnContext } from '@/components/publishing/social-connection-return-context'
import { useToast } from '@/components/ui/toast'
import { apiFetch } from '@/lib/auth'
import type { PublishingProvider } from '@/lib/publishing'
import { isProjectErrorCode } from '@/lib/publishing-projects'
import {
  type SocialConnectionResult,
  listenForSocialConnection
} from '@/lib/social-connection'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'

/** Connects a network account to one publishing project. */
export function useSocialConnection(onComplete: () => void, projectId: string | null) {
  const { onPageReady } = useContext(SocialConnectionReturnContext)
  const locale = useLocale()
  const t = useTranslations('settings')
  const projectT = useTranslations('publishingProjects')
  const addToast = useToast((state) => state.add)
  const [busyProvider, setBusyProvider] = useState<PublishingProvider | null>(
    null
  )
  const [connectedProvider, setConnectedProvider] =
    useState<PublishingProvider | null>(null)
  const activeRequest = useRef<AbortController | null>(null)

  useEffect(() => onPageReady(), [onPageReady])

  const reportFailure = useCallback(
    (code: unknown) => {
      addToast('error', isProjectErrorCode(code) ? projectT(`errors.${code}`) : t('connectionActionFailed'))
    },
    [addToast, projectT, t]
  )

  const receiveResult = useCallback(
    (result: SocialConnectionResult) => {
      setBusyProvider(null)
      if (result.provider) setConnectedProvider(result.provider)
      else reportFailure(result.error)
    },
    [reportFailure]
  )

  useEffect(() => () => activeRequest.current?.abort(), [])

  async function connect(provider: PublishingProvider, providerConsent = false, purpose?: 'instagram_music') {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    const popup = window.open(
      'about:blank',
      '_blank',
      'popup=yes,width=620,height=760,left=120,top=80'
    )
    setBusyProvider(provider)
    if (popup) {
      const stopListening = listenForSocialConnection(
        popup,
        provider,
        receiveResult,
        () => setBusyProvider(null)
      )
      controller.signal.addEventListener('abort', stopListening, { once: true })
    }
    try {
      const response = await apiFetch(`/api/publishing/connect/${provider}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale,
          projectId,
          ...(purpose ? { purpose } : {}),
          ...(provider === 'youtube' ? { youtubeConsent: providerConsent } : {})
        }),
        signal: controller.signal
      })
      const result: unknown = await response.json().catch(() => null)
      if (!response.ok && typeof result === 'object' && result !== null && 'code' in result) {
        if (controller.signal.aborted) return
        controller.abort()
        popup?.close()
        setBusyProvider(null)
        reportFailure(result.code)
        return
      }
      if (
        !response.ok ||
        typeof result !== 'object' ||
        result === null ||
        !('url' in result) ||
        typeof result.url !== 'string'
      )
        throw new Error('Unable to start connection')
      if (controller.signal.aborted) return
      if (popup && !popup.closed) {
        popup.location.assign(result.url)
        popup.focus()
      } else if (!popup) {
        // Mobile browsers may block popups. The callback also supports a full return.
        window.location.assign(result.url)
      } else {
        controller.abort()
        setBusyProvider(null)
      }
    } catch {
      if (controller.signal.aborted) return
      controller.abort()
      popup?.close()
      setBusyProvider(null)
      reportFailure(null)
    }
  }

  const finishConfirmation = useCallback(() => {
    setConnectedProvider(null)
    onComplete()
  }, [onComplete])

  return { connect, busyProvider, connectedProvider, finishConfirmation }
}
