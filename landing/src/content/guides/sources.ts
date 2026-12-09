import type { GuideSource } from './types'

/** Pages read for the guides; shared so every guide cites the same address. */
export const SOURCES = {
  instagramSize: { label: 'Instagram Help: Reel size and aspect ratios', url: 'https://help.instagram.com/1038071743007909' },
  instagramRecord: { label: 'Instagram Help: Record a reel', url: 'https://help.instagram.com/225190788256708' },
  instagramSchedule: { label: 'Instagram Help: Scheduled posts and reels', url: 'https://help.instagram.com/439971288310029' },
  facebookReels: {
    label: 'Meta for Creators: Making it easier to create videos on Facebook',
    url: 'https://creators.facebook.com/blog/making-it-easier-to-create-videos-on-facebook'
  },
  facebookReelsApi: { label: 'Meta for Developers: Reels publishing', url: 'https://developers.facebook.com/docs/video-api/guides/reels-publishing' },
  tiktokLength: { label: 'TikTok Support: Camera tools', url: 'https://support.tiktok.com/en/using-tiktok/creating-videos/camera-tools' },
  tiktokCaptions: { label: 'TikTok Support: Accessibility for your videos', url: 'https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility' },
  tiktokSchedule: { label: 'TikTok Support: Schedule video', url: 'https://www.tiktok.com/support/faq_detail?id=7078299678101477893' },
  tiktokStudio: { label: 'TikTok Support: TikTok Studio', url: 'https://support.tiktok.com/en/using-tiktok/creating-videos/tiktok-studio' },
  tiktokMedia: { label: 'TikTok for Developers: Media transfer guide', url: 'https://developers.tiktok.com/doc/content-posting-api-media-transfer-guide' },
  youtubeThreeMinutes: { label: 'YouTube Help: Three-minute Shorts', url: 'https://support.google.com/youtube/answer/15424877' },
  youtubeCreate: { label: 'YouTube Help: Create YouTube Shorts', url: 'https://support.google.com/youtube/answer/10059070' },
  youtubeUpload: { label: 'YouTube Help: Upload YouTube Shorts', url: 'https://support.google.com/youtube/answer/12779649' },
  youtubeSchedule: { label: 'YouTube Help: Schedule video publish time', url: 'https://support.google.com/youtube/answer/1270709' },
  youtubeCaptions: { label: 'YouTube Help: Use automatic captioning', url: 'https://support.google.com/youtube/answer/6373554' },
  bufferTimeTiktok: { label: 'Buffer: Best time to post on TikTok (7.1 million posts)', url: 'https://buffer.com/resources/best-time-to-post-on-tiktok/' },
  bufferTimeInstagram: {
    label: 'Buffer: Best time to post on Instagram (9.6 million posts)',
    url: 'https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram/'
  },
  bufferFrequencyTiktok: { label: 'Buffer: How often to post on TikTok (11.4 million posts)', url: 'https://buffer.com/resources/how-often-should-you-post-on-tiktok/' },
  bufferFrequencyInstagram: { label: 'Buffer: How often to post on Instagram (2.1 million posts)', url: 'https://buffer.com/resources/how-often-to-post-on-instagram/' },
  bufferTimeYoutube: { label: 'Buffer: Best time to post on YouTube (about 1.8 million videos)', url: 'https://buffer.com/resources/best-time-to-post-on-youtube/' },
  sproutTimeTiktok: { label: 'Sprout Social: Best times to post on TikTok (2026)', url: 'https://sproutsocial.com/insights/best-times-to-post-on-tiktok/' },
  tiktokScheduler: {
    label: 'TikTok for Business: Introducing the video scheduler',
    url: 'https://ads.tiktok.com/business/en/blog/introducing-video-scheduler-now-you-can-plan-tiktoks-in-advance'
  },
  youtubeAudience: { label: 'YouTube Help: Understand your YouTube audience', url: 'https://support.google.com/youtube/answer/9314416' },
  youtubeEditIntoShort: { label: 'YouTube Help: Edit your videos into Shorts', url: 'https://support.google.com/youtube/answer/12836917' },
  youtubeRemix: { label: 'YouTube Help: Remix content into Shorts', url: 'https://support.google.com/youtube/answer/10623810' },
  unicodeLatinExtendedB: { label: 'Unicode: Latin Extended-B chart (Ș, ș, Ț, ț with comma below)', url: 'https://www.unicode.org/charts/PDF/U0180.pdf' },
  tiktokCreatorRewards: { label: 'TikTok Creator Academy: Creator Rewards Program', url: 'https://www.tiktok.com/creator-academy/en/article/creator-rewards-program' },
  youtubePartnerProgram: { label: 'YouTube Help: YouTube Partner Program overview and eligibility', url: 'https://support.google.com/youtube/answer/72851' },
  youtubePartnerAvailability: { label: 'YouTube Help: YouTube Partner Program availability', url: 'https://support.google.com/youtube/answer/7101720' },
  facebookContentMonetization: { label: 'Meta for Creators: Facebook Content Monetization', url: 'https://creators.facebook.com/tools/facebook-content-monetization' },
  capcutCaptions: { label: 'CapCut: Auto caption generator', url: 'https://www.capcut.com/tools/auto-caption-generator' },
  youtubeCaptionFormats: { label: 'YouTube Help: Supported subtitle and closed caption files', url: 'https://support.google.com/youtube/answer/2734698' }
} satisfies Record<string, GuideSource>

export const CHECKED_ON = '2026-12-02'
/** Review date of the platform guides added on 8 December 2026. */
export const PLATFORM_GUIDES_CHECKED_ON = '2026-12-08'
