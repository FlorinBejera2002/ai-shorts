// Start local Vite first. Every API call is synthetic: nothing is uploaded, no
// database is read and no edit is generated.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { libraryRecords } from './fixtures/scripts-workspace.mjs'
import { projectAccess } from './publishing-project-fixture.mjs'

assert.ok(process.env.PLAYWRIGHT_MODULE, 'Set PLAYWRIGHT_MODULE to installed Playwright entry point')
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
const origin = process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:5173'
assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname), 'Use a local Vite server')
const output = new URL('../test-results/filming-day/', import.meta.url)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: (process.env.PLAYWRIGHT_CHANNEL ?? 'chrome') || undefined })
const runtimeErrors = []
const limits = {
  max_files: 0, max_file_bytes: 2 ** 31, max_total_bytes: 2 ** 33, max_source_seconds: 900, max_total_seconds: 3600
}
const user = {
  id: '00000000-0000-4000-8000-000000004299', name: 'Alex Morgan',
  email: 'filming-day@example.invalid', credits: 1000, plan: 'pro', access_role: 'member'
}

async function fixture({ phone = true, dark = false, noWebGL = false } = {}) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    hasTouch: phone, isMobile: phone, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce'
  })
  // Without WebGL the coach cannot create its 3D context, so it must draw its 2D plan.
  if (noWebGL) {
    await context.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...options) {
        return /webgl/.test(type) ? null : getContext.call(this, type, ...options)
      }
    })
  }
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.setDefaultNavigationTimeout(120000)
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  page.on('console', (message) => {
    // The 3D library reports the missing context it is meant to hit in the no-WebGL scenarios.
    if (noWebGL && message.text().includes('Error creating WebGL context')) return
    if (message.type() === 'error' && !/^Failed to load resource:/.test(message.text()))
      runtimeErrors.push(message.text())
  })
  const scripts = structuredClone(libraryRecords()).slice(0, 2)
  const projects = [], calls = { create: [], assets: [], patch: [] }
  let failUploads = 0, gate
  await context.route('**/v1/**', (route) =>
    route.fulfill({ json: { access_token: 'synthetic-token', user } }))
  await context.route('**/api/**', async (route) => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname, method = request.method()
    const script = scripts.find((item) => path === `/api/scripts/items/${item.id}`)
    if (script) return route.fulfill({ json: { script } })
    if (path === '/api/scripts/items') return route.fulfill({ json: { scripts } })
    if (path === '/api/upload/authorize')
      return route.fulfill({ json: { uploadUrl: `${origin}/api/synthetic-upload`, token: 'synthetic-upload' } })
    if (path === '/api/synthetic-upload') {
      if (gate) await gate.promise
      if (failUploads > 0) {
        failUploads -= 1
        return route.fulfill({ status: 500, json: { detail: 'Synthetic upload failure' } })
      }
      return route.fulfill({ json: { file_path: `uploads/${crypto.randomUUID()}.mp4` } })
    }
    if (path === '/api/stories' && method === 'GET') {
      const scriptId = url.searchParams.get('script_id')
      return route.fulfill({ json: { stories: projects.filter((item) => !scriptId || item.script_id === scriptId), limits } })
    }
    if (path === '/api/stories' && method === 'POST') {
      const body = request.postDataJSON()
      calls.create.push(body)
      const project = {
        id: body.id, script_id: body.script_id, script_version: 1, options: body.options, status: 'draft',
        current_version: 0, assets: [], versions: [], attempts: [], limits
      }
      projects.unshift(project)
      return route.fulfill({ status: 201, json: project })
    }
    const project = projects.find((item) => path.startsWith(`/api/stories/${item.id}`))
    if (project && path.endsWith('/assets')) {
      const body = request.postDataJSON()
      calls.assets.push(body)
      project.assets = [
        ...project.assets.filter((asset) => asset.scene_id !== body.scene_id),
        { id: body.id, name: body.name, scene_id: body.scene_id, order: body.order, size: 10, duration: 4, role: 'auto', include: 'auto' }
      ]
      return route.fulfill({ status: 201, json: project })
    }
    if (project && method === 'PATCH') {
      calls.patch.push(request.postDataJSON())
      return route.fulfill({ json: project })
    }
    if (project) return route.fulfill({ json: project })
    const responses = {
      '/api/projects': { projects: [] },
      '/api/publishing': { providers: [], accounts: [], clips: [], posts: [], ...projectAccess },
      '/api/calendar': { posts: [], clips: [] },
      '/api/workspace-agent/runs': { runs: [], has_more: false },
      '/api/workspace-agent/suggestions': { suggestions: [], capabilities: [] }
    }
    return route.fulfill({ json: responses[path] || {} })
  })
  return {
    page, context, scripts, projects, calls,
    failUploads: (count) => { failUploads = count },
    holdUploads() { let release; const promise = new Promise((done) => { release = done }); gate = { promise, release } },
    releaseUploads() { gate?.release(); gate = undefined },
    open: (ids, locale = '') => page.goto(
      `${origin}${locale}/dashboard/script-generator/film?scripts=${ids.join(',')}`, { waitUntil: 'networkidle' }),
    choose: (name) => page.locator('[data-filming-file]').setInputFiles({
      name, mimeType: 'video/mp4', buffer: Buffer.from(`synthetic ${name}`)
    }),
    status: (value) => page.locator(`footer [data-filming-status="${value}"]`).waitFor(),
    async shot(name) {
      await page.waitForFunction(() => [...document.querySelectorAll('[data-studio]')].every((view) =>
        view.dataset.studio === 'ready' || view.querySelector('[data-studio-plan]')))
      const width = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
      assert.ok(width[0] <= width[1] + 1, `${name}: horizontal overflow ${width}`)
      await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, output)) })
    }
  }
}

