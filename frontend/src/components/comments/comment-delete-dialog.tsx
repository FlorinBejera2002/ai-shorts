'use client'

import { DeleteIllustration, OverlayActions, OverlayTitle, ReferenceOverlay } from '@/components/shared/reference-overlay'
import ui from '@/components/shared/reference-ui.module.css'
import { useIsMobile } from '@/hooks/use-mobile'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

export function CommentDeleteDialog({ onConfirm, onClose }: { onConfirm: () => Promise<void>; onClose: () => void }) {
  const t = useTranslations('comments')
  const calendarT = useTranslations('contentCalendar')
  const mobile = useIsMobile()
  const [state, setState] = useState<'idle' | 'deleting' | 'failed'>('idle')
  const deleting = state === 'deleting'

  async function confirm() {
    setState('deleting')
    try {
      await onConfirm()
      onClose()
    } catch {
      setState('failed')
    }
  }

  return (
    <ReferenceOverlay open alert described={false} busy={deleting} mobile={mobile} onClose={onClose}>
      <div className={ui.dialogHead}>
        <DeleteIllustration alt={calendarT('illustrations.delete')} />
        <OverlayTitle mobile={mobile}>{t('deleteTitle')}</OverlayTitle>
      </div>
      {state === 'failed' && (
        <p role="alert" className={ui.fieldError}>
          {t('actionFailed')}
        </p>
      )}
      <OverlayActions
        cancel={t('keep')}
        confirm={t(deleting ? 'deleting' : 'confirmDelete')}
        tone="danger"
        busy={deleting}
        onCancel={onClose}
        onConfirm={() => void confirm()}
      />
    </ReferenceOverlay>
  )
}
