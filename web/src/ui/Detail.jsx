import { useState } from 'react'
import { ArrowLeft, Check, Maximize2, Pencil, Plus, X } from 'lucide-react'
import { PRIO } from '../lib/model.js'
import { S, act, askExtension, askUpdate, can, canReg, canSee, delsOf, expected, fixInc, judges, kids, lag, missing, nexts, outOk, paused, project, progress, riskWhy, saveDaily, settleExt, status } from '../lib/engine.js'
import { impact, isCritical, slackMap } from '../lib/analysis.js'
import { diff, fd, fdy, pct, plural } from '../lib/dates.js'
import { Bar, Chip, Empty, Field, Dock, NumIn, Panel, Tabs, useUI } from './kit.jsx'
import Steps, { Cards } from './Steps.jsx'
import { Outs } from './Deliver.jsx'

function situation(a, s) {
  const left = a.en ? diff(S.day, a.en) : 0, need = a.out.filter((o) => !outOk(a, o)).length
  if (s === 'done') return `Cumplida el ${fdy(a.done)}, con todos sus entregables aprobados.${lag(a) == null ? '' : lag(a) > 0 ? ` Se entregó con ${plural(lag(a), 'día', 'días')} de atraso.` : ' Se entregó a tiempo.'}`
  if (s === 'rev') return 'Todos los entregables están presentados y esperan revisión.'
  if (s === 'obs') return 'Un entregable fue observado o rechazado. Hay que presentar una versión corregida.'
  if (s === 'nodate') return `Falta completar: ${missing(a).join(', ')}.`
  if (s === 'pend') return `Empieza el ${fdy(a.st)}.`
  if (s === 'late') return `Venció hace ${plural(-left, 'día', 'días')}. ${need ? `${need === 1 ? 'Falta' : 'Faltan'} aprobar ${plural(need, 'entregable', 'entregables')}.` : ''}`
  if (paused(a)) return `En pausa según el Gantt. Se retoma el ${fd(a.bl.find(([i]) => i > S.day)[0])}.`
  return `${left ? `Quedan ${plural(left, 'día', 'días')}` : 'Vence hoy'}. ${s === 'risk' ? { block: 'Tiene un bloqueo abierto.', gap: 'Va muy por debajo de lo previsto.', near: 'Falta presentar todos sus entregables.' }[riskWhy(a)] || 'Una subactividad necesita atención.' : 'Va según lo previsto.'}`
}

