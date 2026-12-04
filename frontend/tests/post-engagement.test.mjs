import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

async function load(name) {
  const source = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}
const { totalPostStats } = await load('post-stats')
const { changeComment, commentsAvailable, needsReply, unansweredThreads } = await load('post-comments')
const { INITIAL_INSTAGRAM_SETTINGS, createInstagramPublishingOptions, settingsFromInstagramPublishingOptions } = await load('instagram-post-settings')

const comment = (id, fields = {}) => ({ id, author: 'visitor', text: id, createdAt: '2026-12-01T10:00:00Z', likes: 0, hidden: false, own: false, ...fields })

test('post totals add the reported figures and never turn unknown ones into zero', () => {
  assert.deepEqual(totalPostStats([{ stats: { likes: 0, views: 10, reach: 8 } }]), { likes: 0, views: 10, reach: 8 })
  assert.deepEqual(totalPostStats([{ stats: { likes: 3, reach: 8 } }, { stats: { likes: 4, shares: 1, reach: 5 } }, {}]), { likes: 7, shares: 1 })
  assert.deepEqual(totalPostStats([{}]), {})
})

test('only visible comments from others without our reply wait for an answer', () => {
  assert.equal(needsReply(comment('a')), true)
  assert.equal(needsReply(comment('a', { replies: [comment('b')] })), true)
  assert.equal(needsReply(comment('a', { replies: [comment('b', { own: true })] })), false)
  assert.equal(needsReply(comment('a', { own: true })), false)
  assert.equal(needsReply(comment('a', { hidden: true })), false)
  const threads = [{ postId: '1', comments: [comment('a'), comment('b', { own: true })] }, { postId: '2', comments: [comment('c', { own: true })] }]
  assert.deepEqual(unansweredThreads(threads).map(({ postId, comments }) => [postId, comments.map(({ id }) => id)]), [['1', ['a']]])
})

test('a confirmed change reaches a nested reply of the right account only', () => {
  const list = { failedAccountIds: [], threads: ['one', 'two'].map(accountId => ({ accountId, comments: [comment('a', { replies: [comment('b')] })] })) }
  const hidden = changeComment(list, 'one', 'b', current => ({ ...current, hidden: true }))
  assert.deepEqual(hidden.threads.map(({ comments }) => comments[0].replies[0].hidden), [true, false])
  const removed = changeComment(list, 'two', 'b', () => null)
  assert.deepEqual(removed.threads.map(({ comments }) => comments[0].replies.length), [1, 0])
  assert.equal(list.threads[0].comments[0].replies[0].hidden, false)
})

test('comments are offered only with the permission or when it may be requested', () => {
  const data = (provider, scopes, engagement) => ({ accounts: [{ provider, scopes }], engagement })
  assert.equal(commentsAvailable(null), false)
  assert.equal(commentsAvailable(data('instagram', [], false)), false)
  assert.equal(commentsAvailable(data('instagram', ['comments'], false)), true)
  assert.equal(commentsAvailable(data('facebook', [], true)), true)
  assert.equal(commentsAvailable(data('tiktok', [], true)), false)
})

test('library music belongs to Reels, replaces the sound name and survives reopening', () => {
  const music = { id: '1', title: 'Track', artist: 'Artist', volume: 80, videoVolume: 20 }
  const settings = { ...INITIAL_INSTAGRAM_SETTINGS, music, audioName: 'Original' }
  const reel = createInstagramPublishingOptions(settings, true)
  assert.deepEqual(reel.music, music)
  assert.equal('audioName' in reel, false)
  assert.deepEqual(settingsFromInstagramPublishingOptions(reel).music, music)
  assert.equal('music' in createInstagramPublishingOptions(settings, false), false)
})
