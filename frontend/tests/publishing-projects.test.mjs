import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

function load(file) {
  const exports = {}
  const source = readFileSync(new URL(`../src/lib/${file}`, import.meta.url), 'utf8')
  const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions }).outputText, { exports })
  return exports
}

const { accountsWithoutProject, postsOfProject, projectOfPost, publishingBlock, resolveProject, scopeToProject } = load('publishing-projects.ts')
const { needsClipPlan } = load('dashboard-navigation.ts')

const projects = [
  { id: 'a', name: 'lordinspired', locked: false },
  { id: 'b', name: 'sneepcut', locked: true }
]
const accounts = [
  { id: 'a-instagram', projectId: 'a', status: 'connected' },
  { id: 'b-instagram', projectId: 'b', status: 'connected' },
  { id: 'spare-page', projectId: null, status: 'connected' }
]
const ids = (items) => Array.from(items, (item) => item.id)

test('the chosen project wins, then the first one the plan includes', () => {
  assert.equal(resolveProject(projects, 'b').id, 'b')
  assert.equal(resolveProject([...projects].reverse(), 'deleted').id, 'a')
  assert.equal(resolveProject([], null), null)
})

test('a project shows only its own accounts', () => {
  assert.deepEqual(ids(scopeToProject({ accounts }, 'a').accounts), ['a-instagram'])
  assert.deepEqual(ids(scopeToProject({ accounts }, null).accounts), [])
  assert.deepEqual(ids(accountsWithoutProject({ accounts })), ['spare-page'])
})

test('posts follow their accounts and drafts stay visible in every project', () => {
  const posts = [{ id: 'one', accountIds: ['a-instagram'] }, { id: 'two', accountIds: ['b-instagram'] }, { id: 'draft' }]
  assert.deepEqual(ids(postsOfProject(posts, accounts, 'a')), ['one', 'draft'])
  assert.deepEqual(ids(postsOfProject(posts, accounts, 'b')), ['two', 'draft'])
})

test('an existing post opens in the project of its accounts', () => {
  assert.equal(projectOfPost(accounts, ['spare-page', 'b-instagram']), 'b')
  assert.equal(projectOfPost(accounts, ['spare-page']), null)
  assert.equal(projectOfPost(accounts), null)
})

test('locked projects and used free posts stop new posts', () => {
  assert.equal(publishingBlock(projects[1], undefined), 'project_locked')
  assert.equal(publishingBlock(projects[0], { projectLimit: 1, freePosts: { used: 3, limit: 3 } }), 'free_posts_used')
  assert.equal(publishingBlock(projects[0], { projectLimit: 1, freePosts: { used: 2, limit: 3 } }), null)
  assert.equal(publishingBlock(projects[0], { projectLimit: null, freePosts: null }), null)
})

test('publishing plans keep Publish and billing open and lock clip creation', () => {
  assert.equal(needsClipPlan('/dashboard/create'), true)
  for (const path of ['/dashboard', '/dashboard/calendar', '/dashboard/calendar/new', '/dashboard/billing', '/dashboard/settings'])
    assert.equal(needsClipPlan(path), false, path)
})
