import { AREAS, FAIRS } from '../lib/catalog.js'
import { S, acts, attention, fairKeys, now, status, summary } from '../lib/engine.js'
import { diff, money, num, pct, pd } from '../lib/dates.js'
import { ActList, Bar, Page, Panel, Row } from '../ui/kit.jsx'

function AreaPage({ title, sub, secs, Card }) {
  const L = acts().filter((a) => secs.includes(a.sec)), F = fairKeys()
  const items = [...attention(L), ...L.filter((a) => ['apr', 'rev', 'pro'].includes(status(a)))].slice(0, 8)
  return (
    <Page title={title} sub={sub}>
      <div className={`grid gap-4 ${F.length > 1 ? 'md:grid-cols-2' : ''}`}>{F.map((f) => <Panel key={f} title={FAIRS[f].name} note="Cifras de ejemplo"><Card f={f} m={S.m[f]} /></Panel>)}</div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Actividades en curso"><ActList items={items} empty="No hay actividades en curso." /></Panel>
        <Panel title="Avance por frente">{secs.map((s) => { const k = summary(L.filter((a) => a.sec === s)); return k.n > 0 && <div key={s} className="mb-3"><Row label={s} value={`${k.c.done} de ${k.n}`} /><Bar value={k.progress} /></div> })}</Panel>
      </div>
    </Page>
  )
}
const Big = ({ n, l }) => <p className="mb-3"><b className="text-3xl font-semibold tabular-nums">{n}</b> <span className="text-mute">{l}</span></p>

export const Marketing = () => <AreaPage title="Marketing" sub="Registro de visitantes, campañas y convocatoria." secs={AREAS.Marketing} Card={({ m }) => (
  <><Big n={num(m.vr)} l={`visitantes registrados de ${num(m.vg)}`} /><Bar value={(100 * m.vr) / m.vg} />
    <div className="mt-4">{[['Redes sociales', 0.44], ['Correo', 0.24], ['Web', 0.2], ['Gremios y alianzas', 0.12]].map(([c, v]) => <Row key={c} label={c} value={num(m.vr * v)} />)}</div></>
)} />

export const Comercial = () => <AreaPage title="Comercial" sub="Venta de stands, expositores y ruedas de negocios." secs={AREAS.Comercial} Card={({ f, m }) => {
  const el = Math.max(1, diff(pd(S.start), now())), left = Math.max(0, diff(now(), FAIRS[f].date || pd('2027-08-15')))
  const rate = Math.max(0, (m.ss - (f === 'tec' ? 61 : 38)) / el), proj = Math.min(m.sg, Math.round(m.ss + rate * left))
  return <><Big n={m.ss} l={`stands vendidos de ${m.sg}`} /><Bar value={(100 * m.ss) / m.sg} /><p className="mt-4">{proj >= m.sg ? 'Al ritmo actual se alcanza la meta.' : `Al ritmo actual faltarían ${m.sg - proj} stands para la meta.`}</p></>
}} />

export const Presupuestos = () => <AreaPage title="Presupuestos" sub="Lo aprobado, comprometido y ejecutado en cada feria." secs={AREAS.Planeamiento} Card={({ m }) => (
  <><Big n={money(m.bud)} l="aprobados" /><Row label="Comprometido" value={`${money(m.bud * m.com)} (${pct(m.com * 100)})`} /><Bar value={m.com * 100} /><div className="mt-3"><Row label="Ejecutado" value={`${money(m.bud * m.exe)} (${pct(m.exe * 100)})`} /></div><Bar value={m.exe * 100} />
    {m.com > 0.85 && <p className="mt-4">Lo comprometido supera el 85%. Revisa antes de emitir nuevas órdenes.</p>}</>
)} />