async function filmOneScriptOnAPhone() {
  const f = await fixture()
  const [script] = f.scripts
  script.snapshot.setup = { ...script.snapshot.setup, place: 'public' }
  script.snapshot.equipment_suggestions = ['Lavalier mic', ' lavalier MIC ']
  script.snapshot.filming_tips = ['Film facing the window']
  await f.open([script.id], '/ro')
  await f.page.locator('[data-filming-start]').waitFor()
  assert.equal(await f.page.locator('[data-filming-take]').count(), 3)
  assert.equal(f.calls.create.length, 0, 'Opening the day creates nothing')
  // Gear, the public place and the script's own tips, each listed once.
  const checklist = f.page.locator('[data-filming-checklist]')
  assert.deepEqual(
    await checklist.locator('[data-checklist-section]').evaluateAll((groups) => groups.map((group) => group.dataset.checklistSection)),
    ['gear', 'place', 'tips']
  )
  assert.equal(await checklist.locator('input[type="checkbox"]').count(), 10)
  await checklist.getByLabel('Permisiunea locului').check()
  await checklist.getByText('1 din 10').waitFor()
  await f.page.reload()
  assert.equal(await f.page.locator('[data-filming-checklist]').getByLabel('Permisiunea locului').isChecked(), true, 'Ticks survive a reload')
  // A script without a filming plan keeps the page it had: no day plan and no finish action.
  assert.equal(await f.page.locator('[data-filming-plan], [data-filming-finish], [data-filming-releases]').count(), 0)
  await f.shot('phone-overview')

  await f.page.locator('[data-filming-start]').click()
  await f.page.locator('[data-filming-scene]').waitFor()
  assert.equal(await f.page.locator('[data-filming-camera]').count(), 1, 'A phone offers its own camera')
  assert.equal(await f.page.locator('footer input[capture]').getAttribute('capture'), 'environment')
  await f.shot('phone-scene')

  f.failUploads(1)
  await f.choose('first.mp4')
  await f.status('failed')
  await f.shot('phone-failed')
  await f.page.getByRole('button', { name: 'Reîncearcă', exact: true }).click()
  await f.status('done')
  assert.equal(f.calls.create.length, 1)
  assert.equal(f.calls.create[0].script_id, script.id)
  assert.equal(f.calls.create[0].options.aspect_ratio, '9:16')
  await f.shot('phone-filmed')

  // The next scene opens while the previous upload keeps going.
  await f.page.locator('[data-filming-next]').click()
  await f.page.locator('footer [data-filming-status]').waitFor({ state: 'detached' })
  f.holdUploads()
  await f.choose('second.mp4')
  await f.status('uploading')
  await f.page.locator('[data-filming-next]').click()
  await f.page.locator('footer [data-filming-status]').waitFor({ state: 'detached' })
  f.releaseUploads()
  await f.choose('third.mp4')
  await f.status('done')
  await f.page.locator('[data-filming-next]').click()
  const edit = f.page.locator('[data-filming-edit]')
  await edit.waitFor()
  await f.page.locator('[data-filming-edit]:enabled').waitFor()
  assert.equal(f.calls.create.length, 1, 'One project collects every scene')
  assert.deepEqual(new Set(f.calls.assets.map((asset) => asset.scene_id)), new Set(['scene-1', 'scene-2', 'scene-3']))
  for (const asset of f.calls.assets) assert.equal(asset.scene_id, `scene-${asset.order + 1}`)
  assert.equal(await f.page.locator('[data-filming-start]').count(), 0)
  await f.shot('phone-complete')

  // A new video replaces the old one, also after the page was closed.
  await f.page.reload({ waitUntil: 'networkidle' })
  await f.page.locator('[data-filming-take]').first().click()
  await f.status('done')
  await f.choose('first-again.mp4')
  await f.status('done')
  assert.equal(f.projects[0].assets.length, 3)
  await f.page.goBack()
  await f.page.locator('[data-filming-edit]:enabled').click()
  await f.page.waitForURL((url) => url.pathname.endsWith('/dashboard/create'))
  assert.equal(new URL(f.page.url()).searchParams.get('story'), f.projects[0].id)
  await f.context.close()
}

