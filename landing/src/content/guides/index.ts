import type { FeaturePageId } from '@/content/features'
import type { Locale } from '@/lib/i18n'
import { addCaptions } from './add-captions'
import { bestTimeToPost } from './best-time-to-post'
import { clipsFromLiveStreams } from './clips-from-live-streams'
import { horizontalToVertical } from './horizontal-to-vertical'
import { howOftenToPost } from './how-often-to-post'
import { postSameVideo } from './post-same-video'
import { schedulePosts } from './schedule-posts'
import { GUIDE_IDS, type Guide, type GuideId, type GuidesUi } from './types'
import { guidesUi } from './ui'
import { videoHooks } from './video-hooks'
import { videoLength } from './video-length'
import { videoSizes } from './video-sizes'

export const GUIDES_PATH = '/guides'

const guides: Record<GuideId, Guide> = {
  'video-sizes': videoSizes,
  'video-length': videoLength,
  'horizontal-to-vertical': horizontalToVertical,
  'add-captions': addCaptions,
  'clips-from-live-streams': clipsFromLiveStreams,
  'schedule-posts': schedulePosts,
  'best-time-to-post': bestTimeToPost,
  'how-often-to-post': howOftenToPost,
  'post-same-video': postSameVideo,
  'video-hooks': videoHooks
}

export function isGuideId(value: string): value is GuideId {
  return (GUIDE_IDS as readonly string[]).includes(value)
}

export function getGuide(id: GuideId): Guide {
  return guides[id]
}

export function getGuidesUi(locale: Locale): GuidesUi {
  return guidesUi[locale]
}

export function guidePath(id: GuideId): string {
  return `${GUIDES_PATH}/${id}`
}

/** Guides that continue the topic of a product page. */
export function guidesForFeature(feature: FeaturePageId): GuideId[] {
  return GUIDE_IDS.filter((id) => guides[id].tools.includes(feature))
}

export { GUIDE_IDS }
export type * from './types'
