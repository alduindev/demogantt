import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { MODES } from '../lib/model.js'
import { S, act, askUpdate, can, canJudge, canReg, fixInc, isMine, leaves, me, openIncs, status, visible } from '../lib/engine.js'
import { idle, pendingOuts } from '../lib/analysis.js'
import { add, diff, fd, fdl, plural } from '../lib/dates.js'
import { ActLink, ActList, Chip, Empty, Field, Filters, Page, Panel, Pick, Tabs, applyFilters, useFilters, useUI } from '../ui/kit.jsx'
import { DailyForm } from '../ui/Detail.jsx'
import { Version } from '../ui/Deliver.jsx'

const byDue = (a, b) => ((a.en || '9') < (b.en || '9') ? -1 : 1)

export function MisActividades({ arg }) {
  const u = me(), mine = leaves(visible()).filter((a) => isMine(a, u)), own = mine.filter((a) => a.own.includes(u.name)), sup = mine.filter((a) => a.sup === u.name), sub = mine.filter((a) => a.sub === u.name), S3 = { own, sup, sub }
  const [side, setSide] = useState(own.length ? 'own' : sup.length ? 'sup' : 'sub'), [f, set] = useFilters(), base = S3[side], L = applyFilters(base, f)
  const G = { now: ['late', 'risk', 'obs'], pro: ['pro'], rev: ['rev'], next: ['pend', 'nodate'], done: ['done'] }
  const of = (k) => L.filter((a) => G[k].includes(status(a))).sort(byDue)
  const [tab, setTab] = useState(() => G[arg] ? arg : ['now', 'pro', 'rev', 'next', 'done'].find((k) => base.some((a) => G[k].includes(status(a)))) || 'now')
  return (
    <Page title="Mis actividades" sub="Lo que tienes a tu cargo o supervisas. Abre una actividad para registrar avances, subir entregables o pedir más plazo.">
      {Object.values(S3).filter((x) => x.length).length > 1 && <Tabs label="Rol" value={side} onChange={setSide} items={[['own', 'A mi cargo', own.length], ['sup', 'Que superviso', sup.length], ['sub', 'Como suplente', sub.length]].filter((x) => x[2])} />}
      {mine.length ? <><Filters f={f} set={set} L={base} />
        <Panel><Tabs label="Situación" value={tab} onChange={setTab} items={[['now', 'Por atender'], ['pro', 'En curso'], ['rev', 'En revisión'], ['next', 'Por empezar'], ['done', 'Cumplidas']].map(([k, l]) => [k, l, of(k).length])} />
          <div className="mt-3"><ActList key={tab + side} max={15} items={of(tab)} empty="No hay actividades en esta situación." /></div></Panel></>
        : <Panel><Empty>No tienes actividades asignadas ni a tu supervisión en este proyecto.</Empty></Panel>}
    </Page>
  )
}