async function groupTwoScriptsOnADesktop() {
  const f = await fixture({ phone: false, dark: true })
  await f.open([f.scripts[0].id])
  await f.page.getByRole('button', { name: 'Add script' }).click()
  await f.page.getByRole('checkbox', { name: f.scripts[1].title }).check()
  await f.shot('desktop-picker')
  await f.page.getByRole('button', { name: 'Done', exact: true }).click()
  await f.page.waitForFunction(() => document.querySelectorAll('[data-filming-take]').length === 6)
  const order = await f.page.locator('[data-filming-take]').evaluateAll((rows) => rows.map((row) => row.dataset.filmingTake.split('.')[1]))
  assert.deepEqual(order, ['scene-1', 'scene-3', 'scene-1', 'scene-3', 'scene-2', 'scene-2'], 'Scenes share a camera position')
  await f.shot('desktop-overview')

  await f.page.locator('[data-filming-start]').click()
  await f.page.locator('[data-filming-moves="true"]').waitFor()
  assert.equal(await f.page.locator('[data-filming-camera]').count(), 0, 'A computer has no camera to open')
  await f.shot('desktop-scene')

  // Leaving while a video uploads needs a decision.
  f.holdUploads()
  await f.choose('desk.mp4')
  await f.status('uploading')
  const here = f.page.url()
  await f.page.locator('a[href$="/dashboard/clips"]').filter({ visible: true }).first().click()
  await f.page.getByRole('dialog').waitFor()
  assert.equal(f.page.url(), here)
  await f.shot('desktop-leave')
  await f.page.getByRole('button', { name: 'Stay here' }).click()
  f.releaseUploads()
  await f.status('done')
  await f.page.locator('[data-filming-next]').click()
  await f.page.locator('[data-filming-moves="false"]').waitFor()
  await f.page.locator('a[href$="/dashboard/clips"]').filter({ visible: true }).first().click()
  await f.page.waitForURL((url) => url.pathname.endsWith('/dashboard/clips'))
  await f.context.close()
}

async function startFromTheEditor() {
  const f = await fixture({ phone: false })
  await f.page.goto(`${origin}/dashboard/script-generator`, { waitUntil: 'networkidle' })
  await f.shot('library')
  await f.page.locator(`[data-script-card="${f.scripts[0].id}"]`).click()
  await f.page.locator('[data-script-editor] [data-script-film]').scrollIntoViewIfNeeded()
  await f.shot('editor')
  await f.page.locator('[data-script-editor] [data-script-film]').click()
  await f.page.locator('[data-filming-start]').waitFor()
  await f.context.close()
}

