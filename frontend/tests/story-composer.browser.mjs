import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { projectAccess, projectId } from './publishing-project-fixture.mjs'

// Every account, post and API response is synthetic. Start Vite separately.
if (!process.env.PLAYWRIGHT_MODULE)
  throw new Error('Set PLAYWRIGHT_MODULE to the installed Playwright entry point')

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
const origin = process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: 'chrome', headless: true })

const user = {
  id: '00000000-0000-4000-8000-000000000021', email: 'story-composer@example.invalid', name: 'Story Composer Test',
  plan: 'pro', credits: 100, access_role: 'member'
}
const accounts = ['instagram', 'facebook', 'tiktok'].map((provider, index) => ({
  id: `00000000-0000-4000-8000-00000000003${index}`, provider, name: `Synthetic ${provider}`,
  username: `synthetic_${provider}`, projectId, status: 'connected', scopes: []
}))
const now = new Date()
now.setUTCHours(12, 0, 0, 0)
const photo = {
  type: 'image', reference: `publishing/${user.id}/photo.png`, name: 'photo.png',
  altText: 'Feed only', crop: { aspectRatio: '1:1', x: 0.5, y: 0.5, zoom: 1 }
}
const postId = '00000000-0000-4000-8000-000000000022'
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#667"/><circle cx="540" cy="960" r="300" fill="#dde"/></svg>'
const preview = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

async function openWorkspace({ viewport, colorScheme, touch = false, media = [photo] }) {
  const context = await browser.newContext({
    viewport, colorScheme, hasTouch: touch, isMobile: touch, timezoneId: 'Europe/Bucharest', reducedMotion: 'reduce'
  })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  const updates = []
  page.on('pageerror', error => errors.push(error.message))
  let post = {
    id: postId, title: 'Synthetic story', caption: 'Text typed for a post', notes: null,
    platforms: ['instagram'], accountIds: [accounts[0].id], status: 'draft', publishingDestinations: [],
    scheduledAt: now.toISOString(), createdAt: now.toISOString(), updatedAt: now.toISOString(),
    clip: null, media, instagram: { commentEnabled: true, shareToFeed: true }
  }
  await page.addInitScript(() => {
    window.sharedFiles = []
    navigator.canShare = () => true
    navigator.share = async data => { window.sharedFiles.push(...data.files.map(file => [file.name, file.type, file.size > 0])) }
  })
  await page.addInitScript(theme => localStorage.setItem('theme', theme), colorScheme)
  await page.route('**/v1/**', route => route.fulfill({ json: { access_token: 'synthetic-token', user } }))
  await page.route('**/api/**', route => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (pathname === '/api/publishing') return route.fulfill({ json: {
      providers: accounts.map(({ provider }) => ({ id: provider, name: provider, configured: true, supportsPublishing: true })),
      accounts, clips: [], posts: [], ...projectAccess
    } })
    if (pathname === '/api/calendar' && request.method() === 'GET') return route.fulfill({ json: { posts: [post], clips: [] } })
    if (pathname === `/api/calendar/${postId}` && request.method() === 'PATCH') {
      const body = request.postDataJSON()
      updates.push(body)
      post = { ...post, ...body }
      return route.fulfill({ json: { post } })
    }
    if (pathname === '/api/publishing/media/preview') return route.fulfill({ json: { url: preview } })
    if (pathname === '/api/publishing/media/story') return route.fulfill({ json: { url: `${origin}/media/publish/photo.jpg` } })
    if (pathname === '/api/workspace-agent/runs') return route.fulfill({ json: { runs: [], has_more: false } })
    if (pathname === '/api/workspace-agent/suggestions') return route.fulfill({ json: { suggestions: [], capabilities: [] } })
    assert.equal(request.method(), 'GET', `Unexpected mutation: ${request.method()} ${pathname}`)
    return route.fulfill({ json: {} })
  })
  await page.route('**/media/publish/photo.jpg', route => route.fulfill({ contentType: 'image/jpeg', body: 'synthetic' }))
  await page.goto(`${origin}/dashboard/publish`, { waitUntil: 'load', timeout: 180000 })
  await page.locator('[data-publishing-workspace]').getByRole('tab', { name: /^All/ }).click()
  await page.locator(`[data-publishing-post="${postId}"]`).click()
  await page.getByRole('button', { name: 'Edit post', exact: true }).click()
  return { context, page, errors, updates }
}

async function capture(page, name) {
  await mkdir(new URL('../test-results/', import.meta.url), { recursive: true })
  await page.screenshot({ path: fileURLToPath(new URL(`../test-results/${name}.png`, import.meta.url)), fullPage: true })
}

