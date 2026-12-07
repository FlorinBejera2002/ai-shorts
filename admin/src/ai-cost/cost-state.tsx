import { StatePanel } from '../components/state-panel'
import { Button } from '../components/ui/button'

export function CostState({ error, retry }: { error: string | null; retry: () => void }) {
  if (error) return <StatePanel compact illustration="loadError" title={error} role="alert"
    action={<Button size="sm" variant="secondary" onClick={retry}>Încearcă din nou</Button>} />
  return <div className="page-loader compact text-sm text-muted-foreground" role="status">Se încarcă datele de cost…</div>
}