async function reopenAnEditedScript() {
  const f = await fixture()
  const [script] = f.scripts
  f.projects.push({
    id: crypto.randomUUID(), script_id: script.id, options: {}, status: 'ready', current_version: 1,
    assets: [], versions: [], attempts: [], limits
  })
  await f.open([script.id])
  await f.page.getByRole('link', { name: 'Open the edit' }).waitFor()
  assert.equal(await f.page.locator('[data-filming-take]').count(), 0)
  await f.shot('phone-edited')
  await f.page.getByRole('button', { name: 'Film again' }).click()
  await f.page.locator('[data-filming-start]').click()
  await f.choose('again.mp4')
  await f.status('done')
  assert.equal(f.calls.create.length, 1, 'Filming again starts a new project')
  await f.context.close()
}

/** A plan for a day in Bucharest: two outdoor locations, golden and night scenes, one take each. */
function planScriptedDay(script, date = '2026-06-20') {
  const equipment = {
    device: 'phone', gimbal: false, tripod: true, mic: ['lav_wireless'], windscreen: true,
    nd_filters: false, light_kit: false, power_bank: true, spare_battery: false
  }
  script.snapshot.production = {
    schema_version: 2, date, city_id: 'bucharest', sky: 'clear', time_of_day: 'day', talent_count: 1,
    talent_minor: false, equipment, operators_available: { solo: true, helper_count: 0 },
    locations: [
      { id: 'loc-1', label: 'Strada Lipscani', place: 'street', public: true, permit_status: 'granted', noise: 'loud', crowd: 'busy' },
      { id: 'loc-2', label: 'Parcul Cismigiu', place: 'park', public: true, permit_status: 'unknown', noise: 'quiet', crowd: 'few' }
    ]
  }
  const shoot = (location_id, time_of_day, source) => ({
    location_id, time_of_day, light: { source, exposure: 'expose_face' },
    motion: {
      version: 1, preset: 'static_tripod', params: { distance_m: 2, angle_deg: 0, side: 'front' },
      rig: 'tripod', operator: { kind: 'self', count: 0 }, lens: '1x', stabilisation: 'none'
    },
    audio: { capture: 'live_sync', mic: 'lav_wireless', wind: 'none', noise: 'quiet' },
    subjects: { count: 1, bystanders: 'none', minor_present: false }, coverage: 'main', hazards: ['none'],
    requires_permit: true, permit_unknown: false, requires_release: false, guardian_consent_required: false,
    low_light: false, bystander_risk: false
  })
  const [first, second, third] = script.snapshot.scenes
  first.shoot = shoot('loc-1', 'golden_evening', 'golden')
  second.shoot = shoot('loc-2', 'night', 'night_street')
  third.shoot = shoot('loc-1', 'golden_evening', 'golden')
}

