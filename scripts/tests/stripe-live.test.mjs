import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { accountSummary, livePolicy, withResourceIds } from '../stripe-live.mjs'
import { apply, createStripeClient, prepare, validatePolicy } from '../stripe-sandbox.mjs'

const sandbox = JSON.parse(await readFile(new URL('../../config/stripe-sandbox-policy.json', import.meta.url), 'utf8'))
const environment = { STRIPE_MODE: 'live', STRIPE_EXPECTED_ACCOUNT_ID: 'acct_live' }

function fixture(livemode = true) {
  const resources = { '/products': [], '/prices': [], '/billing_portal/configurations': [] }
  const prefix = { '/products': 'prod', '/prices': 'price', '/billing_portal/configurations': 'bpc' }
  const writes = []
  const client = {
    async request(method, resource, form) {
      if (resource === '/account') return { id: 'acct_live' }
      if (method === 'GET') return { data: structuredClone(resources[resource]), has_more: false }
      writes.push(resource)
      const result = { ...structuredClone(form), id: `${prefix[resource]}_live${resources[resource].length + 1}`, livemode, active: true }
      if (resource === '/prices') Object.assign(result, { billing_scheme: 'per_unit', type: 'recurring' })
      resources[resource].push(result)
      return structuredClone(result)
    }
  }
  return { client, writes }
}

test('the live policy keeps the sandbox prices and none of its resource IDs', () => {
  const policy = validatePolicy(livePolicy(sandbox, 'acct_live'))
  assert.equal(policy.environment, 'live')
  assert.equal(policy.appOrigin, 'https://sneepcut.com')
  assert.deepEqual(policy.catalog.map(entry => [entry.key, entry.unitAmount]), [['creator', 1900], ['pro', 4900], ['agency', 14900], ['publish_1', 1000], ['publish_3', 2000], ['publish_5', 3000]])
  assert.doesNotMatch(JSON.stringify(policy), /prod_|price_|bpc_/)
  assert.ok(!JSON.stringify(policy).includes(sandbox.expectedAccountId))
})

test('live resources are created once and later runs adopt the saved IDs', async () => {
  const { client, writes } = fixture()
  const policy = livePolicy(sandbox, 'acct_live')
  const manifest = await apply(client, policy, environment, await prepare(client, policy, environment))
  assert.equal(writes.length, 13)
  assert.equal(manifest.environmentVariables.STRIPE_MODE, 'live')
  const saved = validatePolicy(withResourceIds(policy, manifest))
  assert.equal(saved.portal.configurationId, 'bpc_live1')
  assert.deepEqual((await prepare(client, saved, environment)).actions, [])
})

test('live and sandbox keys, environments and resources never mix', async () => {
  const network = () => assert.fail('no request may be sent')
  assert.throws(() => createStripeClient('sk_test_synthetic', network, 'live'), /live/)
  assert.throws(() => createStripeClient('sk_live_synthetic', network), /test/)
  const policy = livePolicy(sandbox, 'acct_live')
  await assert.rejects(prepare(fixture().client, policy, { ...environment, STRIPE_MODE: 'test' }), /live environment/)
  const { client } = fixture(false)
  await assert.rejects(apply(client, policy, environment, await prepare(client, policy, environment)), /live-mode/)
})

test('the account summary reports whether payments are possible', () => {
  const summary = accountSummary({ id: 'acct_live', charges_enabled: false, requirements: { currently_due: ['external_account'] } })
  assert.equal(summary.chargesEnabled, false)
  assert.deepEqual(summary.missing, ['external_account'])
})
