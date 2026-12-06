import { useEffect, useState } from 'react'
import { api } from '../api'
import { StatGrid } from '../components/stat-grid'
import { StatePanel } from '../components/state-panel'
import { Card } from '../components/ui/card'
import { dollarFormat } from '../lib/format'

type Credit = { available: number; spentToday: number; spentMonth: number }

/** Below this, only a few clips can still be made. */
const lowCredit = 10

/** What the platform can still spend on AI. It loads apart, so a slow provider never holds up the page. */
export function AiCredit() {
  const [credit, setCredit] = useState<Credit | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    void api.request<Credit>('/api/admin/ai-credit').then(setCredit).catch(() => setFailed(true))
  }, [])

  if (failed) return <Card><StatePanel compact illustration="loadError" title="Creditul AI nu e disponibil acum" role="alert" /></Card>
  if (!credit) return null
  return (
    <StatGrid label="Credit AI" stats={[
      { label: 'Credit AI disponibil', value: credit.available, alert: credit.available < lowCredit, format: dollarFormat },
      { label: 'AI folosit azi', value: credit.spentToday, format: dollarFormat },
      { label: 'AI folosit luna asta', value: credit.spentMonth, format: dollarFormat }
    ]} />
  )
}
