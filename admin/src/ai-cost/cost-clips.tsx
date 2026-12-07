import { useState } from 'react'
import { Pagination } from '../components/pagination'
import { StatePanel } from '../components/state-panel'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableColumns, TableRow } from '../components/ui/table'
import { numberFormat } from '../lib/format'
import { CostState } from './cost-state'
import { costAmount, utcDateTime } from './format'
import type { ClipCost, CostPage } from './types'
import { useAiCost } from './use-ai-cost'

const workflows: Record<string, string> = { upload: 'Încărcare', story: 'Încărcare', youtube: 'YouTube' }

export function CostClips({ month, revision, reload }: { month: string; revision: number; reload: () => void }) {
  const [page, setPage] = useState(1)
  const { data, error } = useAiCost<CostPage<ClipCost>>(`/api/admin/ai-cost/clips?month=${month}&page=${page}`, revision)
  return <section aria-label="Costuri pe clip livrat" className="ai-cost-clip-table">
    <p className="cell-note">Costul de generare, inclusiv reîncercările, se împarte între clipurile livrate din aceeași procesare.</p>
    <Card className="table-panel">
      {!data ? <CostState error={error} retry={reload} /> : <>
        {data.items.length > 0 ? <Table aria-label="Costuri pe clip livrat" className="ai-cost-clips-table">
          <TableColumns columns={['Clip', 'Utilizator', 'Livrat (UTC)', 'Cost de generare']} />
          <TableBody>{data.items.map((clip) => <TableRow key={clip.id}>
            <TableCell><div className="stacked"><strong>{clip.title || 'Clip șters'}</strong>
              <span>{workflows[clip.workflow] ?? 'Procesare video'}</span>
              <span className="ai-cost-mobile-note">{clip.userEmail || '—'}</span>
              <span className="ai-cost-mobile-note"><time dateTime={clip.deliveredAt}>{utcDateTime.format(new Date(clip.deliveredAt))} UTC</time></span>
            </div></TableCell>
            <TableCell>{clip.userEmail || '—'}</TableCell>
            <TableCell><time dateTime={clip.deliveredAt}>{utcDateTime.format(new Date(clip.deliveredAt))}</time></TableCell>
            <TableCell className="tabular-nums"><strong>{costAmount(clip.usd)}</strong>
              {clip.unknown > 0 && <span className="cell-note block">
                {numberFormat.format(clip.unknown)} {clip.unknown === 1 ? 'apel' : 'apeluri'} fără cost cunoscut
              </span>}
            </TableCell>
          </TableRow>)}</TableBody>
        </Table> : <StatePanel compact illustration="noResults" title="Niciun clip livrat în luna selectată" />}
        <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} subject="de clipuri" />
      </>}
    </Card>
  </section>
}