export function Seguimiento() {
  const { toast, open } = useUI(), [f, set] = useFilters(), all = visible(), L = applyFilters(all, f), u = me()
  const reg = leaves(L).filter((a) => canReg(a) && a.st && a.st <= S.day && status(a) !== 'rev' && (a.own.includes(u.name) || can('any') || a.sup === u.name)).sort((a, b) => (a.own.includes(u.name) ? 0 : 1) - (b.own.includes(u.name) ? 0 : 1) || byDue(a, b))
  const [tab, setTab] = useState(u.role === 'res' ? 'reg' : 'dia'), [picked, setDay] = useState(''), day = picked || S.day, [sel, setSel] = useState('')
  const ids = new Set(L.map((a) => a.id)), D = S.daily.filter((d) => d.d === day && ids.has(d.act)), quiet = idle(L), I = openIncs(L), cur = reg.find((a) => a.id === +sel) || reg[0]
  return (
    <Page title="Seguimiento diario" sub="Avances, dificultades y próximas acciones, día por día.">
      <Tabs label="Vista" value={tab} onChange={setTab} items={[...(can('own') || can('any') ? [['reg', 'Registrar avance', reg.length]] : []), ['dia', 'Avances del día', D.length], ['sin', 'Sin actualizar', quiet.length], ['inc', 'Incidencias abiertas', I.length]]} />
      <Filters f={f} set={set} L={all} />
      {tab === 'reg' && <Panel>{cur ? <div className="grid max-w-[720px] grid-cols-[minmax(0,1fr)] gap-4"><Field label="Actividad"><Pick value={cur.id} onChange={(e) => setSel(e.target.value)} items={reg.map((a) => [a.id, a.name])} /></Field>
        <p className="flex flex-wrap items-center gap-2"><Chip s={status(cur)} />{cur.en && (diff(S.day, cur.en) >= 0 ? `Quedan ${plural(diff(S.day, cur.en), 'día', 'días')}.` : `Venció hace ${plural(-diff(S.day, cur.en), 'día', 'días')}.`)} {cur.upd ? `Último avance: ${fd(cur.upd)}.` : 'Sin avances previos.'} <button className="link" onClick={() => open(cur.id, 'ent')}>Subir entregable</button></p>
        <DailyForm key={cur.id} a={cur} /></div> : <Empty>No tienes actividades en curso para registrar.</Empty>}</Panel>}
      {tab === 'dia' && <Panel><div className="mb-2 flex items-center gap-2"><h2 className="mr-auto text-[17px] font-semibold first-letter:uppercase">{fdl(day)}</h2><button className="btn px-2.5" aria-label="Día anterior" onClick={() => setDay(add(day, -1))}><ChevronLeft size={18} /></button><button className="btn px-2.5" aria-label="Día siguiente" disabled={day >= S.day} onClick={() => setDay(add(day, 1) >= S.day ? '' : add(day, 1))}><ChevronRight size={18} /></button></div>
        {D.length ? <ul className="divide-y divide-line">{D.map((d) => <li key={d.id} className="py-3"><ActLink id={d.act} /><p className="text-sm text-mute">{d.by}, avance {d.prog}%</p>
          <dl className="mt-1 grid gap-x-6 text-sm sm:grid-cols-3">{[['Hecho', d.done], ['Falta', d.todo], ['Próxima acción', d.next], ['Motivo del retraso', d.why], ['Evidencia', d.evid]].map(([l, v]) => v && <div key={l}><dt className="text-mute">{l}</dt><dd>{v}</dd></div>)}</dl>{d.kind && <p className="mt-1 text-sm"><Chip s={d.fixed ? 'done' : 'late'}>{d.kind}</Chip> {d.inc}</p>}</li>)}</ul> : <Empty>No se registraron avances este día.</Empty>}</Panel>}
      {tab === 'sin' && <Panel title={`Sin avances hace ${S.rules.idle} días o más`}>{quiet.length ? <ul className="divide-y divide-line">{quiet.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1 basis-60"><ActLink id={a.id} /><p className="text-sm text-mute">{a.own.join(', ') || 'Sin asignar'}. Último avance: {a.upd ? fd(a.upd) : 'ninguno'}</p></div>{can('ask') && <button className="btn min-h-9" onClick={() => toast(askUpdate(a))}>Pedir avance</button>}</li>)}</ul> : <Empty>Todas las actividades en curso tienen avances recientes.</Empty>}</Panel>}
      {tab === 'inc' && <Panel>{I.length ? <ul className="divide-y divide-line">{I.map((d) => <li key={d.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1 basis-60"><p className="mb-1"><Chip s={d.kind === 'Bloqueo' ? 'late' : 'risk'}>{d.kind}</Chip> {d.inc}</p><ActLink id={d.act} /><p className="text-sm text-mute">Reportó {d.by} el {fd(d.d)}</p></div>{(canReg(act(d.act)) || can('acts')) && <button className="btn min-h-9" onClick={() => toast(fixInc(d))}>Marcar como resuelto</button>}</li>)}</ul> : <Empty>No hay incidencias ni bloqueos abiertos.</Empty>}</Panel>}
    </Page>
  )
}

export function Entregables({ arg }) {
  const { open } = useUI(), [f, set] = useFilters(), all = visible(), L = applyFilters(all, f), ids = new Set(L.map((a) => a.id)), [mode, setMode] = useState(''), [n, setN] = useState(20)
  const outOf = (d) => act(d.act).out.find((o) => o.id === d.out), D = S.dels.filter((d) => ids.has(d.act) && (!mode || outOf(d)?.mode === mode))
  const newest = new Set(), last = D.filter((d) => { const k = `${d.act}-${d.out}`; return !newest.has(k) && newest.add(k) })
  const G = { rev: last.filter((d) => d.st === 'rev'), obs: last.filter((d) => ['obs', 'rej'].includes(d.st)), ok: last.filter((d) => d.st === 'ok') }, todo = pendingOuts(L).filter((x) => !x.d && (!mode || x.o.mode === mode))
  const judge = G.rev.some((d) => canJudge(act(d.act))), [tab, setTab] = useState(G[arg] ? arg : judge || !todo.length ? 'rev' : 'todo'), show = G[tab] || []
  return (
    <Page title="Entregables" sub="Cada actividad se completa cuando todos sus entregables están aprobados.">
      <Tabs label="Estado" value={tab} onChange={(k) => { setTab(k); setN(20) }} items={[['rev', 'En revisión', G.rev.length], ['obs', 'Por corregir', G.obs.length], ['todo', 'Por presentar', todo.length], ['ok', 'Aprobados', G.ok.length]]} />
      <Filters f={f} set={set} L={all} extra={<Pick aria-label="Modalidad" ph="Modalidad" value={mode} onChange={(e) => setMode(e.target.value)} items={[['', 'Toda modalidad'], ...Object.entries(MODES)]} />} />
      <Panel>
        {tab === 'todo' ? (todo.length ? <ul className="divide-y divide-line">{todo.slice(0, n).map(({ a, o }) => <li key={`${a.id}-${o.id}`} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1 basis-60"><p className="font-medium">{o.name}</p><p className="text-sm text-mute"><ActLink id={a.id} />. {a.own.join(', ') || 'Sin asignar'}, vence el {fd(a.en)}</p></div><Chip s={status(a)} /><button className="btn min-h-9" onClick={() => open(a.id, 'ent')}>{canReg(a) ? 'Presentar' : 'Ver'}</button></li>)}</ul> : <Empty>No falta presentar ningún entregable de actividades iniciadas.</Empty>)
          : show.length ? <div className="divide-y divide-line">{show.slice(0, n).map((d) => <Version key={d.id} d={d} head={<p className="text-sm text-mute"><ActLink id={d.act} />. {MODES[outOf(d)?.mode] || 'Entregable'}</p>} />)}</div> : <Empty>{{ rev: 'No hay entregables en revisión.', obs: 'No hay entregables por corregir.', ok: 'Aún no hay entregables aprobados.' }[tab]}</Empty>}
        {(tab === 'todo' ? todo : show).length > n && <button className="btn mt-3" onClick={() => setN(n + 40)}>Ver más</button>}
      </Panel>
    </Page>
  )
}
