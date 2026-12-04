import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { projectAccess, projectId } from './publishing-project-fixture.mjs'

// Every account, post, comment and track is synthetic. Start Vite separately.
if (!process.env.PLAYWRIGHT_MODULE)
  throw new Error('Set PLAYWRIGHT_MODULE to the installed Playwright entry point')

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
const origin = process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: 'chrome', headless: true })

const user = {
  id: '00000000-0000-4000-8000-000000000041', email: 'engagement@example.invalid', name: 'Engagement Test',
  plan: 'pro', credits: 100, access_role: 'member'
}
const account = (index, provider, fields) => ({
  id: `00000000-0000-4000-8000-00000000005${index}`, provider, name: `Synthetic ${provider}`, username: `synthetic_${provider}`,
  projectId, status: 'connected', scopes: [], ...fields
})
const instagram = account(0, 'instagram', { scopes: ['insights', 'comments'], musicReady: true })
const facebook = account(1, 'facebook', {})
const now = new Date()
now.setUTCHours(9, 0, 0, 0)
const tomorrow = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10)
const svg = color => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="${color}"/></svg>`)}`
const destinationId = '00000000-0000-4000-8000-000000000061'
const basePost = {
  notes: null, platforms: ['instagram'], accountIds: [instagram.id], scheduledAt: now.toISOString(),
  createdAt: now.toISOString(), updatedAt: now.toISOString(), clip: null, instagram: { commentEnabled: true, shareToFeed: true }
}
const published = {
  ...basePost, id: '00000000-0000-4000-8000-000000000042', title: 'Published post', caption: 'Published post', status: 'published',
  media: [{ type: 'image', reference: `publishing/${user.id}/photo.png`, name: 'photo.png' }],
  publishingDestinations: [{
    id: destinationId, accountId: instagram.id, provider: 'instagram', status: 'published', accountName: 'synthetic_instagram',
    url: 'https://example.invalid/p/1', error: null, stats: { views: 12840, reach: 9310, likes: 412, comments: 2, shares: 37, saves: 58 }
  }]
}
const draft = {
  ...basePost, id: '00000000-0000-4000-8000-000000000043', title: 'Draft reel', caption: 'Draft reel', status: 'draft', publishingDestinations: [],
  media: [{ type: 'video', reference: `publishing/${user.id}/reel.mp4`, name: 'reel.mp4', durationSeconds: 12 }]
}
const ago = hours => new Date(Date.now() - hours * 3_600_000).toISOString()
const threads = () => [{
  accountId: instagram.id, provider: 'instagram', postId: 'p1', caption: 'Cum am filmat totul într-o singură zi, de la cafea până la montaj',
  url: 'https://example.invalid/p/1', imageUrl: svg('#8899aa'), createdAt: ago(30),
  comments: [
    { id: 'c1', author: 'maria.pop', text: 'Ce cameră folosești?', createdAt: ago(2), likes: 1, hidden: false, own: false, replies: [] },
    { id: 'c2', author: 'andrei', text: 'Super clip!', createdAt: ago(5), likes: 0, hidden: false, own: false,
      replies: [{ id: 'c3', author: 'synthetic_instagram', text: 'Mulțumim!', createdAt: ago(4), likes: 0, hidden: false, own: true }] }
  ]
}]

