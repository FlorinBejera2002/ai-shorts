import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'

const user = { id: 'synthetic-admin', name: 'Admin Demo', email: 'admin@example.test', access_role: 'admin' }
const customers = [
  { id: 'u1', name: 'Studio Nord', email: 'studio.nord@example.test', attempts: 82, unknown: 2, deliveredClips: 37, totalUsd: 31.52, costPerClipUsd: 0.6243 },
  { id: 'u2', name: 'Cadru Creativ', email: 'cadru.creativ@example.test', attempts: 56, unknown: 0, deliveredClips: 26, totalUsd: 19.88, costPerClipUsd: 0.58 },
  { id: 'u3', name: 'Atelier Video', email: 'atelier.video@example.test', attempts: 39, unknown: 3, deliveredClips: 24, totalUsd: 15.26, costPerClipUsd: 0.4917 },
  { id: 'u4', name: 'Montaj Digital', email: 'montaj.digital@example.test', attempts: 27, unknown: 1, deliveredClips: 17, totalUsd: 10.75, costPerClipUsd: 0.4682 },
  { id: 'u5', name: 'Focus Media', email: 'focus.media@example.test', attempts: 18, unknown: 0, deliveredClips: 11, totalUsd: 7.24, costPerClipUsd: 0.5727 },
  { id: 'u6', name: 'Conținut Social', email: 'continut.social@example.test', attempts: 16, unknown: 0, deliveredClips: 5, totalUsd: 4.29, costPerClipUsd: 0.7 }
]

function call(id, provider, model, task, customer, costUsd, status = 200, costSource = 'reported') {
  const startedAt = `2026-12-03T11:${String(35 - id).padStart(2, '0')}:00Z`
  return {
    id: `synthetic-attempt-${id}`, provider, model, task, userEmail: customers[customer].email,
    jobId: `synthetic-job-${customer + 1}`, providerId: status === 200 ? `demo_${provider}_${id}` : null,
    startedAt, finishedAt: startedAt, httpStatus: status, costSource: costUsd === null ? null : costSource, costUsd,
    usage: status === 200 ? { inputTokens: 1844, outputTokens: 263, ...(id === 1 ? { audioSeconds: 148.2 } : {}) } : null
  }
}

const calls = [
  call(1, 'openrouter', 'elevenlabs/scribe-v2', 'transcription', 0, 0.0432),
  call(2, 'gemini', 'gemini-3.8-flash', 'video_review', 1, 0.09864, 200, 'estimated'),
  call(3, 'openrouter', 'openai/gpt-6.1-sol', 'highlights', 0, null, 503),
  call(4, 'openrouter', 'openai/gpt-6.1-sol', 'highlights', 0, 0.01542),
  call(5, 'gemini', 'gemini-4-argon', 'story_planning', 2, 0.12468, 200, 'estimated'),
  call(6, 'openrouter', 'anthropic/claude-sonnet-5.5', 'scripts', 3, 0.02718, 200, 'verified'),
  call(7, 'gemini', 'gemini-3.8-flash', 'source_analysis', 4, 0.012513, 200, 'estimated')
]

const deliveredClips = [
  { title: 'Cum alegi primul cadru', owner: 0, workflow: 'story', usd: 0.6243, unknown: 0 },
  { title: 'Ritmul potrivit pentru un clip scurt', owner: 1, workflow: 'youtube', usd: 0.58, unknown: 0 },
  { title: 'Trei idei pentru final', owner: 2, workflow: 'youtube', usd: 0.4917, unknown: 1 },
  { title: 'Ce păstrăm din interviu', owner: 0, workflow: 'story', usd: 0.6243, unknown: 0 },
  { title: 'Din culisele filmării', owner: 4, workflow: 'upload', usd: 0.5727, unknown: 0 }
].map(({ title, owner, workflow, usd, unknown }, index) => ({
  id: `synthetic-clip-${index}`, jobId: `synthetic-job-${owner + 1}`, title, userEmail: customers[owner].email,
  workflow, usd, unknown, deliveredAt: `2026-12-03T11:${String(35 - index).padStart(2, '0')}:00Z`
}))

