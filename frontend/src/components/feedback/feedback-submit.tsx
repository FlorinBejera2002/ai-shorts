'use client'

import ui from '@/components/shared/reference-ui.module.css'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import styles from './feedback.module.css'

interface FeedbackSubmitProps {
  missingHint: string | null
  ready: boolean
  sending: boolean
}

/** Send button; pressing it while fields are missing shows which ones in a tooltip. */
export function FeedbackSubmit({ missingHint, ready, sending }: FeedbackSubmitProps) {
  const t = useTranslations('feedback')
  const [showHint, setShowHint] = useState(false)
  return (
    <TooltipProvider>
      <Tooltip
        open={showHint && missingHint !== null}
        onOpenChange={(open) => {
          if (!open) setShowHint(false)
        }}
      >
        <TooltipTrigger asChild>
          <button
            type="submit"
            className={`${ui.button} ${ui.primary} ${ui.focus} ${styles.submit}`}
            disabled={sending}
            aria-disabled={!ready || undefined}
            onClick={() => setShowHint(missingHint !== null)}
          >
            {sending ? t('sending') : t('send')}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={6} role="alert">
          {missingHint}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
