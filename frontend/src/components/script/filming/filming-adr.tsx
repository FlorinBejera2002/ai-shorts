'use client'

import type { AdrItem } from '@/lib/adr-list'
import { useTranslations } from 'next-intl'
import shared from '../scripts-workspace.module.css'
import type { FilmingDay } from './use-filming-day'
import styles from './filming-day.module.css'

/** The lines to record again in the studio: speech recorded live in a noisy place. */
export function FilmingAdr({ day }: { day: FilmingDay }) {
  const t = useTranslations('scriptGenerator.filmingDay')
  if (day.adrItems.length === 0) return null

  return (
    <section className={`${shared.card} ${styles.checklist}`} data-filming-adr="">
      <h2 className={styles.cardTitle}>{t('adr.title')}</h2>
      <ol className={styles.adrList}>
        {day.adrItems.map((item) => (
          <AdrRow key={item.sceneKey} day={day} item={item} />
        ))}
      </ol>
    </section>
  )
}

function AdrRow({ day, item }: { day: FilmingDay; item: AdrItem }) {
  const t = useTranslations('scriptGenerator.filmingDay')
  const scene = day.takes.find((take) => take.key === item.sceneKey)
  return (
    <li className={styles.adrRow} data-filming-adr-scene={item.sceneKey}>
      <span className={styles.takeMeta}>
        {t('scene', { number: (scene?.order ?? 0) + 1 })}
        <em className={styles.adrReason}>{t('adr.noise')}</em>
      </span>
      <span className={styles.takeLine}>{item.line}</span>
    </li>
  )
}
