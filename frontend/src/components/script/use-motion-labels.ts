import type { FrameWarning } from '@/lib/frame-check'
import type { MotionStepLine } from '@/lib/motion-coach'
import type { OperatorKind, PresetId, Rig } from '@/lib/shoot'
import type { SceneMotion } from '@/lib/scene-motion'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'

/** Translated titles of a moving camera: rig, preset, steps, speed, set-up and frame problems. */
export function useMotionLabels() {
  const t = useTranslations('scriptGenerator.motion')
  const warningTitles = useTranslations('scriptGenerator.filming.motion.warnings')
  const locale = useLocale()

  return useMemo(() => {
    const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    return {
      title: t('title'),
      rig: (rig: Rig) => t(`rig.${rig}`),
      preset: (preset: PresetId) => t(`preset.${preset}`),
      operator: (kind: OperatorKind) => t(`operator.${kind}`),
      reason: (reason: NonNullable<SceneMotion['reason']>) => t(`reason.${reason}`),
      step: (line: MotionStepLine) =>
        t(`step.${line.kind}`, { mark: line.mark, seconds: decimal.format(line.seconds) }),
      distance: (metres: number) => t('distance', { metres: decimal.format(metres) }),
      speed: (metresPerSecond: number) => t('speed', { speed: decimal.format(metresPerSecond) }),
      setup: (lens: string, seconds: number) => t('setup', { lens, seconds: decimal.format(seconds) }),
      backupSetup: (preset: string, lens: string, seconds: number) =>
        t('backupSetup', { preset, lens, seconds: decimal.format(seconds) }),
      frame: (warning: FrameWarning) =>
        t('frameAt', { warning: warningTitles(warning.kind), seconds: decimal.format(warning.t) }),
      frameOk: t('frameOk'),
      frameTitle: t('frameTitle'),
      backup: t('backup'),
      rehearsal: t('rehearsal')
    }
  }, [locale, t, warningTitles])
}

export type MotionLabels = ReturnType<typeof useMotionLabels>
