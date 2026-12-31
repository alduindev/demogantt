import { ArrowRight } from 'lucide-react'
import { ACTS, AREAS, FAIRS } from '../lib/catalog.js'
import { S, acts, attention, canApprove, decide, docsOf, dueWithin, fairKeys, summary } from '../lib/engine.js'
import { fdl, pct, pd, plural } from '../lib/dates.js'
import { ActList, Empty, Panel, tone, useUI } from '../ui/kit.jsx'
import YearTrack from '../ui/YearTrack.jsx'

function headline({ late, risk }) {
  if (late) return `${plural(late, 'actividad retrasada', 'actividades retrasadas')}${risk ? ` y ${risk} en riesgo` : ''}`
  if (risk) return `${plural(risk, 'actividad en riesgo', 'actividades en riesgo')}, ninguna retrasada`
  return 'Todo avanza según lo previsto'
}

export default function Monitor() {
  const { open, go, toast } = useUI()
  const L = acts(), k = summary(L), att = attention(L), due = dueWithin(L, 7), waiting = docsOf(L).filter((d) => d.st === 'apr')
  const active = k.c.pro + k.c.rev + k.c.apr + k.c.risk + k.c.late
  const facts = [
    [active, 'en curso', 'cronograma'], [k.c.done, `completadas de ${k.n}`, 'cronograma?done'],
    [k.plan == null ? '–' : pct(k.plan), 'de lo previsto a hoy', 'indicadores'], [k.c.nodate, 'sin fecha en el Gantt', 'cronograma?nodate'],
  ]
  return (
    <div className="grid gap-4">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pb-1">
        <div>
          <p className="text-mute">{S.fair === 'all' ? 'Ambas ferias' : FAIRS[S.fair].name}, {fdl(pd(S.day))}</p>
          <h1 className="max-w-[24ch] text-3xl leading-tight font-bold text-balance sm:text-[40px]" style={{ fontStretch: '112%' }}>{headline(k.c)}</h1>
        </div>
        <ul className="flex flex-wrap gap-x-8 gap-y-3">
          {facts.map(([n, l, r]) => <li key={l}><button onClick={() => go(r)} className="group text-left"><b className="block text-2xl leading-tight font-semibold tabular-nums">{n}</b><span className="text-sm text-mute group-hover:underline">{l}</span></button></li>)}
        </ul>
      </header>

      <YearTrack fairs={fairKeys()} />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid gap-4"><Panel title="Atender primero" note={att.length > 6 ? `6 de ${att.length}` : null}>
          <ActList items={att.slice(0, 6)} empty="No hay actividades retrasadas ni en riesgo." />
          {att.length > 6 && <button className="btn mt-3" onClick={() => go(k.c.late ? 'cronograma?late' : 'cronograma?risk')}>Ver en el cronograma <ArrowRight size={16} /></button>}
        </Panel>
        <Panel title="Vencen en los próximos 7 días" note={due.length || null}><ActList items={due.slice(0, 6)} empty="Nada vence esta semana." /></Panel></div>
        <div className="grid gap-4"><Panel title="Esperan aprobación" note={waiting.length || null}>
          {waiting.length ? (
            <ul className="divide-y divide-line">{waiting.slice(0, 4).map((d) => (
              <li key={d.id} className="py-3">
                <button className="link" onClick={() => open(d.act)}>{ACTS[d.act].name}</button>
                <p className="text-sm text-mute">{d.by}, {FAIRS[ACTS[d.act].f].name}</p>
                {canApprove() && <div className="mt-2 flex gap-2"><button className="btn btn-main min-h-9" onClick={() => toast(decide(d.id, true))}>Aprobar</button><button className="btn min-h-9" onClick={() => open(d.act)}>Revisar</button></div>}
              </li>
            ))}</ul>
          ) : <Empty>Ningún entregable espera aprobación.</Empty>}
        </Panel>
        <AreaTable /></div>
      </div>
    </div>
  )
}

/** Cumplimiento a la fecha por área y feria. El color marca solo lo que se aparta del plan. */
function AreaTable() {
  const F = fairKeys()
  return (
    <Panel title="Cumplimiento por área">
      <table className="w-full">
        <thead className="text-left text-sm text-mute"><tr><th className="pb-2 font-normal">Área</th>{F.map((f) => <th key={f} className="pb-2 text-right font-normal">{FAIRS[f].name}</th>)}</tr></thead>
        <tbody>{Object.keys(AREAS).map((n) => (
          <tr key={n} className="border-t border-line"><th className="py-2 text-left font-medium">{n}</th>
            {F.map((f) => {
              const v = summary(acts(f).filter((a) => a.area === n)).plan
              return <td key={f} className="py-2 text-right">{v == null ? <span className="text-sm text-mute">Sin iniciar</span> : v >= 90 ? <span className="px-2 tabular-nums">{pct(v)}</span> : <span className="chip tabular-nums" style={tone(v >= 70 ? 'risk' : 'late')}>{pct(v)}</span>}</td>
            })}</tr>
        ))}</tbody>
      </table>
      <p className="mt-3 text-sm text-mute">Avance real frente al esperado hoy. Se resalta lo que baja de 90%.</p>
    </Panel>
  )
}
