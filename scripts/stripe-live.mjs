import { access, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseEnv } from 'node:util'
import { apply, createStripeClient, prepare } from './stripe-sandbox.mjs'

// Creates the sandbox catalog and Customer Portal again in live mode. The live key is read
// only from STRIPE_LIVE_SECRET_KEY in the ignored .env and is never printed or saved.
// The webhook is created by configure-stripe-server.mjs --live, which keeps its signing secret on the server.
const root = fileURLToPath(new URL('../', import.meta.url))
const policyPath = path.join(root, 'config/stripe-live-policy.json')
const manifestPath = path.join(root, 'config/stripe-live-manifest.json')
const readJSON = async file => JSON.parse(await readFile(file, 'utf8'))
const saveJSON = (file, value) => writeFile(file, `${JSON.stringify(value, null, 2)}\n`)

/** The sandbox commercial settings for a live account, without any sandbox resource ID. */
export function livePolicy(sandbox, accountId) {
  const { configurationId: _portal, ...portal } = sandbox.portal
  return {
    ...sandbox,
    environment: 'live',
    expectedAccountId: accountId,
    appOrigin: 'https://sneepcut.com',
    catalog: sandbox.catalog.map(({ productId: _product, priceId: _price, ...entry }) => entry),
    portal,
    webhookUrl: null
  }
}

/** The live policy with the IDs of the created resources, for later runs and the server configuration. */
export function withResourceIds(policy, manifest) {
  return {
    ...policy,
    catalog: policy.catalog.map(entry => {
      const { productId, priceId } = manifest.catalog.find(item => item.key === entry.key)
      return { ...entry, productId, priceId }
    }),
    portal: { ...policy.portal, configurationId: manifest.portalConfigurationId }
  }
}

/** What the owner checks before live resources are created; contains no secret. */
export function accountSummary(account) {
  return {
    accountId: account.id,
    business: account.business_profile?.name ?? account.settings?.dashboard?.display_name ?? null,
    country: account.country ?? null,
    chargesEnabled: account.charges_enabled === true,
    payoutsEnabled: account.payouts_enabled === true,
    statementDescriptor: account.settings?.payments?.statement_descriptor ?? null,
    missing: account.requirements?.currently_due ?? []
  }
}

async function main() {
  const [command, accountId] = process.argv.slice(2)
  if (!['check', 'apply'].includes(command) || (command === 'apply' && !accountId)) throw new Error('Use: stripe-live.mjs check | apply <acct_ID shown by check>')
  const { STRIPE_LIVE_SECRET_KEY } = parseEnv(await readFile(path.join(root, '.env'), 'utf8'))
  const client = createStripeClient(STRIPE_LIVE_SECRET_KEY, fetch, 'live')
  const account = accountSummary(await client.request('GET', '/account'))
  const saved = await access(policyPath).then(() => true, () => false)
  const policy = saved ? await readJSON(policyPath) : livePolicy(await readJSON(path.join(root, 'config/stripe-sandbox-policy.json')), account.accountId)
  const environment = { STRIPE_MODE: 'live', STRIPE_EXPECTED_ACCOUNT_ID: account.accountId }
  const review = await prepare(client, policy, environment)
  const prices = policy.catalog.map(entry => `${entry.name}: ${entry.unitAmount / 100} ${entry.currency.toUpperCase()}/${entry.interval}, tax ${entry.taxBehavior}`)
  if (command === 'check') return console.log(JSON.stringify({ account, prices, actions: review.actions }, null, 2))
  if (accountId !== account.accountId) throw new Error('The confirmed account ID does not match the live key')
  if (!account.chargesEnabled) throw new Error('This Stripe account cannot accept live payments yet; finish its activation in the Dashboard')
  const manifest = await apply(client, policy, environment, review, checkpoint => saveJSON(manifestPath, checkpoint))
  await saveJSON(policyPath, withResourceIds(policy, manifest))
  console.log(`Live catalog and portal are ready on ${manifest.accountId}. Next: node scripts/configure-stripe-server.mjs --live`)
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => {
    // File and parser messages can contain private input; print only messages written here.
    console.error(error instanceof SyntaxError || error.code ? 'Could not read or write the local Stripe files.' : error.message)
    process.exitCode = 1
  })
}
