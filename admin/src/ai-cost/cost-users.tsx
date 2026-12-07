import { useState } from 'react'
import { Pagination } from '../components/pagination'
import { SearchField } from '../components/search-field'
import { StatePanel } from '../components/state-panel'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableColumns, TableRow } from '../components/ui/table'
import { numberFormat } from '../lib/format'
import { CostState } from './cost-state'
import { costAmount } from './format'
import type { CostPage, CostUser } from './types'
import { useAiCost } from './use-ai-cost'

export function CostUsers({ month, revision, reload }: { month: string; revision: number; reload: () => void }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const params = new URLSearchParams({ month, page: String(page), q: query.trim() })
  const { data, error } = useAiCost<CostPage<CostUser>>(`/api/admin/ai-cost/users?${params}`, revision, query ? 240 : 0)
  const handleSearch = (value: string) => {
    setQuery(value)
    setPage(1)
  }

  return <section aria-label="Costuri pe utilizator">
    <div className="toolbar">
      <SearchField label="Caută utilizatori după nume sau email" value={query} onChange={handleSearch} />
    </div>
    <Card className="table-panel">
      {!data ? <CostState error={error} retry={reload} /> : <>
        {data.items.length > 0 ? <Table aria-label="Costuri pe utilizator" className="ai-cost-users-table">
          <TableColumns columns={['Utilizator', 'Apeluri AI', 'Clipuri livrate', 'Cost AI', 'Cost AI / clip']} />
          <TableBody>{data.items.map((user) => <TableRow key={user.id}>
            <TableCell><div className="stacked">
              <strong>{user.name || user.email}</strong>
              {user.name && <span>{user.email}</span>}
              <span className="ai-cost-mobile-note">Apeluri {numberFormat.format(user.attempts)} · Clipuri {numberFormat.format(user.deliveredClips)}</span>
              {user.unknown > 0 && <span className="ai-cost-mobile-note">{numberFormat.format(user.unknown)} fără cost cunoscut</span>}
            </div></TableCell>
            <TableCell className="tabular-nums">
              {numberFormat.format(user.attempts)}
              {user.unknown > 0 && <span className="cell-note block">{numberFormat.format(user.unknown)} fără cost cunoscut</span>}
            </TableCell>
            <TableCell className="tabular-nums">{numberFormat.format(user.deliveredClips)}</TableCell>
            <TableCell className="font-semibold tabular-nums">{costAmount(user.totalUsd)}</TableCell>
            <TableCell className="tabular-nums">{costAmount(user.costPerClipUsd)}</TableCell>
          </TableRow>)}</TableBody>
        </Table> : <StatePanel compact illustration="usersNoResults" title={query ? 'Niciun utilizator găsit' : 'Nu există costuri pe utilizator pentru luna selectată'} />}
        <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} subject="de utilizatori" />
      </>}
    </Card>
  </section>
}
