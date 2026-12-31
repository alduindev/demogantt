import { useState } from 'react'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { visible } from '../lib/engine.js'
import { REPORTS, build, toExcel, toPdf } from '../lib/export.js'
import { fdy, valid } from '../lib/dates.js'
import { Empty, Filters, Page, Panel, XLSX, applyFilters, download, useFilters, useUI } from '../ui/kit.jsx'

export default function Reportes({ arg }) {
  const { toast } = useUI(), [kind, setKind] = useState(REPORTS[arg] ? arg : 'ejecutivo'), [f, set] = useFilters(), [busy, setBusy] = useState(false)
  const all = visible(), r = build(kind, applyFilters(all, f))
  const save = async (fn, type) => {
    setBusy(true)
    try { const [data, name] = await fn(r); download(data, name, type); toast(`Se descargó ${name}`) } catch (e) { console.error(e); toast('No se pudo generar el archivo. Vuelve a intentarlo.') }
    setBusy(false)
  }
  return (
    <Page title="Reportes" sub="Elige un reporte, filtra y descárgalo. Incluye solo lo que tu perfil puede ver."
      actions={<><button className="btn btn-main" disabled={busy} onClick={() => save(toPdf, 'application/pdf')}><FileText size={16} /> Descargar PDF</button><button className="btn" disabled={busy} onClick={() => save(async (x) => toExcel(x), XLSX)}><FileSpreadsheet size={16} /> Descargar Excel</button></>}>
      <div className="grid items-start gap-4 xl:grid-cols-[250px_minmax(0,1fr)]">
        <nav className="panel grid gap-0.5 p-2! sm:max-xl:grid-cols-3" aria-label="Tipo de reporte">{Object.entries(REPORTS).map(([k, [l, d]]) => <button key={k} aria-pressed={kind === k} title={d} onClick={() => setKind(k)} className="min-h-10 rounded-lg px-3 text-left font-medium hover:bg-bg aria-pressed:bg-navy aria-pressed:text-white">{l}</button>)}</nav>
        <div className="grid min-w-0 gap-4">
          <Filters f={f} set={set} L={all} />
          <Panel><h2 className="text-xl font-bold">{r.title}</h2><p className="text-mute">{r.scope}, {r.span}</p><p className="mt-3 max-w-[75ch]">{r.text}</p>{r.conf && <p className="mt-2 text-sm text-mute">Contiene información confidencial.</p>}</Panel>
          {r.sections.map((s) => <Panel key={s.title} title={s.title} note={s.rows.length}>{s.rows.length ? <Table s={s} /> : <Empty>Sin registros en este periodo.</Empty>}</Panel>)}
        </div>
      </div>
    </Page>
  )
}
function Table({ s }) {
  const num = (i) => typeof s.rows[0][i] === 'number'
  return (
    <div className="max-h-[60dvh] overflow-auto"><table className="w-full text-sm"><thead className="sticky top-0 bg-surface text-left"><tr>{s.head.map((h, i) => <th key={h} className={`border-b border-line px-2 py-2 font-semibold whitespace-nowrap ${num(i) ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
      <tbody>{s.rows.slice(0, 100).map((r, n) => <tr key={n} className="border-b border-line/60 align-top">{r.map((v, i) => <td key={i} className={`px-2 py-1.5 ${num(i) ? 'text-right tabular-nums' : i === 0 ? 'min-w-40' : ''} ${valid(v) ? 'whitespace-nowrap' : ''}`}>{valid(v) ? fdy(v) : v}</td>)}</tr>)}</tbody></table>
      {s.rows.length > 100 && <p className="p-2 text-sm text-mute">Se muestran 100 de {s.rows.length}. La descarga las incluye todas.</p>}</div>
  )
}
