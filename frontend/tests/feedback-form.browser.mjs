import assert from 'node:assert/strict'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { restoreSourceTimes } from './source-probe-helpers.mjs'

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
const origin = process.env.FRONTEND_ORIGIN || 'http://localhost:3001'
assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const user = {
  id: '00000000-0000-4000-8000-000000003001',
  email: 'feedback-fixture@example.invalid', name: 'Feedback fixture',
  credits: 1000, plan: 'free', access_role: 'member'
}
const report = []

async function verifyRefresh(page, input) {
  const file = new URL('../src/components/feedback/feedback-submit.tsx', import.meta.url)
  const metadata = await stat(file, { bigint: true })
  const original = await readFile(file, 'utf8')
  const probe = original.replace('<button\n', '<button data-feedback-refresh-probe="updated"\n')
  assert.notEqual(probe, original)
  const value = await input.inputValue()
  await page.evaluate(() => {
    window.feedbackShell = document.querySelector('#dashboard-shell')
    window.feedbackForm = document.querySelector('[data-feedback-form]')
  })
  try {
    await writeFile(file, probe)
    await page.locator('[data-feedback-refresh-probe]').waitFor({ timeout: 60000 })
    assert.equal(await input.inputValue(), value)
    assert.equal(await page.evaluate(() =>
      window.feedbackShell === document.querySelector('#dashboard-shell') &&
      window.feedbackForm === document.querySelector('[data-feedback-form]')
    ), true, 'Feedback draft and mounted shell survive a button-only update')
  } finally {
    assert.equal(await readFile(file, 'utf8'), probe, 'Preserve concurrent source changes')
    await writeFile(file, original)
    await page.locator('[data-feedback-refresh-probe]').waitFor({ state: 'detached', timeout: 60000 })
    await restoreSourceTimes(file, metadata)
  }
}

try {
  for (const [locale, width, theme] of [['en', 1280, 'light'], ['ro', 390, 'dark'], ['es', 390, 'light']]) {
    const messages = JSON.parse(await readFile(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).feedback
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const sent = [], errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(theme => {
      localStorage.clear()
      sessionStorage.clear()
      localStorage.setItem('theme', theme)
    }, theme)
    await page.route('**/v1/**', route => route.fulfill({ json: { access_token: 'synthetic-token', user } }))
    await page.route('**/api/**', route => {
      const request = route.request(), path = new URL(request.url()).pathname
      if (request.method() === 'POST' && path === '/api/feedback') {
        sent.push(request.postDataJSON())
        return route.fulfill({ status: 201, json: { id: 1 } })
      }
      assert.equal(request.method(), 'GET', 'Only fixture feedback may mutate')
      const responses = {
        '/api/feedback': { items: [] },
        '/api/user/credits': { credits: 1000 },
        '/api/user/settings': { preferences: { locale, theme, timezone: 'UTC' } },
        '/api/workspace-agent/runs': { runs: [], has_more: false },
        '/api/workspace-agent/suggestions': { suggestions: [], capabilities: [] }
      }
      return route.fulfill({ json: responses[path] || {} })
    })
    try {
      await page.goto(`${origin}/${locale === 'en' ? '' : `${locale}/`}dashboard/feedback`, { waitUntil: 'domcontentloaded', timeout: 180000 })
      const form = page.locator('[data-feedback-form]')
      const send = form.getByRole('button', { name: messages.send, exact: true })
      await send.waitFor({ timeout: 60000 })
      await send.press('Enter')
      try {
        await page.getByRole('alert').filter({ hasText: messages.missingCategory }).first().waitFor()
      } catch (error) {
        console.error('Feedback validation state', {
          locale,
          alerts: await page.locator('[role="alert"], [role="tooltip"]').allTextContents(),
          form: await form.innerText()
        })
        throw error
      }
      assert.equal(sent.length, 0, 'Incomplete feedback never reaches the API')
      await form.getByRole('radio', { name: messages.categories.clips, exact: true }).click()
      const input = form.getByRole('textbox')
      await input.fill('Synthetic feedback fixture')
      assert.equal(await send.getAttribute('aria-disabled'), null)
      if (locale === 'en' && process.env.RUN_FAST_REFRESH === '1') await verifyRefresh(page, input)
      await send.click()
      await page.locator('[data-feedback-sent]').waitFor()
      assert.equal(sent.length, 1)
      assert.equal(sent[0].category, 'clips')
      assert.equal(sent[0].message, 'Synthetic feedback fixture')
      assert.deepEqual(errors, [])
      report.push({ locale, width, validation: true, submission: true })
    } finally { await page.close() }
  }
  console.log(JSON.stringify({ suite: 'feedback-form', passed: true, checks: report }, null, 2))
} finally { await browser.close() }
