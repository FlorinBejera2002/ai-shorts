import type { FrameWarning } from '@/lib/frame-check'
import { useTranslations } from 'next-intl'
import styles from './motion-guides.module.css'

/** The head band and the frame's warnings, laid over the recorded frame. */
export function FrameGuides({ warnings }: { warnings: FrameWarning[] }) {
  const t = useTranslations('scriptGenerator.filming.motion')
  return (
    <>
      <span className={styles.headBand} aria-hidden="true" />
      {warnings.length > 0 ? (
        <ul className={styles.warnings} aria-label={t('warningsLabel')} data-coach-warnings="">
          {warnings.map((warning) => (
            <li key={warning.kind}>{t(`warnings.${warning.kind}`)}</li>
          ))}
        </ul>
      ) : null}
    </>
  )
}
