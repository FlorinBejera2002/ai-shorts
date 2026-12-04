import type { PublishingDestination, PublishingStats } from './content-calendar'

export const POST_STAT_KEYS = ['views', 'reach', 'likes', 'comments', 'shares', 'saves'] as const
export type PostStatKey = (typeof POST_STAT_KEYS)[number]

/**
 * The figures of every network a post reached, added up. Reach is left out when
 * there are several: the same person can see the post on each of them.
 */
export function totalPostStats(destinations: Pick<PublishingDestination, 'stats'>[]): PublishingStats {
  const reported = destinations.flatMap(({ stats }) => (stats ? [stats] : []))
  const total: PublishingStats = {}
  for (const key of POST_STAT_KEYS) {
    const values = reported.flatMap((stats) => stats[key] ?? [])
    if (!values.length || (key === 'reach' && reported.length > 1)) continue
    total[key] = values.reduce((sum, value) => sum + value, 0)
  }
  return total
}
