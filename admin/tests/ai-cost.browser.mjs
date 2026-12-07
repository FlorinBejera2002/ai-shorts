import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCostFixture } from './ai-cost-fixture.mjs'

if (!process.env.PLAYWRIGHT_MODULE) throw new Error('Set PLAYWRIGHT_MODULE to the Playwright entry point')
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
const adminDirectory = fileURLToPath(new URL('..', import.meta.url))
const screenshots = fileURLToPath(new URL('../../frontend/test-results/ai-cost/', import.meta.url))
const origin = 'http://127.0.0.1:3216'
const mock = createServer(createCostFixture())
let vite
let browser
let restoreComponent

try {
  await new Promise((resolve, reject) => {
    mock.once('error', reject)
    mock.listen(0, '127.0.0.1', resolve)
  })
  const apiTarget = `http://127.0.0.1:${mock.address().port}`
  const viteArguments = ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '3216', '--strictPort']
  vite = spawn(process.execPath, viteArguments, {
    cwd: adminDirectory, env: { ...process.env, VITE_DEV_API_TARGET: apiTarget }, stdio: ['ignore', 'pipe', 'pipe']
  })
  let output = ''
  vite.stdout.on('data', (data) => { output += data })
  vite.stderr.on('data', (data) => { output += data })
  for (let attempt = 0; ; attempt++) {
    if (vite.exitCode !== null || attempt === 80) throw new Error(`Admin did not start. ${output}`)
    try { await fetch(origin, { signal: AbortSignal.timeout(1000) }); break }
    catch { await new Promise((resolve) => setTimeout(resolve, 125)) }
  }
  await mkdir(screenshots, { recursive: true })
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--disable-background-networking']
  })
  const memberPage = await browser.newPage()
  await memberPage.route('**/v1/auth/refresh', (route) => route.fulfill({ json: {
    access_token: 'fixture-only',
    user: { id: 'synthetic-member', email: 'member@example.test', name: null, access_role: 'member' }
  } }))
  await memberPage.route('**/v1/auth/logout', (route) => route.fulfill({ status: 204 }))
  await memberPage.goto(`${origin}/dashboard`)
  await memberPage.getByRole('alert').getByText('Contul nu are acces la consola administrativă').waitFor()
  assert.equal(await memberPage.getByRole('button', { name: 'Costuri AI', exact: true }).count(), 0)
  await memberPage.close()
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(origin)
  await page.getByRole('heading', { name: 'Platform overview' }).waitFor()
  await page.evaluate(() => {
    window.fixtureLayout = ['.app-shell', '.sidebar', '.topbar'].map((selector) => document.querySelector(selector))
  })
  await page.getByRole('button', { name: 'Costuri AI', exact: true }).click()
  await page.getByLabel('Luna (UTC)').selectOption('2026-12')
  await page.getByText('studio.nord@example.test', { exact: true }).waitFor()
  assert.equal(await page.getByRole('heading', { name: 'Costuri AI', exact: true }).count(), 1)
  await page.screenshot({ path: `${screenshots}/01-costuri-utilizatori.png`, animations: 'disabled', fullPage: true })
  const tabList = page.getByRole('tablist', { name: 'Rapoarte costuri AI' })
  const highlight = tabList.locator('.animated-tabs-highlight')
  assert.equal(await highlight.getAttribute('aria-hidden'), 'true')
  await highlight.evaluate((layer) => {
    layer.addEventListener('transitionrun', (event) => {
      if (event.propertyName === 'clip-path') layer.dataset.motionObserved = 'true'
    })
  })

  const checkShell = async () => assert.equal(await page.evaluate(() =>
    ['.app-shell', '.sidebar', '.topbar'].every((selector, index) => document.querySelector(selector) === window.fixtureLayout[index])), true)
  await checkShell()
  const search = page.getByRole('textbox', { name: 'Caută utilizatori după nume sau email' })
  await search.fill('Atelier')
  await page.getByText('atelier.video@example.test', { exact: true }).waitFor()
  assert.equal(await page.getByText('studio.nord@example.test', { exact: true }).count(), 0)
  if (process.env.VERIFY_ADMIN_FAST_REFRESH === '1') {
    const component = fileURLToPath(new URL('../src/ai-cost/cost-users.tsx', import.meta.url))
    const original = await readFile(component, 'utf8')
    restoreComponent = () => writeFile(component, original, 'utf8')
    await writeFile(component, original.replace('Caută utilizatori după nume sau email', 'Caută utilizatori – verificare HMR'))
    const refreshed = page.getByRole('textbox', { name: 'Caută utilizatori – verificare HMR' })
    await refreshed.waitFor()
    assert.equal(await refreshed.inputValue(), 'Atelier')
    await checkShell()
    await restoreComponent()
    restoreComponent = undefined
    await search.waitFor()
  }
  await page.getByRole('tab', { name: 'Apeluri', exact: true }).click()
  await page.getByText('HTTP 503', { exact: true }).waitFor()
  await page.locator('.animated-tabs-highlight[data-motion-observed=true]').waitFor()
  await page.goBack()
  assert.equal(await search.inputValue(), 'Atelier', 'Changing tabs preserves the user search')
  await page.getByRole('tab', { name: 'Utilizatori', exact: true }).press('ArrowRight')
  await page.getByRole('tab', { name: 'Clipuri', exact: true, selected: true }).waitFor()
  assert.match(page.url(), /#costuri-ai\/clipuri$/)
  assert.equal(await highlight.evaluate((layer) => getComputedStyle(layer).transitionDuration), '0s',
    'Keyboard navigation puts the highlight on the focused tab immediately')
  await page.goBack()
  await page.getByRole('tabpanel', { name: 'Utilizatori' }).getByText('atelier.video@example.test', { exact: true }).waitFor()
  await search.clear()
  await page.getByLabel('Luna (UTC)').selectOption('2026-11')
  await page.getByText('Nu există costuri pe utilizator pentru luna selectată').waitFor()
  await page.getByLabel('Luna (UTC)').selectOption('2026-12')

  await page.getByRole('tab', { name: 'Clipuri', exact: true }).click()
  await page.getByText('Cum alegi primul cadru', { exact: true }).waitFor()
  assert.match(page.url(), /#costuri-ai\/clipuri$/)
  await page.screenshot({ path: `${screenshots}/02-clipuri.png`, animations: 'disabled', fullPage: true })

  await page.getByRole('tab', { name: 'Apeluri', exact: true }).click()
  await page.getByText('HTTP 503', { exact: true }).waitFor()
  assert.match(page.url(), /#costuri-ai\/apeluri$/)
  await page.screenshot({ path: `${screenshots}/03-apeluri.png`, animations: 'disabled', fullPage: true })
  const firstDetails = page.getByRole('button', { name: 'Detalii apel elevenlabs/scribe-v2' })
  await firstDetails.click()
  const detail = page.getByRole('dialog', { name: 'Detalii apel' })
  await detail.getByText('demo_openrouter_1', { exact: true }).waitFor()
  await detail.getByText('Durată audio (secunde)', { exact: true }).waitFor()
  await page.screenshot({ path: `${screenshots}/04-detalii-apel.png`, animations: 'disabled' })
  await page.goBack()
  await detail.waitFor({ state: 'hidden' })
  await page.goForward()
  await page.getByRole('tab', { name: 'Apeluri', exact: true, selected: true }).waitFor()
  assert.equal(await detail.count(), 0, 'Browser history closes call details when leaving the tab')
  const filter = page.getByRole('combobox', { name: 'Furnizor' })
  await filter.selectOption('gemini')
  await page.getByText('Estimat', { exact: true }).first().waitFor()
  assert.equal(await page.getByText('elevenlabs/scribe-v2', { exact: true }).count(), 0)
  await page.getByRole('tab', { name: 'Clipuri', exact: true }).click()
  await page.getByRole('tab', { name: 'Apeluri', exact: true }).click()
  assert.equal(await filter.inputValue(), 'gemini')
  await checkShell()

  await page.getByRole('tab', { name: 'Reconciliere', exact: true }).click()
  assert.match(page.url(), /#costuri-ai\/reconciliere$/)
  await page.getByText('Fără total facturat', { exact: true }).waitFor()
  const actionRows = await page.locator('.ai-cost-actions').evaluateAll((rows) => rows.map((row) => ({
    bottom: row.lastElementChild.getBoundingClientRect().bottom,
    endGap: row.getBoundingClientRect().right - row.lastElementChild.getBoundingClientRect().right
  })))
  assert.equal(actionRows.length, 2)
  assert.ok(Math.abs(actionRows[0].bottom - actionRows[1].bottom) < 1)
  assert.ok(actionRows.every(({ endGap }) => Math.abs(endGap) < 1))
  await tabList.screenshot({ path: `${screenshots}/09-comutator.png`, animations: 'disabled' })
  await page.screenshot({ path: `${screenshots}/05-reconciliere.png`, animations: 'disabled', fullPage: true })
  await page.getByRole('button', { name: 'Adaugă totalul' }).click()
  const billing = page.getByRole('dialog', { name: 'Total facturat' })
  await billing.getByLabel('Total din raport (USD)').fill('34,81')
  await billing.getByLabel('Referința raportului').fill('Cloud Billing · decembrie 2026')
  await page.screenshot({ path: `${screenshots}/06-total-facturat.png`, animations: 'disabled' })
  await page.route('**/api/admin/ai-cost/billing', (route) => route.fulfill({ status: 503, json: { error: 'Fixture indisponibilă' } }), { times: 1 })
  await billing.getByRole('button', { name: 'Salvează totalul' }).click()
  await billing.getByRole('alert').getByText('Totalul nu a putut fi salvat. Încearcă din nou.').waitFor()
  assert.equal(await billing.getByLabel('Total din raport (USD)').inputValue(), '34,81')
  assert.equal(await billing.getByLabel('Referința raportului').inputValue(), 'Cloud Billing · decembrie 2026')
  let releaseBilling
  const pendingBilling = new Promise((resolve) => { releaseBilling = resolve })
  await page.route('**/api/admin/ai-cost/billing', async (route) => {
    await pendingBilling
    await route.continue()
  }, { times: 1 })
  try {
    await billing.getByRole('button', { name: 'Salvează totalul' }).click()
    await billing.getByRole('button', { name: 'Se salvează…' }).waitFor()
    assert.equal(await billing.getByRole('button', { name: 'Închide' }).isDisabled(), true)
    await page.keyboard.press('Escape')
    assert.equal(await billing.isVisible(), true, 'A pending save keeps the statement open')
  } finally {
    releaseBilling()
  }
  await page.getByText('Totalul facturat a fost salvat.', { exact: true }).waitFor()
  await page.getByText(/0,28\s*\$/).waitFor()
  await page.getByRole('button', { name: 'Verifică apelurile' }).click()
  await page.getByText('Apeluri verificate: 1. Costuri recuperate: 1.', { exact: true }).waitFor()
  await checkShell()
  await page.getByRole('button', { name: 'Audit', exact: true }).click()
  await page.getByText('Total facturat AI salvat', { exact: true }).waitFor()
  await page.screenshot({ path: `${screenshots}/07-audit.png`, animations: 'disabled', fullPage: true })
  await checkShell()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  await mobile.goto(`${origin}/#costuri-ai`)
  await mobile.getByLabel('Luna (UTC)').selectOption('2026-12')
  await mobile.getByText('Studio Nord', { exact: true }).waitFor()
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth === 390 && window.innerWidth === 390), true)
  const lastMetric = await mobile.getByText('Apeluri fără cost cunoscut', { exact: true }).boundingBox()
  assert.ok(lastMetric && lastMetric.x + lastMetric.width <= 390)
  const costCell = await mobile.getByRole('row').filter({ hasText: 'Studio Nord' }).getByText(/0,6243/).boundingBox()
  assert.ok(costCell && costCell.x + costCell.width <= 390)
  await mobile.getByRole('row').filter({ hasText: 'Studio Nord' }).getByText('Apeluri 82 · Clipuri 37').waitFor()
  await mobile.screenshot({ path: `${screenshots}/08-mobil.png`, animations: 'disabled' })
  await mobile.getByRole('tab', { name: 'Clipuri', exact: true }).tap()
  const firstClip = mobile.getByRole('row').filter({ hasText: 'Cum alegi primul cadru' })
  await firstClip.getByText('studio.nord@example.test', { exact: true }).filter({ visible: true }).waitFor()
  await firstClip.locator('time:visible').waitFor()
  await mobile.screenshot({ path: `${screenshots}/10-clipuri-mobil.png`, animations: 'disabled' })
  await mobile.setViewportSize({ width: 320, height: 720 })
  await mobile.getByRole('tab', { name: 'Reconciliere', exact: true }).tap()
  await mobile.getByRole('heading', { name: 'Gemini', exact: true }).waitFor()
  const mobileHighlight = await mobile.locator('.animated-tabs-highlight').evaluate((layer) => {
    const active = layer.parentElement.querySelector('[aria-selected=true]').getBoundingClientRect()
    const bounds = layer.getBoundingClientRect()
    const [, end, start] = /inset\(0px ([\d.]+)px 0px ([\d.]+)px/.exec(layer.style.clipPath) ?? []
    return {
      moving: layer.getAnimations().length,
      leftGap: Number(start) - (active.left - bounds.left),
      rightGap: Number(end) - (bounds.right - active.right)
    }
  })
  assert.equal(mobileHighlight.moving, 0)
  assert.ok(Math.abs(mobileHighlight.leftGap) < 1 && Math.abs(mobileHighlight.rightGap) < 1,
    `The highlight aligns with the active tab at 320px (${JSON.stringify(mobileHighlight)})`)
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth === 320), true)
  assert.deepEqual(errors, [])
  console.log('Verified tab animation, history, keyboard navigation, state preservation, reduced motion and mounted navigation. Cost and reconciliation checks passed.')
} finally {
  if (restoreComponent) await restoreComponent()
  await browser?.close()
  vite?.kill()
  if (mock.listening) await new Promise((resolve) => mock.close(resolve))
}
