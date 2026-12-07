import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Pagination } from '../components/pagination'
import { StatePanel } from '../components/state-panel'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { NativeSelect } from '../components/ui/native-select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../components/ui/sheet'
import { Table, TableBody, TableCell, TableColumns, TableRow } from '../components/ui/table'
import { numberFormat } from '../lib/format'
import { CostState } from './cost-state'
import { callStatus, costAmount, costSourceLabels, providerLabels, taskLabels, utcDateTime } from './format'
import type { CostCall, CostPage } from './types'
import { useAiCost } from './use-ai-cost'

export function CostCalls({ active, month, revision, reload }: { active: boolean; month: string; revision: number; reload: () => void }) {
  const [provider, setProvider] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<CostCall | null>(null)
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null)
  const params = new URLSearchParams({ month, page: String(page), provider })
  const { data, error } = useAiCost<CostPage<CostCall>>(`/api/admin/ai-cost/calls?${params}`, revision)

  return <section aria-label="Apeluri AI">
    <div className="toolbar">
      <NativeSelect aria-label="Furnizor" className="w-auto min-w-48" value={provider} onChange={(event) => {
        setProvider(event.target.value)
        setPage(1)
      }}>
        <option value="">Toți furnizorii</option>
        <option value="openrouter">OpenRouter</option>
        <option value="gemini">Gemini</option>
      </NativeSelect>
    </div>
    <Card className="table-panel">
      {!data ? <CostState error={error} retry={reload} /> : <>
        {data.items.length > 0 ? <Table aria-label="Apeluri AI" className="ai-cost-calls-table">
          <TableColumns columns={['Model', 'Etapă', 'Stare', 'Cost AI', '']} />
          <TableBody>{data.items.map((call) => <TableRow key={call.id}>
            <TableCell><div className="stacked"><strong>{call.model}</strong><span>{providerLabels[call.provider]}</span></div></TableCell>
            <TableCell><div className="stacked">{taskLabels[call.task] ?? call.task}<span>{utcDateTime.format(new Date(call.startedAt))} UTC</span></div></TableCell>
            <TableCell>{callStatus(call)}</TableCell>
            <TableCell className="tabular-nums"><div className="stacked"><strong>{costAmount(call.costUsd)}</strong>
              <span>{call.costSource ? costSourceLabels[call.costSource] : 'Cost necunoscut'}</span>
            </div></TableCell>
            <TableCell className="text-right"><Button variant="ghost" size="icon" aria-label={`Detalii apel ${call.model}`} onClick={(event) => {
              setTrigger(event.currentTarget)
              setSelected(call)
            }}>
              <ArrowUpRight aria-hidden="true" />
            </Button></TableCell>
          </TableRow>)}</TableBody>
        </Table> : <StatePanel compact illustration="auditEmpty" title="Nu există apeluri pentru selecția curentă" />}
        <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} subject="de apeluri" />
      </>}
    </Card>
    <Sheet open={active && selected !== null} onOpenChange={(open) => { if (!open) setSelected(null) }}>
      {selected && <CallDetails call={selected} restoreFocus={() => {
        setSelected(null)
        if (active) trigger?.focus()
      }} />}
    </Sheet>
  </section>
}

function CallDetails({ call, restoreFocus }: { call: CostCall; restoreFocus: () => void }) {
  const facts = [
    ['Model', call.model],
    ['Etapă', taskLabels[call.task] ?? call.task],
    ['Utilizator', call.userEmail || '—'],
    ['Cost AI', costAmount(call.costUsd)],
    ['Sursa costului', call.costSource ? costSourceLabels[call.costSource] : 'Cost necunoscut'],
    ['Stare', callStatus(call)],
    ['Început (UTC)', utcDateTime.format(new Date(call.startedAt))],
    ['ID cerere', call.providerId || '—'],
    ['ID procesare', call.jobId || '—'],
    ...(call.clipId ? [['ID clip', call.clipId]] : []),
    ['ID intern', call.id],
    ...(call.usage ? [
      ['Tokeni de intrare', numberFormat.format(call.usage.inputTokens)],
      ['Tokeni de ieșire', numberFormat.format(call.usage.outputTokens)]
    ] : []),
    ...(call.usage?.cachedTokens ? [['Tokeni din cache', numberFormat.format(call.usage.cachedTokens)]] : []),
    ...(call.usage?.audioSeconds !== undefined && call.usage.audioSeconds !== null
      ? [['Durată audio (secunde)', numberFormat.format(call.usage.audioSeconds)]] : [])
  ]
  return <SheetContent onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus() }}>
    <SheetHeader><SheetTitle>Detalii apel</SheetTitle><SheetDescription>{providerLabels[call.provider]}</SheetDescription></SheetHeader>
    <dl className="drawer-facts ai-cost-facts">{facts.map(([label, value]) => <div key={label}>
      <dt>{label}</dt><dd>{value}</dd>
    </div>)}</dl>
  </SheetContent>
}