export function DailyForm({ a, onDone }) {
  const { toast } = useUI()
  const [f, setF] = useState({ prog: Math.round(a.prog / 5) * 5, done: '', todo: '', kind: '', inc: '', why: '', next: '', evid: '' }), [turn, setTurn] = useState(0)
  const set = (p) => setF({ ...f, ...p }), T = (k, l, ph) => <Field label={l}><textarea rows="2" className="field-area font-normal" placeholder={ph} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></Field>
  const steps = [
    { t: 'Avance', q: '¿Cómo va la actividad?', body: <>
      <div><p className="mb-1 text-3xl font-bold text-accent tabular-nums">{f.prog}%</p><input type="range" aria-label="Avance" min="0" max="100" step="5" value={f.prog} onChange={(e) => set({ prog: +e.target.value })} className="w-full accent-(--color-accent)" /><div className="mt-2 flex flex-wrap gap-1.5">{[25, 50, 75, 100].map((n) => <button key={n} type="button" aria-pressed={f.prog === n} className="btn min-h-9 aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white" onClick={() => set({ prog: n })}>{n}%</button>)}</div></div>
      {T('done', '¿Qué se hizo hoy?', 'Por ejemplo: se recibieron dos cotizaciones')}
    </> },
    { t: 'Dificultades', q: '¿Hubo alguna dificultad?', check: () => (f.kind && !f.inc.trim() ? 'Describe la incidencia o el bloqueo.' : ''), body: <>
      <Cards label="Elige una opción" value={f.kind} onChange={(kind) => set({ kind })} items={[['', 'Todo va bien'], ['Incidencia', 'Una incidencia', 'Hay un problema, pero se puede seguir.'], ['Bloqueo', 'Un bloqueo', 'No se puede seguir sin ayuda.']]} />
      {f.kind && T('inc', `Describe ${f.kind === 'Bloqueo' ? 'el bloqueo' : 'la incidencia'}`)}
      {(f.kind || ['late', 'risk'].includes(status(a))) && T('why', 'Motivo del retraso', 'Opcional')}
    </> },
    { t: 'Qué sigue', q: '¿Qué sigue ahora?', d: 'Todo este paso es opcional.', body: <>
      {T('todo', '¿Qué falta?')}{T('next', 'Próxima acción')}
      <Field label="Evidencia" hint={f.evid}><input type="file" className="text-sm font-normal" onChange={(e) => set({ evid: e.target.files[0]?.name || '' })} /></Field>
    </> },
  ]
  const save = () => { const m = saveDaily(a, f); if (!/guardado/.test(m)) return m; toast(m); setF({ prog: a.prog, done: '', todo: '', kind: '', inc: '', why: '', next: '', evid: '' }); setTurn(turn + 1); onDone?.() }
  return <Steps key={turn} inline anytime steps={steps} save={save} saveText="Guardar avance" />
}
function Extension({ a }) {
  const { toast } = useUI(), [on, setOn] = useState(false), [en, setEn] = useState(''), [why, setWhy] = useState('')
  const L = S.exts.filter((e) => e.act === a.id), wait = L.find((e) => !e.st)
  return (
    <div className="grid gap-3">
      {L.map((e) => <div key={e.id} className="rounded-lg border border-line p-3"><p><b className="font-semibold">Ampliación al {fd(e.en)}</b>, pedida por {e.by} el {fd(e.d)}</p><p className="text-sm text-mute">{e.why}</p>
        {!e.st && a.done ? <p className="mt-1 text-sm">Sin efecto: la actividad ya se cumplió</p> : e.st ? <p className="mt-1 text-sm">{e.st === 'ok' ? 'Aprobada' : 'Rechazada'} por {e.by2}</p> : can('extend') ? <div className="mt-2 flex gap-2"><button className="btn btn-main min-h-9" onClick={() => toast(settleExt(e, true, ''))}>Aprobar ampliación</button><button className="btn min-h-9" onClick={() => toast(settleExt(e, false, ''))}>Rechazar</button></div> : <p className="mt-1 text-sm">Por decidir</p>}</div>)}
      {!wait && a.en && canReg(a) && (on ? (
        <form className="grid gap-3 rounded-lg bg-bg p-4" onSubmit={(e) => { e.preventDefault(); const m = askExtension(a, en, why); toast(m); if (/enviada/.test(m)) { setOn(false); setWhy('') } }}>
          <Field label="Nueva fecha de fin" hint={`Hoy vence el ${fdy(a.en)}.`}><input type="date" className="field font-normal" value={en} onChange={(e) => setEn(e.target.value)} /></Field>
          <Field label="Motivo"><textarea rows="2" className="field-area font-normal" value={why} onChange={(e) => setWhy(e.target.value)} /></Field>
          <div className="flex gap-2"><button className="btn btn-main">Enviar solicitud</button><button type="button" className="btn" onClick={() => setOn(false)}>Cancelar</button></div>
        </form>
      ) : <button className="btn justify-self-start" onClick={() => setOn(true)}>Pedir ampliación de plazo</button>)}
    </div>
  )
}