async function openPage({ path, viewport, colorScheme = 'light', locale = 'en', touch = false, musicReady = true, commentScope = true }) {
  const context = await browser.newContext({ viewport, colorScheme, hasTouch: touch, isMobile: touch, timezoneId: 'Europe/Bucharest', reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  const calls = []
  let failNext = false
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(theme => localStorage.setItem('theme', theme), colorScheme)
  await page.route('**/v1/**', route => route.fulfill({ json: { access_token: 'synthetic-token', user } }))
  await page.route('**/api/**', route => {
    const request = route.request()
    const url = new URL(request.url())
    const { pathname } = url
    const method = request.method()
    const accounts = [{ ...instagram, musicReady, scopes: commentScope ? instagram.scopes : [] }, facebook]
    if (method !== 'GET') calls.push([method, pathname, request.postDataJSON()])
    if (pathname === '/api/publishing') return route.fulfill({ json: {
      providers: accounts.map(({ provider }) => ({ id: provider, name: provider, configured: true, supportsPublishing: true })),
      accounts, clips: [], posts: [], engagement: commentScope, ...projectAccess
    } })
    if (pathname === '/api/calendar' && method === 'GET') return route.fulfill({ json: { posts: [published, draft], clips: [] } })
    if (pathname === `/api/calendar/${draft.id}`) return route.fulfill({ json: { post: { ...draft, ...request.postDataJSON() } } })
    if (pathname === '/api/publishing/media/preview') return route.fulfill({ json: { url: svg('#667788') } })
    if (pathname === '/api/publishing/best-times') {
      calls.push(['GET', pathname, Object.fromEntries(url.searchParams)])
      return route.fulfill({ json: { times: [{ date: tomorrow, time: '19:00' }, { date: tomorrow, time: '12:00' }] } })
    }
    if (pathname === `/api/publishing/accounts/${instagram.id}/music`) {
      const query = url.searchParams.get('q')
      const tracks = [['1', 'Morning Light', 'Nova'], ['2', 'City Lines', 'Arden'], ['3', 'Blue Hour', 'Mila Rey']]
        .map(([id, title, artist]) => ({ id, title, artist, durationMs: 183000, coverUrl: svg('#aa8877'), previewUrl: `${origin}/synthetic.mp3` }))
      return route.fulfill({ json: { tracks: query ? tracks.filter(({ title }) => title.toLowerCase().includes(query)) : tracks } })
    }
    if (pathname === '/api/publishing/comments') {
      calls.push(['GET', pathname, Object.fromEntries(url.searchParams)])
      return route.fulfill({ json: { threads: commentScope ? threads() : [], failedAccountIds: [] } })
    }
    if (pathname.startsWith(`/api/publishing/accounts/${instagram.id}/comments/`)) {
      if (failNext) { failNext = false; return route.fulfill({ status: 502, json: { error: 'provider_unavailable' } }) }
      if (pathname.endsWith('/replies')) return route.fulfill({ json: { id: 'c9', author: 'synthetic_instagram', text: request.postDataJSON().message, createdAt: ago(0), likes: 0, hidden: false, own: true } })
      return method === 'DELETE' ? route.fulfill({ status: 204 }) : route.fulfill({ json: {} })
    }
    if (pathname === '/api/publishing/connect/facebook') return route.fulfill({ status: 503, json: { error: 'provider_unavailable' } })
    if (pathname === '/api/workspace-agent/runs') return route.fulfill({ json: { runs: [], has_more: false } })
    if (pathname === '/api/workspace-agent/suggestions') return route.fulfill({ json: { suggestions: [], capabilities: [] } })
    assert.equal(method, 'GET', `Unexpected mutation: ${method} ${pathname}`)
    return route.fulfill({ json: {} })
  })
  const prefix = locale === 'en' ? '' : `/${locale}`
  await page.goto(`${origin}${prefix}${path}`, { waitUntil: 'load', timeout: 180000 })
  return { context, page, errors, calls, failNextAction: () => { failNext = true } }
}

async function capture(page, name) {
  await page.waitForTimeout(400)
  await mkdir(new URL('../test-results/', import.meta.url), { recursive: true })
  await page.screenshot({ path: fileURLToPath(new URL(`../test-results/${name}.png`, import.meta.url)) })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 0, `${name} scrolls sideways by ${overflow}px`)
}

const desktop = { width: 1440, height: 1000 }
const phone = { width: 390, height: 844 }

async function openPost(page, post) {
  await page.locator('[data-publishing-workspace]').getByRole('tab', { name: /^All/ }).click()
  await page.locator(`[data-publishing-post="${post.id}"]`).click()
}

try {
  // Statistics in the calendar, and the way from a post to its comments.
  {
    const { context, page, errors, calls } = await openPage({ path: '/dashboard/publish', viewport: desktop })
    await openPost(page, published)
    const preview = page.locator(`[data-post-preview="${published.id}"]`)
    await preview.locator('[data-post-stats]').getByText('12.8K').waitFor()
    await capture(page, 'engagement-calendar')
    await preview.getByRole('button', { name: /status|details|published|view/i }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('[data-post-stats]').getByText('412').waitFor()
    await capture(page, 'engagement-status')
    await dialog.getByRole('link', { name: 'View comments', exact: true }).click()
    await page.locator('[data-comment-thread="p1"]').waitFor()
    assert.deepEqual(calls.at(-1), ['GET', '/api/publishing/comments', { postId: destinationId }])
    assert.deepEqual(errors, [])
    await context.close()
  }

  // Comments: reply, hide, delete, and a refused action that keeps the typed text.
  {
    const { context, page, errors, calls, failNextAction } = await openPage({ path: '/dashboard/publish', viewport: desktop })
    await page.getByRole('link', { name: 'Comments', exact: true }).click()
    const first = page.locator('[data-comment="c1"]')
    await first.waitFor()
    await page.getByRole('heading', { name: /Reconnect @synthetic_facebook/ }).waitFor()
    await first.getByRole('button', { name: 'Reply', exact: true }).click()
    const field = first.getByLabel('Reply to maria.pop', { exact: true })
    await field.fill('Un telefon.')
    await capture(page, 'engagement-comments-light')
    failNextAction()
    await first.getByRole('button', { name: 'Send', exact: true }).click()
    await first.getByRole('alert').waitFor()
    assert.equal(await field.inputValue(), 'Un telefon.')
    await page.getByRole('button', { name: 'Unanswered', exact: true }).click()
    assert.equal(await page.locator('[data-comment="c2"]').count(), 0)
    await page.getByRole('button', { name: 'All', exact: true }).click()
    await first.getByRole('button', { name: 'Send', exact: true }).click()
    await page.locator('[data-comment="c9"]').getByText('Un telefon.').waitFor()
    await first.getByRole('button', { name: 'Hide', exact: true }).first().click()
    await first.getByText('Hidden', { exact: true }).waitFor()
    await page.locator('[data-comment="c3"]').getByRole('button', { name: 'Delete', exact: true }).click()
    await capture(page, 'engagement-comments-delete')
    await page.getByRole('button', { name: 'Delete permanently', exact: true }).click()
    await page.locator('[data-comment="c3"]').waitFor({ state: 'detached' })
    const base = `/api/publishing/accounts/${instagram.id}/comments`
    assert.deepEqual(calls.filter(([method]) => method !== 'GET'), [
      ['POST', `${base}/c1/replies`, { message: 'Un telefon.' }], ['POST', `${base}/c1/replies`, { message: 'Un telefon.' }],
      ['PATCH', `${base}/c1`, { hidden: true }], ['DELETE', `${base}/c3`, null]
    ])
    assert.deepEqual(errors, [])
    await context.close()
  }

  // Recommended times and library music in the composer.
  {
    const { context, page, errors, calls } = await openPage({ path: '/dashboard/publish', viewport: desktop })
    await openPost(page, draft)
    await page.getByRole('button', { name: 'Edit post', exact: true }).click()
    const times = page.getByRole('group', { name: 'Recommended times', exact: true })
    if (!(await times.isVisible().catch(() => false))) await page.getByRole('tab', { name: /^Schedule/ }).first().click()
    await times.getByRole('button', { name: /19:00/ }).click()
    assert.equal(await times.getByRole('button', { name: /19:00/ }).getAttribute('aria-pressed'), 'true')
    await times.scrollIntoViewIfNeeded()
    await capture(page, 'engagement-times')
    assert.deepEqual(calls.find(([, path]) => path.endsWith('best-times'))[2], { accountIds: instagram.id, timeZone: 'Europe/Bucharest' })

    await page.getByRole('button', { name: 'Platform options', exact: true }).click()
    const options = page.locator('[data-platform-options]')
    await options.getByRole('button', { name: 'Music', exact: true }).or(options.getByRole('button', { name: 'Choose a track', exact: true })).first().click()
    const picker = page.getByRole('dialog', { name: 'Music', exact: true })
    await picker.locator('[data-music-track="3"]').waitFor()
    await capture(page, 'engagement-music-picker')
    await picker.getByRole('searchbox').fill('blue')
    await picker.locator('[data-music-track="1"]').waitFor({ state: 'detached' })
    await picker.getByRole('button', { name: /^Blue Hour/ }).click()
    const volume = options.getByRole('slider', { name: 'Video volume', exact: true })
    await volume.press('Home')
    await volume.press('PageUp')
    await capture(page, 'engagement-music-options')
    await options.getByRole('button', { name: 'Done', exact: true }).click()
    await page.getByRole('button', { name: 'Save draft', exact: true }).click()
    await page.getByRole('button', { name: 'New post', exact: true }).first().waitFor()
    const saved = calls.find(([method]) => method === 'PATCH')[2]
    assert.deepEqual(saved.instagram.music, { id: '3', title: 'Blue Hour', artist: 'Mila Rey', volume: 100, videoVolume: 11 })
    assert.deepEqual(errors, [])
    await context.close()
  }

  // Without the Facebook connection the music row asks for it.
  {
    const { context, page, calls } = await openPage({ path: '/dashboard/publish', viewport: desktop, musicReady: false, commentScope: false })
    assert.equal(await page.getByRole('link', { name: 'Comments', exact: true }).count(), 0)
    await openPost(page, draft)
    await page.getByRole('button', { name: 'Edit post', exact: true }).click()
    await page.getByRole('button', { name: 'Platform options', exact: true }).click()
    await page.locator('[data-platform-options]').getByText('Connect music', { exact: true }).click()
    await page.waitForTimeout(500)
    const [, , body] = calls.find(([, path]) => path.endsWith('/connect/facebook'))
    assert.equal(body.purpose, 'instagram_music')
    assert.equal(body.projectId, projectId)
    await context.close()
  }

  // The narrowest phones keep every publish control on screen.
  {
    const { context, page } = await openPage({ path: '/dashboard/publish', viewport: { width: 360, height: 740 }, locale: 'ro', touch: true })
    await page.getByRole('link', { name: 'Comentarii', exact: true }).waitFor()
    await capture(page, 'engagement-phone-narrow')
    await context.close()
  }

  // Phone, in Romanian, light and dark.
  for (const colorScheme of ['light', 'dark']) {
    const { context, page, errors } = await openPage({ path: '/dashboard/publish', viewport: phone, colorScheme, locale: 'ro', touch: true })
    await page.getByRole('link', { name: 'Comentarii', exact: true }).waitFor()
    await capture(page, `engagement-phone-publish-${colorScheme}`)
    await page.getByRole('link', { name: 'Comentarii', exact: true }).click()
    await page.locator('[data-comment="c1"]').waitFor()
    await capture(page, `engagement-phone-comments-${colorScheme}`)
    assert.deepEqual(errors, [])
    await context.close()
  }
  console.log('Post engagement verified')
} finally {
  await browser.close()
}