async function scriptedDay({ phone, dark }) {
  const f = await fixture({ phone, dark })
  const [script] = f.scripts
  planScriptedDay(script)
  await f.open([script.id], '/ro')
  const lights = f.page.locator('[data-filming-daylight] li')
  await lights.first().waitFor()
  const titles = await lights.allInnerTexts()
  assert.ok(titles.some((title) => /^Răsărit \d{2}:\d{2}$/.test(title)), titles.join(' | '))
  assert.ok(titles.some((title) => /^Auriu \d{2}:\d{2}–\d{2}:\d{2}$/.test(title)), titles.join(' | '))
  assert.ok(titles.some((title) => /^Apus \d{2}:\d{2}$/.test(title)), titles.join(' | '))
  assert.ok(titles.some((title) => /^Noapte \d{2}:\d{2}–\d{2}:\d{2}$/.test(title)), titles.join(' | '))
  assert.deepEqual(
    await f.page.locator('[data-filming-location-heading]').allInnerTexts(),
    ['Strada Lipscani', 'Parcul Cismigiu']
  )
  assert.deepEqual(
    await f.page.locator('[data-filming-take]').evaluateAll((rows) => rows.map((row) => row.dataset.filmingTake.split('.')[1])),
    ['scene-1', 'scene-3', 'scene-2'],
    'Scenes at one location and window are filmed together, the night last'
  )
  await f.shot(`${phone ? 'phone' : 'desktop'}-scripted-day${dark ? '-dark' : ''}`)

  await f.page.locator('[data-filming-start]').click()
  await f.page.locator('[data-filming-scene]').waitFor()
  await f.choose('golden.mp4')
  await f.status('done')
  const [registration] = f.calls.assets
  assert.equal(registration.scene_id, 'scene-1')
  assert.deepEqual(registration.take, {
    place: 'street', time_of_day: 'golden_evening', operator: 'self', bystanders: 'none', lens: '1x', rig: 'tripod'
  }, 'The take keeps how it was filmed')
  await f.shot(`${phone ? 'phone' : 'desktop'}-scripted-scene${dark ? '-dark' : ''}`)
  await f.context.close()
}

async function scriptedDayOnADesktop() {
  await scriptedDay({ phone: false, dark: false })
}

async function scriptedDayOnAPhone() {
  await scriptedDay({ phone: true, dark: false })
}

async function scriptedDayOnAPhoneInTheDark() {
  await scriptedDay({ phone: true, dark: true })
}

async function dayWithoutDate() {
  const f = await fixture({ phone: false })
  planScriptedDay(f.scripts[0], '')
  await f.open([f.scripts[0].id], '/ro')
  await f.page.getByText('Alege data', { exact: true }).waitFor()
  assert.equal(await f.page.locator('[data-filming-daylight]').count(), 0, 'No sun without a date')
  await f.shot('desktop-undated-day')
  await f.context.close()
}

/** A walking push-in on a gimbal with one helper: its scene has a set-up card and a static backup take. */
async function movingSceneSetUp({ phone, dark, noWebGL = false }) {
  const f = await fixture({ phone, dark, noWebGL })
  const [script] = f.scripts
  planScriptedDay(script)
  script.snapshot.production.operators_available = { solo: true, helper_count: 1 }
  script.snapshot.scenes[1].shoot.motion = {
    version: 1, preset: 'helper_push_in', params: { distance_m: 2, angle_deg: 0, side: 'right' },
    rig: 'gimbal', operator: { kind: 'helper', count: 1 }, lens: '1x', stabilisation: 'gimbal'
  }
  await f.open([script.id], '/ro')
  const movingTake = f.page.locator(`[data-filming-take="${script.id}.scene-2"]`)
  await movingTake.click()
  const setup = f.page.locator('[data-filming-setup]')
  await setup.waitFor()
  assert.equal(await setup.locator('li').count(), 3, 'Start, walk to B and walk to C')
  assert.match(await setup.innerText(), /Gimbal/, 'The setup card names the rig')
  assert.equal(await f.page.locator('[data-filming-backup]').count(), 1, 'A moving scene has a static backup take')
  assert.match(await f.page.locator('[data-filming-backup]').innerText(), /trepied|tripod|trípode/i, 'The backup is on a tripod')
  await f.shot(`${phone ? 'phone' : 'desktop'}-moving-scene${dark ? '-dark' : ''}`)
  if (noWebGL) {
    // Without WebGL each view draws its 2D plan in place of the canvas.
    assert.ok((await f.page.locator('[data-studio-plan]').count()) >= 1, 'The scene draws its plan')
    assert.equal(await f.page.locator('[data-studio-frame]').first().isVisible(), false, 'No 3D canvas is shown')
    await f.shot(`${phone ? 'phone' : 'desktop'}-plan-fallback${dark ? '-dark' : ''}`)
  }
  await f.context.close()
}

async function movingSceneOnADesktop() {
  await movingSceneSetUp({ phone: false, dark: false })
}

async function movingSceneOnAPhoneInTheDark() {
  await movingSceneSetUp({ phone: true, dark: true })
}

