import { useMemo } from 'react'
import { CircleCheck, Clock, FileText, Flag, ListChecks, Play, Plus, TrendingUp } from 'lucide-react'
import { DSTATUS } from '../lib/model.js'
import { S, act, atZero, can, canJudge, getVersion, isMine, leaves, me, pendingExts, planLeft, project, settleExt, status, summary, visible } from '../lib/engine.js'
import { advice, attention, byArea, byOwner, curve, dueWithin, isCritical, kpis, riskLevel, slackMap } from '../lib/analysis.js'
import { diff, fd, fdl, pct, plural } from '../lib/dates.js'
import { Building } from './Proyectos.jsx'
import { ActLink, ActList, Avatar, Chip, Dot, Empty, Filters, Num, Panel, applyFilters, isFiltered, tone, useFilters, useUI } from '../ui/kit.jsx'
import { Compliance, Kpis, SCurve, StatusBar } from '../ui/charts.jsx'
import { Version } from '../ui/Deliver.jsx'

const title = ({ late, risk, obs }) => (late ? `${plural(late, 'actividad vencida', 'actividades vencidas')}${risk ? ` y ${risk} en riesgo` : ''}` : risk ? `${plural(risk, 'actividad en riesgo', 'actividades en riesgo')}, ninguna vencida` : obs ? `${plural(obs, 'actividad observada', 'actividades observadas')}` : 'Todo avanza según lo previsto')