/** Por dónde va la actividad y a quién le toca ahora. */
function Path({ a, wide }) {
  const s = status(a), d = delsOf(a)[0], own = a.own.join(', '), going = a.prog > 0 || !!d || (a.st && a.st <= S.day), n = a.done ? 5 : !a.own.length ? 0 : s === 'rev' ? 3 : s === 'obs' ? 2 : going ? 1 : 0
  const turn = a.done ? '' : n === 3 ? judges(a).slice(0, 2).join(' o ') : own
  const L = [['Asignada', own || 'Falta un responsable'], ['En trabajo', a.upd ? `${pct(a.prog)} al ${fd(a.upd)}` : a.st && a.st > S.day ? `Empieza el ${fd(a.st)}` : 'Aún sin avances'], ['Presentada', n === 2 ? 'Hay que corregir y volver a presentar' : d ? `${d.by}, versión ${d.v}, ${fd(d.d)}` : 'Falta presentar'], ['Revisada', d?.j ? `${d.j.by} ${{ ok: 'aprobó', obs: 'observó', rej: 'rechazó' }[d.st] || 'revisó'}, ${fd(d.j.d)}` : n === 3 ? 'En espera' : 'Pendiente'], ['Cumplida', a.done ? fdy(a.done) : a.en ? `Vence el ${fd(a.en)}` : 'Sin fecha']]
  return (
    <div>
      <ol className={wide ? 'grid gap-4 sm:grid-cols-5' : 'grid gap-3'}>{L.map(([t, x], k) => (
        <li key={t} aria-current={k === n ? 'step' : undefined} className={wide ? 'flex gap-3 sm:block' : 'flex gap-3'}>
          <span key={`${k < n}${k === n}`} className={`popin grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${k < n ? 'bg-done text-white' : k === n ? 'bg-accent text-white' : 'bg-bg text-mute'}`}>{k < n ? <Check size={16} aria-label="Hecho" /> : k + 1}</span>
          <span className={`min-w-0 ${wide ? 'sm:mt-2 sm:block' : ''}`}><b className={`block font-semibold ${k > n ? 'text-mute' : ''}`}>{t}</b><span className="block text-sm wrap-anywhere text-mute">{x}</span></span>
        </li>
      ))}</ol>
      {turn && <p className="mt-4 rounded-lg bg-accent/10 px-3 py-2.5"><b className="font-semibold">Ahora le toca a {turn}.</b> {n === 3 ? 'Debe revisar lo presentado.' : n === 2 ? 'Debe corregir y volver a presentar.' : n === 1 ? 'Debe avanzar y presentar los entregables.' : `${a.st ? `Empieza el ${fdy(a.st)}.` : 'Falta definir la fecha.'}`}</p>}
    </div>
  )
}
/** Una actividad: resumida en el panel lateral, o completa (`full`) en su propia pantalla. */
export default function Detail({ id, tab: first, onClose, full }) {
  const { toast, open, edit, go } = useUI()
  const [tab, setTab] = useState(first || 'res'), [n, setN] = useState(3)
  const a = act(id)
  const s = status(a), p = progress(a), K = kids(a), D = S.daily.filter((d) => d.act === id), H = S.hist.filter((h) => h.act === id), slack = slackMap(), sl = slack.get(id)
  const effect = a.en && !a.done ? impact(a, n) : null, seen = (x) => x && canSee(x)
  const list = (T, L) => L.length > 0 && <div><h3 className="mb-1 font-semibold">{T}</h3><ul className="divide-y divide-line">{L.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-2">{seen(x) ? <button className="link" onClick={() => open(x.id)}>{x.name}</button> : <span>{x.name}</span>}<Chip s={status(x)} /></li>)}</ul></div>
  const head = (
        <div>
          <div className="flex items-start justify-between gap-3"><p className="text-sm text-mute">{project(a.p).name}, {a.area}{a.sec !== a.area ? `, ${a.sec}` : ''}</p>{!full && <button onClick={onClose} aria-label="Cerrar" className="-mt-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-lg hover:bg-bg"><X size={20} /></button>}</div>
          <h2 className="mb-3 text-xl font-bold text-balance">{a.name}</h2>
          <div className="flex flex-wrap gap-2"><Chip s={s} />{isCritical(a, slack) && <Chip s="late">Crítica</Chip>}{a.conf && <Chip s="pend">Confidencial</Chip>}</div>
          <p className="mt-3">{situation(a, s)}</p>
          <div className="mt-4 mb-2 flex justify-between text-sm"><span>Avance real <b className="tabular-nums">{pct(p)}</b></span>{a.st && <span className="text-mute">Planificado a hoy {pct(expected(a))}</span>}</div>
          <Bar value={p} mark={a.st ? expected(a) : null} s={s} />
          {(!full || ((can('acts') || can('ask')) && !a.done)) && <div className="mt-4 flex flex-wrap gap-2">
            {!full && <button className="btn btn-main" onClick={() => go(`actividad?${id}`)}><Maximize2 size={16} /> Ver completa</button>}
            {can('acts') && !a.done && <button className="btn" onClick={() => edit(id)}><Pencil size={16} /> Editar</button>}
            {can('acts') && !a.done && !a.up && (K.length > 0 || !delsOf(a).length) && <button className="btn" onClick={() => edit(null, { up: id })}><Plus size={16} /> Subactividad</button>}
            {can('ask') && !a.done && <button className="btn" onClick={() => toast(askUpdate(a))}>Pedir avance</button>}
          </div>}
        </div>
  )
  const parts = {
    res: <>
          <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-4 gap-y-2">
            {a.desc && <><dt className="text-mute">Descripción</dt><dd>{a.desc}</dd></>}
            <dt className="text-mute">Responsables</dt><dd>{a.own.join(', ') || 'Sin asignar'}</dd>
            <dt className="text-mute">Suplente</dt><dd>{a.sub || 'Sin suplente'}</dd>
            <dt className="text-mute">Supervisor</dt><dd>{a.sup || 'Sin supervisor'}</dd>
            <dt className="text-mute">Fechas</dt><dd>{a.bl.length ? a.bl.map(([i, f]) => <div key={i}>{fdy(i)} a {fdy(f)}</div>) : 'Sin fecha en el Gantt'}</dd>
            <dt className="text-mute">Prioridad</dt><dd>{PRIO[a.prio]}</dd>
            {sl != null && <><dt className="text-mute">Holgura</dt><dd>{sl > 0 ? `${plural(sl, 'día', 'días')} sin afectar a otras ni al evento` : 'Ninguna'}</dd></>}
            <dt className="text-mute">Último avance</dt><dd>{a.upd ? fdy(a.upd) : 'Ninguno'}</dd>
            <dt className="text-mute">Alertas enviadas</dt><dd>{a.al || 0}</dd>
          </dl>
          {list('Subactividades', K)}{list('Depende de', a.req.map(act).filter(Boolean))}{list('Habilita', nexts(a))}
          {effect && can('all') && <div className="rounded-lg bg-bg p-4"><label className="flex flex-wrap items-center gap-2 font-medium">Si se retrasa<NumIn max={90} className="w-20" aria-label="Días de retraso" value={n} onChange={setN} />{n === 1 ? 'día' : 'días'}</label>
            <p className="mt-2">{effect.list.length ? `Se ${effect.list.length === 1 ? 'mueve 1 actividad' : `mueven ${effect.list.length} actividades`}: ${effect.list.filter((x) => seen(x.a)).slice(0, 4).map((x) => `${x.a.name} (${plural(x.d, 'día', 'días')})`).join(', ')}.` : 'No mueve ninguna otra actividad.'} {effect.crosses.length ? `${plural(effect.crosses.length, 'actividad cruzaría', 'actividades cruzarían')} la fecha del evento.` : ''}</p></div>}
          <Extension a={a} />
        </>,
    ent: <><p className="text-sm text-mute">La actividad se completa cuando todos estos entregables están aprobados, no al llegar a 100%.</p><Outs a={a} /></>,
    seg: <>
          {canReg(a) && <DailyForm key={a.id} a={a} />}
          {D.length ? <ul className="divide-y divide-line">{D.map((d) => <li key={d.id} className="py-3"><p><b className="font-semibold">{fdy(d.d)}</b>, {d.by}. Avance {d.prog}%</p>
            {[['Hecho', d.done], ['Falta', d.todo], ['Motivo del retraso', d.why], ['Próxima acción', d.next], ['Evidencia', d.evid]].map(([l, v]) => v && <p key={l} className="text-sm"><span className="text-mute">{l}:</span> {v}</p>)}
            {d.kind && <div className="mt-1 flex flex-wrap items-center gap-2 text-sm"><Chip s={d.fixed ? 'done' : 'late'}>{d.kind}</Chip>{d.inc}{d.fixed && <span className="text-mute">Resuelto el {fd(d.fixed)}</span>}{!d.fixed && (canReg(a) || can('acts')) && <button className="btn min-h-8" onClick={() => toast(fixInc(d))}>Marcar como resuelto</button>}</div>}</li>)}</ul> : <Empty>Aún no hay avances registrados.</Empty>}
        </>,
    his: (H.length ? <ul className="divide-y divide-line">{H.map((h, i) => <li key={i} className="py-2.5">{h.txt}<span className="block text-sm text-mute">{h.user}, {fdy(h.d)}</span></li>)}</ul> : <Empty>Sin cambios registrados.</Empty>),
  }
  if (full) return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <button className="btn min-h-9 justify-self-start" onClick={onClose}><ArrowLeft size={16} aria-hidden /> Volver</button>
      <Panel>{head}</Panel>
      {!K.length && <Panel title="Recorrido"><Path a={a} wide /></Panel>}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Panel title="Datos"><div className="grid gap-5">{parts.res}</div></Panel><Panel title="Historial" note={H.length || null}><div className="max-h-[420px] overflow-y-auto">{parts.his}</div></Panel></div>
        {!K.length && <div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Panel title="Entregables"><div className="grid gap-4">{parts.ent}</div></Panel><Panel title="Seguimiento" note={D.length || null}><div className="grid gap-4">{parts.seg}</div></Panel></div>}
      </div>
    </div>
  )
  return (
    <Dock title={a.name} onClose={onClose}>{() => (
      <div className="grid gap-5">
        {head}
        <Tabs label="Secciones" value={tab} onChange={setTab} items={[['res', 'Resumen'], ...(K.length ? [] : [['ent', 'Entregables', delsOf(a).length || null], ['seg', 'Seguimiento', D.length || null]]), ['his', 'Historial', H.length || null]]} />
        {tab === 'res' && !K.length && <Path a={a} />}
        {parts[tab]}
      </div>
    )}</Dock>
  )
}
