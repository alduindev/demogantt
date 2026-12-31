import { useState } from 'react'
import { PEOPLE, SCHED, ACTS } from '../lib/catalog.js'
import { S, advance, myNotes, now, readAll, readNote, recommendations, reset, setLead, setTime } from '../lib/engine.js'
import { fd, fdl, pd } from '../lib/dates.js'
import { Empty, Page, Panel, Row, Tabs, tone } from '../ui/kit.jsx'

const EV = { ok: 'done', obs: 'late', late: 'late', up: 'rev', agent: 'rev', prog: 'pro', mail: 'pro' }

export function Seguimiento() {
  const [n, setN] = useState(7)
  const days = [...S.log].reverse()
  return (
    <Page title="Historial diario" sub="Qué pasó cada día: entregas, aprobaciones, retrasos y avisos en ambas ferias.">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          {days.slice(0, n).map((d) => (
            <Panel key={d.date} title={fdl(pd(d.date))}><ul className="grid gap-2">{d.ev.map((e, i) => <li key={i} className="flex gap-3"><i className="mt-1.5 size-2.5 shrink-0 rounded-full bg-(--c)" style={tone(EV[e[0]] || 'pend')} />{e[1]}</li>)}</ul></Panel>
          ))}
          {days.length > n && <button className="btn justify-self-start" onClick={() => setN(n + 14)}>Ver días anteriores</button>}
        </div>
        <Panel title="Qué conviene hacer"><ul className="divide-y divide-line">{recommendations().map((r) => <li key={r} className="py-2.5">{r}</li>)}</ul></Panel>
      </div>
    </Page>
  )
}

export function Notificaciones() {
  const [ch, setCh] = useState('outlook'), [max, setMax] = useState(30)
  const all = myNotes(), N = all.filter((n) => n.ch === ch), un = (c) => all.filter((n) => n.ch === c && !n.read).length
  return (
    <Page title="Notificaciones" sub="Avisos que el sistema prepararía para cada responsable. En esta demostración no se envían." actions={<button className="btn" onClick={readAll}>Marcar todo como leído</button>}>
      <Tabs label="Canal" value={ch} onChange={(c) => { setCh(c); setMax(30) }} items={[['outlook', 'Correo', un('outlook')], ['teams', 'Teams', un('teams')]]} />
      <Panel>
        {N.length ? <div className="divide-y divide-line">{N.slice(0, max).map((n, i) => (
          <details key={n.date + n.to + n.subj + i} onToggle={(e) => e.currentTarget.open && readNote(n)}>
            <summary className="flex list-none items-start justify-between gap-4 rounded-md py-3 hover:bg-bg sm:px-2"><span className="flex min-w-0 gap-3"><i className={`mt-2 size-2 shrink-0 rounded-full ${n.read ? '' : 'bg-accent'}`} /><span><span className={n.read ? '' : 'font-semibold'}>{n.subj}</span><span className="block text-sm text-mute">Para {n.to}{!n.read && <span className="sr-only">, sin leer</span>}</span></span></span><span className="shrink-0 text-sm text-mute">{fd(pd(n.date))}</span></summary>
            <p className="max-w-[75ch] pb-4 pl-5 whitespace-pre-line sm:pl-7">{n.body}</p>
          </details>
        ))}</div> : <Empty>No hay avisos en este canal.</Empty>}
        {N.length > max && <button className="btn mt-3" onClick={() => setMax(max + 30)}>Ver más</button>}
      </Panel>
    </Page>
  )
}

export function Configuracion() {
  const [sure, setSure] = useState(false)
  return (
    <Page title="Configuración" sub="Horarios, alertas y datos de la demostración.">
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Horario del seguimiento">
          {SCHED.map((s, i) => <label key={i} className="flex items-center justify-between gap-4 py-1.5">{s[1]}<input type="time" className="field" value={S.times[i]} onChange={(e) => e.target.value && setTime(i, e.target.value)} /></label>)}
          <label className="mt-2 flex items-center justify-between gap-4 border-t border-line pt-4">Avisar antes del vencimiento<select className="field" value={S.lead} onChange={(e) => setLead(+e.target.value)}>{[1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n === 1 ? '1 día' : `${n} días`}</option>)}</select></label>
        </Panel>
        <Panel title="Responsables" note="Actividades a cargo"><div className="max-h-80 overflow-auto pr-2">{PEOPLE.map((p) => <Row key={p} label={p} value={ACTS.filter((a) => a.ow.includes(p)).length} />)}</div></Panel>
        <Panel title="Simulación">
          <p className="mb-3">Empezó el {fdl(pd(S.start))} y va por el {fdl(now())}. Reiniciarla borra los avances y archivos registrados en este navegador.</p>
          <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => advance(30)}>Avanzar 30 días</button>{sure ? <><button className="btn border-late" onClick={() => { reset(); setSure(false) }}>Sí, borrar y reiniciar</button><button className="btn" onClick={() => setSure(false)}>Cancelar</button></> : <button className="btn" onClick={() => setSure(true)}>Reiniciar simulación</button>}</div>
        </Panel>
        <Panel title="Auditoría">{S.audit?.length ? <ul className="max-h-80 divide-y divide-line overflow-auto">{S.audit.slice(0, 50).map((x, i) => <li key={i} className="py-2">{x.txt}<span className="block text-sm text-mute">{x.user}, {fd(pd(x.date))}</span></li>)}</ul> : <Empty>Aún no hay acciones registradas.</Empty>}</Panel>
      </div>
    </Page>
  )
}
