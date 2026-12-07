import { useEffect, useReducer, useState } from 'react'
import { AnimatedTabsList } from '../components/ui/animated-tabs-list'
import { Card } from '../components/ui/card'
import { Label } from '../components/ui/label'
import { NativeSelect } from '../components/ui/native-select'
import { Tabs, TabsContent } from '../components/ui/tabs'
import { numberFormat } from '../lib/format'
import { aiCostHash as costHash } from '../shell/navigation'
import { CostCalls } from './cost-calls'
import { CostClips } from './cost-clips'
import { CostReconciliation } from './cost-reconciliation'
import { CostState } from './cost-state'
import { CostUsers } from './cost-users'
import { costAmount } from './format'
import type { CostSummary } from './types'
import { useAiCost } from './use-ai-cost'
import './ai-cost.css'

const costTabs = [
  { value: 'utilizatori', label: 'Utilizatori' },
  { value: 'clipuri', label: 'Clipuri' },
  { value: 'apeluri', label: 'Apeluri' },
  { value: 'reconciliere', label: 'Reconciliere' }
] as const
type Tab = (typeof costTabs)[number]['value']
type TabState = { active: Tab; visited: ReadonlySet<Tab> }
const monthFormat = new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function reportMonths() {
  const now = new Date()
  const current = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const months = []
  while (current.getUTCFullYear() >= 2026) {
    months.push({ value: current.toISOString().slice(0, 7), label: monthFormat.format(current) })
    current.setUTCMonth(current.getUTCMonth() - 1)
  }
  return months
}

function readTab(): Tab {
  if (location.hash === `${costHash}/clipuri`) return 'clipuri'
  if (location.hash === `${costHash}/apeluri`) return 'apeluri'
  if (location.hash === `${costHash}/reconciliere`) return 'reconciliere'
  return 'utilizatori'
}

function activateTab(state: TabState, active: Tab): TabState {
  if (state.active === active) return state
  const visited = state.visited.has(active) ? state.visited : new Set([...state.visited, active])
  return { active, visited }
}

function initialTabs(): TabState {
  const active = readTab()
  return { active, visited: new Set([active]) }
}

export function AiCostPage() {
  const [months] = useState(reportMonths)
  const [selectedMonth, setMonth] = useState<string>()
  const month = selectedMonth ?? months[0]?.value ?? '2026-01'
  const [{ active: tab, visited }, selectTab] = useReducer(activateTab, undefined, initialTabs)
  const [revision, setRevision] = useState(0)
  const { data, error } = useAiCost<CostSummary>(`/api/admin/ai-cost?month=${month}`, revision)
  const reload = () => setRevision((value) => value + 1)

  useEffect(() => {
    const sync = () => selectTab(readTab())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const changeTab = (next: string) => {
    const value = costTabs.find((item) => item.value === next)?.value
    if (!value) return
    const hash = value === 'utilizatori' ? costHash : `${costHash}/${value}`
    if (location.hash !== hash) history.pushState(null, '', hash)
    selectTab(value)
  }

  return <Tabs value={tab} onValueChange={changeTab} className="page-content ai-cost-page">
    <div className="ai-cost-toolbar">
      <AnimatedTabsList label="Rapoarte costuri AI" value={tab} items={costTabs} className="ai-cost-tabs" />
      <div className="ai-cost-period">
        <Label htmlFor="ai-cost-month">Luna (UTC)</Label>
        <NativeSelect id="ai-cost-month" value={month} onChange={(event) => setMonth(event.currentTarget.value)}>
          {months.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </NativeSelect>
      </div>
    </div>
    <TabsContent value="utilizatori" forceMount={visited.has('utilizatori') ? true : undefined} hidden={tab !== 'utilizatori'} className="ai-cost-section">
      {data ? <CostMetrics data={data} /> : <Card><CostState error={error} retry={reload} /></Card>}
      <CostUsers key={month} month={month} revision={revision} reload={reload} />
    </TabsContent>
    <TabsContent value="clipuri" forceMount={visited.has('clipuri') ? true : undefined} hidden={tab !== 'clipuri'} className="ai-cost-section">
      <CostClips key={month} month={month} revision={revision} reload={reload} />
    </TabsContent>
    <TabsContent value="apeluri" forceMount={visited.has('apeluri') ? true : undefined} hidden={tab !== 'apeluri'} className="ai-cost-section">
      <CostCalls key={month} active={tab === 'apeluri'} month={month} revision={revision} reload={reload} />
    </TabsContent>
    <TabsContent value="reconciliere" className="ai-cost-section">
      {data ? <CostReconciliation key={month} providers={data.providers} month={month} reload={reload} />
        : <Card><CostState error={error} retry={reload} /></Card>}
    </TabsContent>
  </Tabs>
}

function CostMetrics({ data }: { data: CostSummary }) {
  const metrics = [
    { label: 'Cost AI înregistrat', amount: costAmount(data.totalUsd) },
    { label: 'Cost AI / clip livrat', amount: costAmount(data.costPerClipUsd) },
    { label: 'Clipuri livrate', amount: numberFormat.format(data.deliveredClips) },
    { label: 'Apeluri fără cost cunoscut', amount: numberFormat.format(data.unknown) }
  ]
  return <section className="ai-cost-metrics" aria-label="Situația costurilor AI">
    <div className="metric-grid">{metrics.map(({ label, amount }) => <Card className="metric-card" key={label}>
      <span className="metric-label">{label}</span><strong>{amount}</strong>
    </Card>)}</div>
    <p className="cell-note">Costul per clip împarte costurile de generare, inclusiv reîncercările, la numărul de clipuri livrate. Costurile Gemini sunt estimate.</p>
    {data.generationUnknown > 0 && <p className="cell-note">
      Apeluri de generare cu cost necunoscut · {numberFormat.format(data.generationUnknown)}
    </p>}
    {data.unattributed > 0 && <p className="cell-note">
      Apeluri incluse doar în totalurile generale · {numberFormat.format(data.unattributed)}
    </p>}
  </section>
}
