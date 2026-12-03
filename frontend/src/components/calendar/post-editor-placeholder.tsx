import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { PageHeader } from '@/components/ui/page-header'
import { useTranslations } from 'next-intl'
import theme from './publishing-theme.module.css'

export type PostEditorProblem = 'errors.notFound' | 'toasts.locked' | 'errors.load'

/** Shown instead of the form while the post loads, or when it cannot be edited. */
export function PostEditorPlaceholder({
  editing,
  problem,
  onRetry,
  onClose
}: {
  editing: boolean
  problem: PostEditorProblem | null
  /** Set when a request failed and can be repeated. */
  onRetry?: () => void
  onClose: () => void
}) {
  const t = useTranslations('contentCalendar')
  return (
    <div className={`${theme.surface} dashboard-workspace space-y-6`} data-publish-surface="">
      <PageHeader title={t(editing ? 'dialog.editTitle' : 'dialog.createTitle')} />
      <Card className="flex min-h-64 flex-col items-center justify-center gap-4 p-8">
        {problem ? (
          <>
            <p role="alert" className="text-sm text-muted-foreground">
              {t(problem)}
            </p>
            {onRetry && (
              <Button variant="outline" onClick={onRetry}>
                {t('actions.retry')}
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>
              {t('actions.cancel')}
            </Button>
          </>
        ) : (
          <div role="status" aria-label={t('loading')} aria-busy="true">
            <LoadingIndicator className="size-20" />
          </div>
        )}
      </Card>
    </div>
  )
}