const desktop = { width: 1440, height: 1000 }
const phone = { width: 390, height: 844 }

try {
  // Desktop: choose Story, add a mention, save, then find the story again in the calendar.
  {
    const { context, page, errors, updates } = await openWorkspace({ viewport: desktop, colorScheme: 'light' })
    const caption = page.getByLabel('Post text', { exact: true })
    await caption.waitFor()
    await capture(page, 'story-desktop-post')
    await page.getByRole('tab', { name: 'Story', exact: true }).click()
    await caption.waitFor({ state: 'detached' })
    await page.locator('[data-composer-preview] [data-story]').waitFor()
    assert.equal(await page.getByRole('button', { name: 'Add music in Instagram' }).count(), 0, 'Computers cannot share to Instagram')
    await page.waitForTimeout(400)
    await capture(page, 'story-desktop-light')

    await page.getByRole('button', { name: 'Platform options', exact: true }).click()
    const options = page.locator('[data-platform-options]')
    await options.getByLabel('Mentions', { exact: true }).fill('@alice, bob.b')
    assert.equal(await options.getByLabel('Collaborators', { exact: true }).count(), 0)
    await page.waitForTimeout(400)
    await capture(page, 'story-desktop-options')
    await options.getByRole('button', { name: 'Done', exact: true }).click()

    // TikTok keeps its own post, so its text returns.
    await page.locator('[data-composer-account][data-provider="tiktok"]').click()
    await caption.waitFor()
    await page.locator('[data-composer-account][data-provider="tiktok"]').click()
    // Adding Facebook keeps the story, and a photo story has no Facebook options.
    await page.locator('[data-composer-account][data-provider="facebook"]').click()
    await caption.waitFor({ state: 'detached' })

    await page.getByRole('button', { name: 'Save draft', exact: true }).click()
    await page.getByRole('button', { name: 'New post', exact: true }).first().waitFor()
    assert.deepEqual(updates[0].instagram, { format: 'story', mentions: ['alice', 'bob.b'] })
    assert.deepEqual(updates[0].facebook, { format: 'story' })
    assert.equal(updates[0].caption, null)
    await page.locator('[data-publishing-workspace]').getByRole('tab', { name: /^All/ }).click()
    const row = page.locator(`[data-publishing-post="${postId}"]`)
    await row.getByText('Story', { exact: true }).waitFor()
    await row.click()
    await page.locator(`[data-post-preview="${postId}"]`).getByText('Story', { exact: true }).waitFor()
    await page.waitForTimeout(400)
    await capture(page, 'story-desktop-calendar')
    assert.deepEqual(errors, [])
    await context.close()
  }

  // Two photos cannot be a story.
  {
    const { context, page, updates } = await openWorkspace({
      viewport: desktop, colorScheme: 'dark', media: [photo, { ...photo, reference: `${photo.reference}-2.png`, name: 'second.png' }]
    })
    await page.getByRole('tab', { name: 'Story', exact: true }).click()
    await page.getByRole('tab', { name: 'Publish now', exact: true }).click()
    await page.getByRole('button', { name: 'Publish now', exact: true }).click()
    await page.getByText('A story uses one photo or one 3-60 second video', { exact: false }).waitFor()
    assert.equal(updates.length, 0)
    await capture(page, 'story-desktop-dark')
    await context.close()
  }

  // Phone: the story can be handed to Instagram, where its music library is available.
  for (const colorScheme of ['light', 'dark']) {
    const { context, page, errors, updates } = await openWorkspace({ viewport: phone, colorScheme, touch: true })
    await page.getByRole('tab', { name: 'Story', exact: true }).click()
    const music = page.getByRole('button', { name: 'Add music in Instagram', exact: true })
    await music.waitFor()
    await page.waitForTimeout(400)
    await capture(page, `story-phone-${colorScheme}`)
    await music.click()
    await page.getByRole('button', { name: 'Open Instagram', exact: true }).waitFor()
    assert.deepEqual(await page.evaluate(() => window.sharedFiles), [['story.jpg', 'image/jpeg', true]])
    assert.equal(updates.length, 0, 'Sharing must not change the post')
    await page.getByRole('button', { name: 'Expand preview', exact: true }).click()
    await page.getByRole('dialog').locator('[data-story]').waitFor()
    await page.waitForTimeout(400)
    if (colorScheme === 'light') await page.screenshot({ path: fileURLToPath(new URL('../test-results/story-phone-expanded.png', import.meta.url)) })
    assert.deepEqual(errors, [])
    await context.close()
  }
  console.log('Story composer verified')
} finally {
  await browser.close()
}