export function createCostFixture() {
  const audit = []
  const providers = [
    { name: 'openrouter', attempts: 146, unknown: 4, recordedUsd: 54.41, billedUsd: 54.87, differenceUsd: 0.46, reference: 'OpenRouter Activity · decembrie 2026', updatedAt: '2026-12-04T12:30:00Z', status: 'incomplete' },
    { name: 'gemini', attempts: 92, unknown: 2, recordedUsd: 34.53, billedUsd: null, differenceUsd: null, reference: null, updatedAt: null, status: 'missing_billing' }
  ]
  return async (request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const query = url.searchParams
    const reply = (data, status = 200) => {
      response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      response.end(JSON.stringify(data))
    }
    if (url.pathname === '/v1/auth/refresh') return reply({ access_token: 'fixture-only', user })
    if (url.pathname === '/api/admin/overview') return reply({ usersTotal: 6, usersActive: 6, usersSuspended: 0, newUsersSevenDays: 2, jobsTotal: 48, jobsActive: 0, jobsFailed: 2, clipsTotal: 120, creditsOutstanding: 300 })
    if (url.pathname === '/api/admin/ai-credit') return reply({ available: 20.25, spentToday: 3.2, spentMonth: 54.41 })
    if (url.pathname === '/api/admin/audit') return reply({ items: audit })
    if (url.pathname === '/api/admin/ai-cost/billing' && request.method === 'PUT') {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      const input = JSON.parse(Buffer.concat(chunks).toString())
      const provider = providers.find((item) => item.name === input.provider)
      if (!provider || input.month !== '2026-12') return reply({ error: 'Date invalide' }, 400)
      provider.billedUsd = Number(input.amount)
      provider.reference = input.reference
      provider.updatedAt = '2026-12-05T15:40:00Z'
      provider.differenceUsd = Number((provider.billedUsd - provider.recordedUsd).toFixed(6))
      provider.status = provider.unknown > 0 ? 'incomplete' : (Math.abs(provider.differenceUsd) < 0.005 ? 'matched' : 'difference')
      audit.unshift({ id: audit.length + 1, actorEmail: user.email, targetEmail: null, action: 'ai_cost_billing', reason: input.reference, createdAt: provider.updatedAt })
      return reply({ saved: true })
    }
    if (url.pathname === '/api/admin/ai-cost/verify-openrouter' && request.method === 'POST') return reply({ checked: 1, updated: 1 })
    const active = query.get('month') === '2026-12'
    if (url.pathname === '/api/admin/ai-cost') return reply(active ? {
      attempts: 238, unknown: 6, unattributed: 0, deliveredClips: 120, totalUsd: 88.94, costPerClipUsd: 0.55628,
      generationUnknown: 4, providers
    } : {
      attempts: 0, unknown: 0, unattributed: 0, deliveredClips: 0, totalUsd: null, costPerClipUsd: null, generationUnknown: 0,
      providers: providers.map(({ name }) => ({ name, attempts: 0, unknown: 0, recordedUsd: null, billedUsd: null, differenceUsd: null, updatedAt: null, reference: null, status: 'missing_billing' }))
    })
    if (url.pathname === '/api/admin/ai-cost/clips') {
      const items = active ? deliveredClips : []
      return reply({ items, total: items.length, page: 1, pageSize: 25 })
    }
    if (url.pathname === '/api/admin/ai-cost/users' || url.pathname === '/api/admin/ai-cost/calls') {
      const filter = (query.get('q') ?? '').toLowerCase()
      const provider = query.get('provider')
      const rows = url.pathname.endsWith('/users')
        ? customers.filter((row) => `${row.name} ${row.email}`.toLowerCase().includes(filter))
        : calls.filter((row) => !provider || row.provider === provider)
      const items = active ? rows : []
      return reply({ items, total: items.length, page: 1, pageSize: 25 })
    }
    return reply({ error: 'Synthetic preview endpoint unavailable' }, 404)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createServer(createCostFixture()).listen(Number(process.env.AI_COST_MOCK_PORT || '8096'), '127.0.0.1')
}