/** With no WebGL context the moving scene draws its 2D plan, on a desktop and on a phone. */
async function movingSceneWithoutWebGLOnADesktop() {
  await movingSceneSetUp({ phone: false, dark: false, noWebGL: true })
}

async function movingSceneWithoutWebGLOnAPhoneInTheDark() {
  await movingSceneSetUp({ phone: true, dark: true, noWebGL: true })
}

/** A real clip in landscape, two seconds long and silent: it fails the length, format and sound checks. */
const landscapeTake = () => readFile(new URL('./fixtures/filming-take-landscape.mp4', import.meta.url))

/** A minor at public locations: every scene waits for the guardian, then the permit and the finish follow. */
async function planAndReleases({ phone, dark }) {
  const f = await fixture({ phone, dark })
  const [script] = f.scripts
  planScriptedDay(script)
  script.snapshot.production.talent_minor = true
  await f.open([script.id], '/ro')
  await f.page.locator('[data-filming-plan]').waitFor()
  assert.equal(await f.page.locator('[data-filming-plan-blocked-scene]').count(), 3, 'Every scene waits for consent')
  assert.equal(await f.page.locator('[data-filming-plan-row="scene"]').count(), 0, 'Nothing is scheduled before consent')
  assert.equal(await f.page.locator('[data-filming-finish]').isDisabled(), true)
  assert.match(await f.page.locator('[data-filming-missing]').innerText(), /tutore/)
  await f.shot(`${phone ? 'phone' : 'desktop'}-consent-waiting${dark ? '-dark' : ''}`)

  await f.page.locator('[data-filming-release="guardian"] input').check()
  await f.page.locator('[data-filming-plan-row="scene"]').first().waitFor()
  assert.equal(await f.page.locator('[data-filming-plan-blocked-scene]').count(), 0)
  const planned = await f.page.locator('[data-filming-plan-day="1"] [data-filming-plan-scene]')
    .evaluateAll((rows) => rows.map((row) => row.dataset.filmingPlanScene.split('.')[1]))
  assert.deepEqual(planned, ['scene-1', 'scene-3', 'scene-2'], 'Night last, one location after the other')
  assert.ok(await f.page.locator('[data-filming-plan-row="travel"]').count() >= 1, 'Travel between the locations')
  assert.ok(await f.page.locator('[data-filming-plan-row="break"]').count() >= 1, 'A break after the travel')
  await f.shot(`${phone ? 'phone' : 'desktop'}-plan${dark ? '-dark' : ''}`)

  assert.match(await f.page.locator('[data-filming-missing]').innerText(), /Permis/, 'The unknown permit is named')
  await f.page.locator('[data-filming-release="location_permit"] input:enabled').check()
  await f.page.locator('[data-filming-missing]').waitFor({ state: 'detached' })
  await f.page.locator('[data-filming-finish]').click()
  await f.page.locator('[data-filming-finished]').waitFor()

  // A scene moved to day two stays there after a reload.
  await f.page.locator('[data-filming-plan-scene$=".scene-2"] [data-filming-move]').click()
  await f.page.locator('[data-filming-plan-day="2"] [data-filming-plan-scene$=".scene-2"]').waitFor()
  await f.page.reload({ waitUntil: 'networkidle' })
  await f.page.locator('[data-filming-plan-day="2"] [data-filming-plan-scene$=".scene-2"]').waitFor()
  await f.page.locator('[data-filming-finished]').waitFor()
  assert.match(await f.page.locator('[data-filming-checklist]').innerText(), /\d+(,\d+)? GB/, 'Storage estimate')
  assert.match(await f.page.locator('[data-filming-checklist]').innerText(), /\d+ min/, 'Battery estimate')
  await f.shot(`${phone ? 'phone' : 'desktop'}-moved-day${dark ? '-dark' : ''}`)
  await f.context.close()
}

async function planAndReleasesOnADesktop() {
  await planAndReleases({ phone: false, dark: false })
}

async function planAndReleasesOnAPhoneInTheDark() {
  await planAndReleases({ phone: true, dark: true })
}

