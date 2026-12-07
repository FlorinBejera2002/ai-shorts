import { useState } from 'react'
import { ArrowUpRight, Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../api'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../components/ui/sheet'
import { costAmount, providerLabels, utcDateTime } from './format'
import type { ProviderCost } from './types'

const providerReports = {
  openrouter: 'https://openrouter.ai/activity',
  gemini: 'https://console.cloud.google.com/billing'
}

const states = {
  missing_billing: 'Fără total facturat',
  incomplete: 'Costuri necunoscute',
  difference: 'Diferență de verificat',
  matched: 'Totaluri concordante',
  no_activity: 'Fără apeluri'
}
const statementNumber = new Intl.NumberFormat('ro-RO', { useGrouping: false, maximumFractionDigits: 9 })

export function CostReconciliation({ providers, month, reload }: {
  providers: ProviderCost[]; month: string; reload: () => void
}) {
  const [selected, setSelected] = useState<ProviderCost | null>(null)
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null)
  const [checking, setChecking] = useState(false)

  const verify = async () => {
    setChecking(true)
    try {
      const { checked, updated } = await api.request<{ checked: number; updated: number }>(
        `/api/admin/ai-cost/verify-openrouter?month=${month}`, { method: 'POST' })
      if (checked > 0) toast.success(`Apeluri verificate: ${checked}. Costuri recuperate: ${updated}.`)
      else toast.info('Nu există apeluri eligibile pentru verificare acum.')
    } catch {
      toast.error('Verificarea OpenRouter nu a putut fi terminată. Încearcă din nou.')
    } finally {
      setChecking(false)
      reload()
    }
  }

  return <section aria-label="Reconciliere furnizori" className="ai-cost-reconciliation">
    <div className="ai-cost-provider-grid">{providers.map((provider) => <Card className="panel" key={provider.name}>
      <div className="panel-heading">
        <h2>{providerLabels[provider.name]}</h2>
        <Badge variant="outline">{states[provider.status]}</Badge>
      </div>
      <dl className="value-list">
        <div><dt>{provider.name === 'gemini' ? 'Cost estimat' : 'Cost înregistrat'}</dt><dd>{costAmount(provider.recordedUsd)}</dd></div>
        <div><dt>Total facturat</dt><dd>{costAmount(provider.billedUsd)}</dd></div>
        <div><dt>Diferență</dt><dd>{costAmount(provider.differenceUsd)}</dd></div>
        <div><dt>Apeluri fără cost cunoscut</dt><dd>{provider.unknown}</dd></div>
      </dl>
      {provider.reference && <div className="ai-cost-reference cell-note">
        <span>{provider.reference}</span>
        {provider.updatedAt && <time dateTime={provider.updatedAt}>{utcDateTime.format(new Date(provider.updatedAt))} UTC</time>}
      </div>}
      <div className="ai-cost-actions">
        <Button size="sm" onClick={(event) => {
          setTrigger(event.currentTarget)
          setSelected(provider)
        }}>
          {provider.billedUsd === null ? <><Plus aria-hidden="true" />Adaugă totalul</> : <><Pencil aria-hidden="true" />Editează totalul</>}
          <span className="sr-only"> {providerLabels[provider.name]}</span>
        </Button>
        <Button variant="secondary" size="sm" asChild><a href={providerReports[provider.name]} target="_blank" rel="noreferrer"
          aria-label={`Deschide raportul ${providerLabels[provider.name]}`}>
          Deschide raportul <ArrowUpRight aria-hidden="true" />
        </a></Button>
        {provider.name === 'openrouter' && provider.unknown > 0 && <Button variant="ghost" size="sm" disabled={checking} onClick={() => void verify()}>
          {checking ? 'Se verifică…' : 'Verifică apelurile'}
        </Button>}
      </div>
    </Card>)}</div>
    {selected && <BillingTotalForm
      provider={selected}
      month={month}
      onClose={() => setSelected(null)}
      restoreFocus={() => trigger?.focus()}
      saved={() => { setSelected(null); toast.success('Totalul facturat a fost salvat.'); reload() }}
    />}
  </section>
}

function BillingTotalForm({ provider, month, onClose, restoreFocus, saved }: {
  provider: ProviderCost; month: string; onClose: () => void; restoreFocus: () => void; saved: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async (form: FormData) => {
    if (saving) return
    const amount = String(form.get('amount') ?? '').trim().replace(',', '.')
    const reference = String(form.get('reference') ?? '').trim()
    if (!/^-?\d{1,8}(\.\d{1,9})?$/.test(amount) || !reference) {
      setError('Introdu suma în USD și referința raportului.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await api.request('/api/admin/ai-cost/billing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month, provider: provider.name, amount, reference })
      })
      saved()
    } catch (reason) {
      const expired = reason instanceof Error && reason.message === 'reauthentication_required'
      setError(expired ? 'Autentifică-te din nou pentru a salva totalul.' : 'Totalul nu a putut fi salvat. Încearcă din nou.')
    } finally {
      setSaving(false)
    }
  }

  return <Sheet open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
    <SheetContent closeDisabled={saving} onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus() }}>
      <SheetHeader>
        <SheetTitle>Total facturat</SheetTitle>
        <SheetDescription>{providerLabels[provider.name]} · {month} (UTC)</SheetDescription>
      </SheetHeader>
      <form className="ai-cost-billing-form" onSubmit={(event) => {
        event.preventDefault()
        void save(new FormData(event.currentTarget))
      }}>
        <div className="grid gap-2">
          <Label htmlFor="ai-billing-amount">Total din raport (USD)</Label>
          <Input id="ai-billing-amount" name="amount" inputMode="decimal" maxLength={19} readOnly={saving}
            defaultValue={provider.billedUsd === null ? '' : statementNumber.format(provider.billedUsd)} required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="ai-billing-reference">Referința raportului</Label>
          <Input id="ai-billing-reference" name="reference" defaultValue={provider.reference ?? ''} maxLength={160} readOnly={saving} required />
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" disabled={saving}>{saving ? 'Se salvează…' : 'Salvează totalul'}</Button>
      </form>
    </SheetContent>
  </Sheet>
}
