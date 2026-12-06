import type { FrameWarning } from '@/lib/frame-check'
import { useTranslations } from 'next-intl'
import styles from './motion-guides.module.css'

/** The head band, laid over the recorded frame. */
export function FrameGuides() {
  return <span className={styles.headBand} aria-hidden="true" />
}

/** The frame's warnings, beside the recorded frame so they never cover the person. */
export function FrameWarnings({ warnings }: { warnings: FrameWarning[] }) {
  const t = useTranslations('scriptGenerator.filming.motion')
  if (warnings.length === 0) return null
  return (
    <ul className={styles.warnings} aria-label={t('warningsLabel')} data-coach-warnings="">
      {warnings.map((warning) => (
        <li key={warning.kind}>{t(`warnings.${warning.kind}`)}</li>
      ))}
    </ul>
  )
}
