import type { Faq } from '@/content/copy/types'
import type { FeaturePageId } from '@/content/features'
import type { Locale } from '@/lib/i18n'
import type { FreeToolId } from '@/content/tools/romanian-diacritics'

/** Practical guides, each answering one question people search for; served under /guides/. */
export const GUIDE_IDS = [
  'video-sizes',
  'video-length',
  'horizontal-to-vertical',
  'add-captions',
  'clips-from-live-streams',
  'schedule-posts',
  'best-time-to-post',
  'how-often-to-post',
  'post-same-video',
  'video-hooks',
  'best-time-to-post-instagram',
  'best-time-to-post-tiktok',
  'best-time-to-post-youtube',
  'instagram-reels-length',
  'tiktok-video-length',
  'youtube-shorts-length',
  'youtube-video-to-shorts',
  'schedule-tiktok-videos',
  'romanian-captions',
  'sermon-clips',
  'tiktok-monetization-romania',
  'capcut-alternative',
  'podcast-clips',
  'transcribe-romanian-video',
  'srt-subtitles'
] as const

export type GuideId = (typeof GUIDE_IDS)[number]

export type GuideTable = { caption: string; columns: string[]; rows: string[][] }

export type GuideSection = {
  title: string
  paragraphs?: string[]
  /** Ordered instructions. */
  steps?: string[]
  /** Unordered points. */
  points?: string[]
}

export type GuideCopy = {
  /** Short label for the index, related links and breadcrumb. */
  navLabel: string
  metaTitle: string
  metaDescription: string
  title: string
  /** Direct answer to the question, shown before anything else. */
  answer: string
  table?: GuideTable
  sections: GuideSection[]
  faqs: Faq[]
}

export type GuideSource = { label: string; url: string }

export type Guide = {
  /** ISO dates; update `updated` only when the content is really reviewed. */
  published: string
  updated: string
  /** Pages the facts come from, shown at the end of the guide. */
  sources: GuideSource[]
  /** Product pages that continue the topic. */
  tools: FeaturePageId[]
  /** Free in-browser tools on this site that help with the topic. */
  freeTools?: FreeToolId[]
  related: GuideId[]
  copy: Record<Locale, GuideCopy>
}

export type GuidesUi = {
  indexTitle: string
  indexMetaTitle: string
  indexMetaDescription: string
  indexLead: string
  updated: string
  sources: string
  faqTitle: string
  relatedGuides: string
  relatedTools: string
}