/** Lines recorded live in a noisy place are listed, a quiet one is not; a person in frame needs a warning and a tick. */
async function adrAndPeople({ phone, dark }) {
  const f = await fixture({ phone, dark })
  const [script] = f.scripts
  planScriptedDay(script)
  script.snapshot.scenes[0].shoot.subjects.bystanders = 'incidental'
  script.snapshot.scenes[0].shoot.audio.noise = 'busy'
  script.snapshot.scenes[2].shoot.audio.noise = 'busy'
  await f.open([script.id], '/ro')
  await f.page.locator('[data-filming-adr-scene]').first().waitFor()
  assert.equal(await f.page.locator('[data-filming-adr-scene]').count(), 2, 'Each live line in a noisy place is recorded again')
  const people = f.page.locator('[data-filming-release="identifiable_people"]')
  assert.match(await people.innerText(), /identificabile/, 'The warning names identifiable people')
  await people.locator('input').check()
  assert.equal(await people.locator('input').isChecked(), true)
  await f.shot(`${phone ? 'phone' : 'desktop'}-adr${dark ? '-dark' : ''}`)
  await f.context.close()
}

async function adrOnAPhoneInTheDark() {
  await adrAndPeople({ phone: true, dark: true })
}

async function adrOnADesktop() {
  await adrAndPeople({ phone: false, dark: false })
}

/** A take that fails its checks is listed as titles and can be filmed again for the same scene. */
async function retakeAfterFailedChecks({ phone, dark }) {
  const f = await fixture({ phone, dark })
  const [script] = f.scripts
  planScriptedDay(script)
  await f.open([script.id], '/ro')
  await f.page.locator('[data-filming-start]').click()
  await f.page.locator('[data-filming-scene]').waitFor()
  await f.page.locator('[data-filming-file]').setInputFiles({
    name: 'landscape.mp4', mimeType: 'video/mp4', buffer: await landscapeTake()
  })
  await f.status('done')
  await f.page.locator('[data-filming-take-checks]').waitFor()
  assert.equal(await f.page.locator('[data-check-id="duration"][data-check-status="fail"]').count(), 1, 'Two seconds, not the planned length')
  assert.equal(await f.page.locator('[data-check-id="orientation"][data-check-status="fail"]').count(), 1, 'Landscape, not 9:16')
  assert.equal(await f.page.locator('[data-check-id="black_frames"][data-check-status="ok"]').count(), 1)
  assert.equal(await f.page.locator('[data-check-id="silence"][data-check-status="fail"]').count(), 1, 'A live scene with no sound')
  await f.shot(`${phone ? 'phone' : 'desktop'}-take-checks${dark ? '-dark' : ''}`)
  const chooser = f.page.waitForEvent('filechooser')
  await f.page.locator('[data-filming-retake]').click()
  await chooser
  await f.context.close()
}

async function retakeOnAPhone() {
  await retakeAfterFailedChecks({ phone: true, dark: false })
}

async function retakeOnADesktopInTheDark() {
  await retakeAfterFailedChecks({ phone: false, dark: true })
}

try {
  for (const scenario of [
    filmOneScriptOnAPhone, groupTwoScriptsOnADesktop, startFromTheEditor, reopenAnEditedScript,
    scriptedDayOnADesktop, scriptedDayOnAPhone, scriptedDayOnAPhoneInTheDark, dayWithoutDate,
    movingSceneOnADesktop, movingSceneOnAPhoneInTheDark,
    movingSceneWithoutWebGLOnADesktop, movingSceneWithoutWebGLOnAPhoneInTheDark,
    planAndReleasesOnADesktop, planAndReleasesOnAPhoneInTheDark, adrOnADesktop, adrOnAPhoneInTheDark,
    retakeOnAPhone, retakeOnADesktopInTheDark
  ]) {
    await scenario().catch(async (error) => {
      const page = browser.contexts().at(-1)?.pages()[0]
      console.error(page?.url(), (await page?.locator('body').innerText())?.slice(0, 400), runtimeErrors)
      throw error
    })
    console.log(`ok ${scenario.name}`)
  }
  assert.deepEqual(runtimeErrors, [])
} finally {
  await browser.close()
}
