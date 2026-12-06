import type {
  ContentPlatform,
  FacebookPublishingOptions,
  InstagramPublishingOptions,
  PublishingMedia
} from './content-calendar'

/** Instagram and Facebook can publish either a normal post or a story; other platforms always use a post. */
export type MetaPostFormat = 'post' | 'story'

const STORY_PLATFORMS: ContentPlatform[] = ['instagram', 'facebook']
const MAX_STORY_MENTIONS = 20
const MIN_STORY_SECONDS = 3
// Encoders commonly add a few milliseconds to a 60-second export; the server uses the same tolerance.
const MAX_STORY_SECONDS = 60.5

export function supportsStory(platform: ContentPlatform) {
  return STORY_PLATFORMS.includes(platform)
}

type StoryPost = {
  platforms: ContentPlatform[]
  instagram?: InstagramPublishingOptions
  facebook?: FacebookPublishingOptions
}

export function isStoryOn(post: StoryPost, platform: ContentPlatform) {
  if (!post.platforms.includes(platform)) return false
  if (platform === 'instagram') return post.instagram?.format === 'story'
  if (platform === 'facebook') return post.facebook?.format === 'story'
  return false
}

export function isStoryPost(post: StoryPost) {
  return STORY_PLATFORMS.some(platform => isStoryOn(post, platform))
}

/** A story shows the whole photo, without the crop, text and tags prepared for feed posts. */
export function storyMedia(media: PublishingMedia[]): PublishingMedia[] {
  return media.map(({ type, reference, name }) => ({ type, reference, name }))
}

function mentionNames(text: string) {
  return text.split(/[\s,]+/).filter(Boolean).map(name => name.replace(/^@/, ''))
}

export function validateStoryMentions(text: string) {
  const names = mentionNames(text)
  const unique = new Set(names.map(name => name.toLowerCase()))
  const valid = names.length <= MAX_STORY_MENTIONS && unique.size === names.length &&
    names.every(name => /^[a-zA-Z0-9._]{1,30}$/.test(name))
  return valid ? null : 'instagramMentionsInvalid'
}

/** Uploaded videos have no duration in the browser; the server inspects them when the story is scheduled. */
export function isValidStoryMedia(media: PublishingMedia[], clipDuration?: number) {
  if (clipDuration !== undefined) {
    return clipDuration >= MIN_STORY_SECONDS && clipDuration < MAX_STORY_SECONDS
  }
  return media.length === 1
}

export function createInstagramStoryOptions(mentionsText: string): InstagramPublishingOptions {
  const mentions = mentionNames(mentionsText)
  return { format: 'story', ...(mentions.length ? { mentions } : {}) }
}

export function createFacebookStoryOptions(isAiGenerated: boolean, isVideo: boolean): FacebookPublishingOptions {
  return { format: 'story', ...(isVideo && isAiGenerated ? { isAiGenerated } : {}) }
}
