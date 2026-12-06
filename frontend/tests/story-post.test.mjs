import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/story-post.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
})
const {
  createFacebookStoryOptions,
  createInstagramStoryOptions,
  isStoryOn,
  isStoryPost,
  isValidStoryMedia,
  storyMedia,
  validateStoryMentions
} = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const photo = { type: 'image', reference: 'a.jpg', name: 'a.jpg' }

test('a story applies only to the selected Meta platforms', () => {
  const post = { platforms: ['instagram', 'tiktok'], instagram: { format: 'story' }, facebook: { format: 'story' } }
  assert.equal(isStoryOn(post, 'instagram'), true)
  assert.equal(isStoryOn(post, 'facebook'), false)
  assert.equal(isStoryOn(post, 'tiktok'), false)
  assert.equal(isStoryPost({ ...post, platforms: ['tiktok'] }), false)
  assert.equal(isStoryPost({ platforms: ['instagram'], instagram: {} }), false)
})

test('a story accepts one file and clips of 3 to 60 seconds', () => {
  assert.equal(isValidStoryMedia([photo]), true)
  assert.equal(isValidStoryMedia([]), false)
  assert.equal(isValidStoryMedia([photo, photo]), false)
  assert.equal(isValidStoryMedia([], 2.9), false)
  assert.equal(isValidStoryMedia([], 60.04), true)
  assert.equal(isValidStoryMedia([], 61), false)
})

test('story media drops the settings prepared for feed posts', () => {
  const prepared = { ...photo, altText: 'Alt', crop: { aspectRatio: '1:1', x: 0.5, y: 0.5, zoom: 1 }, userTags: [{ username: 'a', x: 0, y: 0 }] }
  assert.deepEqual(storyMedia([prepared]), [photo])
})

test('mentions are cleaned, validated and omitted when empty', () => {
  assert.deepEqual(createInstagramStoryOptions('@alice, bob.b'), { format: 'story', mentions: ['alice', 'bob.b'] })
  assert.deepEqual(createInstagramStoryOptions(' '), { format: 'story' })
  assert.equal(validateStoryMentions('@alice, bob.b'), null)
  assert.equal(validateStoryMentions('alice, @Alice'), 'instagramMentionsInvalid')
  assert.equal(validateStoryMentions('not valid!'), 'instagramMentionsInvalid')
  assert.equal(validateStoryMentions(Array.from({ length: 21 }, (_, i) => `user${i}`).join(',')), 'instagramMentionsInvalid')
})

test('the Facebook AI disclosure is sent only for video stories', () => {
  assert.deepEqual(createFacebookStoryOptions(true, true), { format: 'story', isAiGenerated: true })
  assert.deepEqual(createFacebookStoryOptions(true, false), { format: 'story' })
})