export default function Inicio() {
  const { go, open, toast, edit } = useUI(), u = me(), [f, set] = useFilters()
  const v = getVersion(), all = useMemo(visible, [v, S.u, S.cur])
  if (u.role === 'res') return <Own all={all} u={u} />
  const L = applyFilters(all, f), k = summary(L), att = attention(L), due = dueWithin(L, 14), slack = slackMap(), crit = L.filter((a) => isCritical(a, slack)).sort((a, b) => (a.en < b.en ? -1 : 1))
  const ids = new Set(L.map((a) => a.id)), wait = S.dels.filter((d) => d.st === 'rev' && ids.has(d.act)), mine = wait.filter((d) => canJudge(act(d.act))), exts = pendingExts(L)
  const p = project(S.cur), risk = riskLevel(L), exact = !f.q && !f.who && !f.st && !f.from && !f.to && u.pr === 'all' && can('conf'), tips = advice(L), dif = Math.round(k.real) - Math.round(k.plan)
  const facts = [[k.n, 'actividades', ListChecks, 'accent', 'gantt'], [k.c.done, 'cumplidas', CircleCheck, 'done', 'gantt?done'], [k.c.pend + k.c.nodate, 'pendientes o sin datos', Clock, 'pend', 'gantt?pend,nodate'], [wait.length, 'entregables por revisar', FileText, 'rev', 'entregables?rev'], [crit.length, 'críticas', Flag, 'late', 'gantt?criticas']]
  return (
    <div className="grid gap-4">
      <Hero p={p} over={p ? p.name : S.projects.length ? 'Todos los proyectos' : 'Cámara de Comercio de Lima'} title={all.length ? title(k.c) : 'Aún no hay actividades'}>{!atZero() && all.length > 0 && <p className="mt-3 flex flex-wrap items-center gap-2 text-white/85">Riesgo del proyecto <span className="chip bg-white! text-ink!"><Dot s={risk.s} className="mr-1.5" />{risk.l}</span></p>}</Hero>
      <Facts items={facts} />
      {p?.plan && <Panel title="Armado del plan"><Building p={p} /></Panel>}
      {all.length > 0 && <Filters f={f} set={set} L={all} search={false} />}
      {!L.length && all.length > 0 && <Panel><Empty>{isFiltered(f) ? 'Ninguna actividad coincide con los filtros.' : 'No hay actividades.'}</Empty></Panel>}
      {!all.length && p && !p.plan && <Panel title="Este proyecto está vacío"><p>{can('acts') ? 'Elige una plantilla, importa tu Excel o crea las actividades una por una.' : 'Quien coordina el proyecto todavía no agrega actividades.'}</p>{can('acts') && <div className="mt-4 flex flex-wrap gap-2">{can('projects') && <button className="btn btn-main" onClick={() => go(`proyectos?${p.id}`)}>Elegir una plantilla</button>}<button className="btn" onClick={() => edit(null)}>Crear una actividad</button></div>}</Panel>}
      {L.length > 0 && <>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Panel title="Avance planificado y real" note={dif ? `${plural(Math.abs(dif), 'punto', 'puntos')} por ${dif > 0 ? 'encima' : 'debajo'} de lo previsto` : 'Según lo previsto'}><SCurve data={curve(L, f.area, exact)} event={p?.event} />{!exact && <p className="text-sm text-mute">Con estos filtros solo se conoce el avance real de hoy.</p>}</Panel>
          <Panel title="Qué recomienda el asistente" note="Claude, simulado">{tips.length ? <ul className="divide-y divide-line">{tips.slice(0, 5).map((r) => <li key={r.t} className="py-2.5">{r.ids.length === 1 ? <button className="link font-normal" onClick={() => open(r.ids[0])}>{r.t}</button> : r.t}</li>)}</ul> : <Empty>No hay desviaciones que corregir.</Empty>}<button className="btn mt-2" onClick={() => go('asistente')}>Preguntar al asistente</button></Panel>
        </div>
        <Recent ids={ids} />
        <Panel title="Indicadores del plan" note={`${kpis(L).filter((x) => x.ok).length} de 6 en meta`}><Kpis wide rows={kpis(L)} /></Panel>
        <Panel title="Actividades por estado" note="Toca un estado para filtrar"><StatusBar c={k.c} n={k.n} picked={f.st} onPick={(s) => set({ st: f.st === s ? '' : s })} /></Panel>
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <Panel title="Atender primero" note={att.length || null}><ActList items={att} empty="No hay actividades vencidas, observadas ni en riesgo." /></Panel>
            {mine.length > 0 && <Panel title="Esperan tu decisión" note={mine.length}><div className="divide-y divide-line">{mine.slice(0, 4).map((d) => <Version key={d.id} d={d} head={<p className="text-sm text-mute"><ActLink id={d.act} /></p>} />)}</div>{mine.length > 4 && <button className="btn mt-2" onClick={() => go('entregables?rev')}>Ver los {mine.length}</button>}</Panel>}
            {can('extend') && exts.length > 0 && <Panel title="Ampliaciones de plazo por decidir" note={exts.length}><ul className="divide-y divide-line">{exts.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1 basis-60"><ActLink id={e.act} /><p className="text-sm text-mute">{e.by}: del {fd(e.from)} al {fd(e.en)}. {e.why}</p></div><button className="btn btn-main min-h-9" onClick={() => toast(settleExt(e, true, ''))}>Aprobar</button><button className="btn min-h-9" onClick={() => toast(settleExt(e, false, ''))}>Rechazar</button></li>)}</ul></Panel>}
            <Panel title="Próximos vencimientos" note="14 días"><ActList items={due} empty="Nada vence en los próximos 14 días." /></Panel>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <Panel title="Avance por área" note="Real frente a lo previsto"><Compliance rows={byArea(L)} picked={f.area} onPick={(a) => set({ area: f.area === a ? '' : a })} /></Panel>
            <Panel title="Avance por responsable"><Compliance rows={byOwner(L)} max={6} picked={f.who === '-' ? 'Sin asignar' : f.who} onPick={(w) => { const x = w === 'Sin asignar' ? '-' : w; set({ who: f.who === x ? '' : x }) }} /></Panel>
            <Panel title="Actividades críticas" note={`Holgura de ${S.rules.slack} días o menos`}><ActList items={crit} max={5} empty="No hay actividades críticas abiertas." /></Panel>
          </div>
        </div>
      </>}
    </div>
  )
}
/** Lo que acaba de pasar: crece mientras avanza la simulación. */
function Recent({ ids }) {
  const L = S.hist.filter((h) => ids.has(h.act)).slice(0, 5)
  return <Panel title="Lo último que pasó" note={L.length ? fdl(S.day) : null}>{L.length ? <ul className="divide-y divide-line">{L.map((h) => <li key={h.id} className="flex items-center gap-3 py-2.5"><Avatar name={h.user} /><span className="min-w-0 flex-1"><span className="block">{h.txt}</span><span className="block text-sm text-mute"><ActLink id={h.act} />. {h.user}, {fd(h.d)}</span></span></li>)}</ul> : <Empty>Aún no hay movimientos. Aparecerán aquí al simular los días.</Empty>}</Panel>
}
/** Portada con los colores de la CCL y la cuenta regresiva al evento. */
function Hero({ p, over, title, children }) {
  const { play, go } = useUI(), zero = atZero(), none = !S.projects.length, b = planLeft(p), full = S.acts.length > 0
  const left = p?.event ? diff(S.day, p.event) : null, done = p?.event ? Math.max(0, Math.min(100, (100 * diff(p.st, S.day)) / (diff(p.st, p.event) || 1))) : 0
  return (
    <header className="grid items-center gap-x-10 gap-y-6 rounded-xl bg-navy p-5 text-white sm:p-7 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div><p className="text-white/80">{over}</p><h1 className="mt-1 text-[26px] leading-tight font-bold text-balance sm:text-[34px]">{none ? 'Empieza tu primer evento' : zero && (b || full) ? 'Todo listo para empezar' : title}</h1>{children}{(none || (zero && (b || full))) && <><p className="mt-3 max-w-[56ch] text-white/85">{none ? 'Todavía no hay nada. Al simular, el equipo crea una feria de ejemplo y va agregando sus actividades, avances y entregables.' : b ? `Al simular, el equipo agrega ${b.got ? 'las actividades que faltan' : `las ${b.n} actividades del plan`} poco a poco y empieza a trabajarlas.` : 'El plan ya está cargado y nadie ha empezado. Simula los días y mira cómo se suman avances, entregables y alertas.'}</p>
        <div className="mt-4 flex flex-wrap gap-2"><button className="btn border-gold bg-gold text-navy hover:border-gold hover:brightness-105" onClick={play}><Play size={16} aria-hidden /> Simular en vivo</button>{none && can('projects') && <button className="btn border-white/40 bg-transparent text-white hover:border-white hover:bg-white/10" onClick={() => go('proyectos?nuevo')}><Plus size={16} aria-hidden /> Crear mi evento</button>}</div></>}</div>
      {left != null && <div>
        <p className="flex items-baseline gap-2.5">{left > 0 ? <><b className="text-5xl leading-none font-bold text-gold tabular-nums" style={{ fontStretch: '115%' }}><Num value={left} /></b>{left === 1 ? 'día para el evento' : 'días para el evento'}</> : <b className="text-2xl font-bold text-gold">{left ? 'El evento ya empezó' : 'El evento es hoy'}</b>}</p>
        <div className="relative mt-4 h-2 rounded-full bg-white/20"><i className="grow block h-full rounded-full bg-gold" style={{ width: `${done}%` }} /></div>
        <p className="mt-2 flex justify-between text-sm text-white/80"><span>{fd(p.st)}</span><span>{fd(p.event)}</span></p>
      </div>}
    </header>
  )
}
/** Cifras del encabezado, en columnas iguales. [número, texto, ícono, color, ruta] */
const Facts = ({ items }) => <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">{items.map(([n, l, Icon, c, to], i) => <li key={l} className="animate-none! max-sm:last:odd:col-span-2"><a href={`#${to}`} style={{ '--d': `${i * 70}ms` }} className="tile flex h-full items-center gap-3 rounded-xl border border-transparent bg-surface p-3.5 hover:border-accent"><span key={n} className="avatar size-10" style={tone(c)}><Icon size={20} aria-hidden /></span><span className="min-w-0"><b className="block text-2xl leading-tight font-semibold tabular-nums">{typeof n === 'number' ? <Num value={n} /> : n}</b><span className="block text-sm leading-snug text-mute">{l}</span></span></a></li>)}</ul>
/** Inicio del responsable: qué hacer hoy. */
function Own({ all, u }) {
  const { go } = useUI(), L = all.filter((a) => isMine(a, u)), going = leaves(L).filter((a) => ['pro', 'rev'].includes(status(a))), next = leaves(L).filter((a) => status(a) === 'pend').sort((a, b) => (a.st < b.st ? -1 : 1)), loose = leaves(L).filter((a) => status(a) === 'nodate').sort((a, b) => b.prog - a.prog), k = summary(L), att = attention(L), due = dueWithin(L, 14).filter((a) => !att.includes(a))
  const ids = new Set(L.map((a) => a.id)), D = S.dels.filter((d) => ids.has(d.act)).slice(0, 5)
  return (
    <div className="grid gap-4">
      <Hero p={project(S.cur)} over={`${u.name}, ${fdl(S.day)}`} title={att.length ? `Tienes ${plural(att.length, 'actividad por atender', 'actividades por atender')}` : k.c.pro ? 'Vas al día' : 'No tienes nada urgente'} />
      <Facts items={[[k.n, 'a tu cargo', ListChecks, 'accent', 'mias'], [k.c.done, 'cumplidas', CircleCheck, 'done', 'mias?done'], [k.c.rev, 'en revisión', FileText, 'rev', 'entregables?rev'], [k.comply == null ? 'Sin datos' : pct(k.comply), 'de lo previsto a hoy', TrendingUp, 'risk', 'seguimiento']]} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Panel title="Atender primero" note={att.length || null}><ActList items={att} empty="Nada vencido, observado ni en riesgo." /></Panel>{due.length > 0 && <Panel title="Próximos vencimientos" note="14 días"><ActList items={due} /></Panel>}<Panel title="En curso" note={going.length || null}><ActList items={going} empty="No tienes actividades en curso." /></Panel>{next.length > 0 && <Panel title="Por empezar" note={next.length}><ActList items={next} max={4} /></Panel>}{loose.length > 0 && <Panel title="Sin fecha en el Gantt" note={loose.length}><ActList items={loose} max={5} /></Panel>}</div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Recent ids={ids} /><Panel title="Avance de hoy"><p className="mb-3">Registra qué hiciste, qué falta y si algo te bloquea.</p><button className="btn btn-main" onClick={() => go('seguimiento')}>Registrar avance</button></Panel>
          <Panel title="Tus últimos entregables">{D.length ? <ul className="divide-y divide-line">{D.map((d) => <li key={d.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0"><ActLink id={d.act} /><span className="block truncate text-sm text-mute">{d.name}</span></span><Chip s={{ rev: 'rev', ok: 'done', obs: 'obs', rej: 'late' }[d.st]}>{DSTATUS[d.st]}</Chip></li>)}</ul> : <Empty>Aún no presentas entregables.</Empty>}</Panel></div>
      </div>
    </div>
  )
}
