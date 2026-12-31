import { useMemo } from 'react'
import { DSTATUS } from '../lib/model.js'
import { S, act, can, canJudge, getVersion, isMine, leaves, me, pendingExts, project, settleExt, status, summary, visible } from '../lib/engine.js'
import { advice, attention, byArea, byOwner, curve, dueWithin, isCritical, kpis, riskLevel, slackMap } from '../lib/analysis.js'
import { diff, fd, fdl, pct, plural } from '../lib/dates.js'
import { ActLink, ActList, Chip, Empty, Filters, Panel, applyFilters, isFiltered, useFilters, useUI } from '../ui/kit.jsx'
import { Compliance, Kpis, SCurve, StatusBar } from '../ui/charts.jsx'
import { Version } from '../ui/Deliver.jsx'

const title = ({ late, risk, obs }) => (late ? `${plural(late, 'actividad vencida', 'actividades vencidas')}${risk ? ` y ${risk} en riesgo` : ''}` : risk ? `${plural(risk, 'actividad en riesgo', 'actividades en riesgo')}, ninguna vencida` : obs ? `${plural(obs, 'actividad observada', 'actividades observadas')}` : 'Todo avanza según lo previsto')

export default function Inicio() {
  const { go, open, toast } = useUI(), u = me(), [f, set] = useFilters()
  const v = getVersion(), all = useMemo(visible, [v, S.u, S.cur])
  if (u.role === 'res') return <Own all={all} u={u} />
  const L = applyFilters(all, f), k = summary(L), att = attention(L), due = dueWithin(L, 14), slack = slackMap(), crit = L.filter((a) => isCritical(a, slack)).sort((a, b) => (a.en < b.en ? -1 : 1))
  const ids = new Set(L.map((a) => a.id)), wait = S.dels.filter((d) => d.st === 'rev' && ids.has(d.act)), mine = wait.filter((d) => canJudge(act(d.act))), exts = pendingExts(L)
  const p = project(S.cur), risk = riskLevel(L), exact = !f.q && !f.who && !f.st && !f.from && !f.to && u.pr === 'all' && can('conf'), tips = advice(L), dif = Math.round(k.real) - Math.round(k.plan)
  const facts = [[k.n, 'actividades'], [k.c.done, 'cumplidas'], [k.c.pend + k.c.nodate, 'pendientes o sin datos'], [wait.length, 'entregables por revisar'], [crit.length, 'críticas']]
  return (
    <div className="grid gap-4">
      <header className="grid gap-5 pb-1 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="text-mute">{p ? p.name : 'Todos los proyectos'}{p?.event && p.event > S.day ? `, faltan ${diff(S.day, p.event)} días para el evento` : ''}</p>
          <h1 className="max-w-[24ch] text-3xl leading-tight font-bold text-balance sm:text-[40px]" style={{ fontStretch: '112%' }}>{title(k.c)}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2">Riesgo del proyecto <Chip s={risk.s}>{risk.l}</Chip></p>
        </div>
        <ul className="flex flex-wrap gap-x-8 gap-y-3">{facts.map(([n, l]) => <li key={l}><b className="block text-2xl leading-tight font-semibold tabular-nums">{n}</b><span className="text-sm text-mute">{l}</span></li>)}</ul>
      </header>
      <Filters f={f} set={set} L={all} search={false} />
      {!L.length && <Panel><Empty>{isFiltered(f) ? 'Ninguna actividad coincide con los filtros.' : 'Este proyecto aún no tiene actividades. Impórtalas desde Excel en Proyectos o créalas en el Cronograma Gantt.'}</Empty></Panel>}
      {L.length > 0 && <>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Panel title="Avance planificado y real" note={dif ? `${plural(Math.abs(dif), 'punto', 'puntos')} por ${dif > 0 ? 'encima' : 'debajo'} de lo previsto` : 'Según lo previsto'}><SCurve data={curve(L, f.area, exact)} event={p?.event} />{!exact && <p className="text-sm text-mute">Con estos filtros solo se conoce el avance real de hoy.</p>}</Panel>
          <Panel title="Qué recomienda el asistente" note="Claude, simulado">{tips.length ? <ul className="divide-y divide-line">{tips.slice(0, 5).map((r) => <li key={r.t} className="py-2.5">{r.ids.length === 1 ? <button className="link font-normal" onClick={() => open(r.ids[0])}>{r.t}</button> : r.t}</li>)}</ul> : <Empty>No hay desviaciones que corregir.</Empty>}<button className="btn mt-2" onClick={() => go('asistente')}>Preguntar al asistente</button></Panel>
        </div>
        <Panel title="Indicadores del plan" note={`${kpis(L).filter((x) => x.ok).length} de 6 en meta`}><Kpis rows={kpis(L)} /></Panel>
        <Panel title="Actividades por estado" note="Toca un estado para filtrar"><StatusBar c={k.c} n={k.n} picked={f.st} onPick={(s) => set({ st: f.st === s ? '' : s })} /></Panel>
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="grid gap-4">
            <Panel title="Atender primero" note={att.length || null}><ActList items={att} empty="No hay actividades vencidas, observadas ni en riesgo." /></Panel>
            {mine.length > 0 && <Panel title="Esperan tu decisión" note={mine.length}><div className="divide-y divide-line">{mine.slice(0, 4).map((d) => <Version key={d.id} d={d} head={<p className="text-sm text-mute"><ActLink id={d.act} /></p>} />)}</div>{mine.length > 4 && <button className="btn mt-2" onClick={() => go('entregables?rev')}>Ver los {mine.length}</button>}</Panel>}
            {can('extend') && exts.length > 0 && <Panel title="Ampliaciones de plazo por decidir" note={exts.length}><ul className="divide-y divide-line">{exts.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1 basis-60"><ActLink id={e.act} /><p className="text-sm text-mute">{e.by}: del {fd(e.from)} al {fd(e.en)}. {e.why}</p></div><button className="btn btn-main min-h-9" onClick={() => toast(settleExt(e, true, ''))}>Aprobar</button><button className="btn min-h-9" onClick={() => toast(settleExt(e, false, ''))}>Rechazar</button></li>)}</ul></Panel>}
            <Panel title="Próximos vencimientos" note="14 días"><ActList items={due} empty="Nada vence en los próximos 14 días." /></Panel>
          </div>
          <div className="grid gap-4">
            <Panel title="Avance por área" note="Real frente a lo previsto"><Compliance rows={byArea(L)} picked={f.area} onPick={(a) => set({ area: f.area === a ? '' : a })} /></Panel>
            <Panel title="Avance por responsable"><Compliance rows={byOwner(L)} max={6} picked={f.who === '-' ? 'Sin asignar' : f.who} onPick={(w) => { const x = w === 'Sin asignar' ? '-' : w; set({ who: f.who === x ? '' : x }) }} /></Panel>
            <Panel title="Actividades críticas" note={`Holgura de ${S.rules.slack} días o menos`}><ActList items={crit} max={5} empty="No hay actividades críticas abiertas." /></Panel>
          </div>
        </div>
      </>}
    </div>
  )
}
/** Inicio del responsable: qué hacer hoy. */
function Own({ all, u }) {
  const { go } = useUI(), L = all.filter((a) => isMine(a, u)), going = leaves(L).filter((a) => ['pro', 'rev'].includes(status(a))), next = leaves(L).filter((a) => status(a) === 'pend').sort((a, b) => (a.st < b.st ? -1 : 1)), loose = leaves(L).filter((a) => status(a) === 'nodate').sort((a, b) => b.prog - a.prog), k = summary(L), att = attention(L), due = dueWithin(L, 14).filter((a) => !att.includes(a))
  const ids = new Set(L.map((a) => a.id)), D = S.dels.filter((d) => ids.has(d.act)).slice(0, 5)
  return (
    <div className="grid gap-4">
      <header className="flex flex-wrap items-end justify-between gap-5 pb-1">
        <div><p className="text-mute">{u.name}, {fdl(S.day)}</p><h1 className="max-w-[24ch] text-3xl leading-tight font-bold text-balance sm:text-[40px]" style={{ fontStretch: '112%' }}>{att.length ? `Tienes ${plural(att.length, 'actividad por atender', 'actividades por atender')}` : k.c.pro ? 'Vas al día' : 'No tienes nada urgente'}</h1></div>
        <ul className="flex flex-wrap gap-x-8 gap-y-3">{[[k.n, 'a tu cargo'], [k.c.done, 'cumplidas'], [k.c.rev, 'en revisión'], [k.comply == null ? 'Sin datos' : pct(k.comply), 'de lo previsto a hoy']].map(([n, l]) => <li key={l}><b className="block text-2xl leading-tight font-semibold tabular-nums">{n}</b><span className="text-sm text-mute">{l}</span></li>)}</ul>
      </header>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid gap-4"><Panel title="Atender primero" note={att.length || null}><ActList items={att} empty="Nada vencido, observado ni en riesgo." /></Panel>{due.length > 0 && <Panel title="Próximos vencimientos" note="14 días"><ActList items={due} /></Panel>}<Panel title="En curso" note={going.length || null}><ActList items={going} empty="No tienes actividades en curso." /></Panel>{next.length > 0 && <Panel title="Por empezar" note={next.length}><ActList items={next} max={4} /></Panel>}{loose.length > 0 && <Panel title="Sin fecha en el Gantt" note={loose.length}><ActList items={loose} max={5} /></Panel>}</div>
        <div className="grid gap-4"><Panel title="Avance de hoy"><p className="mb-3">Registra qué hiciste, qué falta y si algo te bloquea.</p><button className="btn btn-main" onClick={() => go('seguimiento')}>Registrar avance</button></Panel>
          <Panel title="Tus últimos entregables">{D.length ? <ul className="divide-y divide-line">{D.map((d) => <li key={d.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0"><ActLink id={d.act} /><span className="block truncate text-sm text-mute">{d.name}</span></span><Chip s={{ rev: 'rev', ok: 'done', obs: 'obs', rej: 'late' }[d.st]}>{DSTATUS[d.st]}</Chip></li>)}</ul> : <Empty>Aún no presentas entregables.</Empty>}</Panel></div>
      </div>
    </div>
  )
}
