import { useState } from 'react'
import { ACTS, AGENTS, FAIRS } from '../lib/catalog.js'
import { S, acts, attention, clearChat, docsOf, dueWithin, effectiveness, fairKeys, newReport, reportText, runAgent, say, sendReport, status } from '../lib/engine.js'
import { answer, QUESTIONS } from '../lib/answers.js'
import { fd, fdl, pct, pd, plural } from '../lib/dates.js'
import { Bar, Chip, Empty, Page, Panel, Row, useUI } from '../ui/kit.jsx'

export function Indicadores() {
  return (
    <Page title="Indicadores" sub="Qué tan bien funciona el proceso, comparado con la meta de cada indicador.">
      <Panel><ul className="divide-y divide-line">{effectiveness().map(([d, l, v, goal, u]) => {
        const none = v == null, ok = !none && (u === 'n' ? v <= goal : v >= goal)
        return (
          <li key={d} className="grid items-center gap-x-6 gap-y-2 py-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_110px]">
            <div><b className="font-semibold">{l}</b><p className="text-sm text-mute">{d}</p></div>
            <div><div className="mb-1.5 flex justify-between"><b className="text-lg font-semibold tabular-nums">{none ? 'Sin datos' : u === 'n' ? v : pct(v)}</b><span className="text-sm text-mute">Meta {u === 'n' ? goal : `${goal}%`}</span></div>{u === '%' && !none && <Bar value={v} mark={goal} s={ok ? 'done' : 'risk'} />}</div>
            <div className="md:justify-self-end">{!none && <Chip s={ok ? 'done' : 'risk'}>{ok ? 'Cumple' : 'Por mejorar'}</Chip>}</div>
          </li>
        )
      })}</ul></Panel>
    </Page>
  )
}

export function Reportes() {
  const { toast, open } = useUI()
  const [id, setId] = useState(null)
  const r = S.reports.find((x) => x.id === id) || S.reports[0]
  const copy = () => navigator.clipboard.writeText(reportText(r)).then(() => toast('Informe copiado.'), () => toast('El navegador no permitió copiar.'))
  return (
    <Page title="Reportes" sub="Informes diarios, semanales y gerenciales de ambas ferias." actions={<button className="btn btn-main" onClick={() => { newReport(); setId(null); toast('Informe generado.') }}>Generar informe gerencial</button>}>
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Panel title="Historial"><ul className="max-h-60 overflow-auto lg:max-h-[65dvh]">{S.reports.map((x) => <li key={x.id}><button aria-pressed={x === r} onClick={() => setId(x.id)} className="w-full rounded-md px-2 py-2 text-left hover:bg-bg aria-pressed:bg-bg aria-pressed:font-semibold">{x.kind}<span className="block text-sm font-normal text-mute">{fdl(pd(x.date))}</span></button></li>)}</ul></Panel>
        <Panel title={`Informe ${r.kind.toLowerCase()}, ${fdl(pd(r.date))}`} action={<div className="flex gap-2"><button className="btn min-h-9" onClick={copy}>Copiar</button><button className="btn min-h-9" disabled={!!r.sent} onClick={() => { sendReport(r); toast('Aviso a Gerencia registrado (simulado).') }}>{r.sent ? 'Aviso registrado' : 'Avisar a Gerencia'}</button></div>}>
          <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">{Object.entries(r.K).map(([f, k]) => <div key={f}><h3 className="mb-1 font-semibold">{FAIRS[f].name}</h3><Row label="Completadas" value={`${k.c.done} de ${k.n}`} /><Row label="Retrasadas" value={k.c.late} /><Row label="En riesgo" value={k.c.risk} /><Row label="Cumplimiento del plan" value={`${k.cum}%`} /><Row label="Stands (ejemplo)" value={`${r.m[f].ss} de ${r.m[f].sg}`} /></div>)}</div>
          <h3 className="mt-6 mb-1 font-semibold">Requerían atención ese día</h3>
          {r.att.length ? <ul className="divide-y divide-line">{r.att.map(([i, s]) => <li key={i} className="flex items-center justify-between gap-3 py-2.5"><span><button className="link" onClick={() => open(i)}>{ACTS[i].name}</button><span className="block text-sm text-mute">{ACTS[i].own}, {FAIRS[ACTS[i].f].name}</span></span><Chip s={s} /></li>)}</ul> : <Empty>Ninguna actividad.</Empty>}
        </Panel>
      </div>
    </Page>
  )
}

export function Asistente() {
  const { open } = useUI()
  const [q, setQ] = useState('')
  const ask = (t) => { if (t.trim()) { say(t.trim(), answer(t)); setQ('') } }
  return (
    <Page title="Asistente" sub="Responde con los datos del cronograma. Usa reglas fijas, todavía no un modelo de IA." actions={S.chat.length > 0 && <button className="btn" onClick={clearChat}>Limpiar</button>}>
      <Panel>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(q) }}><input className="field min-w-0 flex-1" aria-label="Tu pregunta" placeholder="Escribe tu pregunta" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn btn-main">Preguntar</button></form>
        <div className="mt-3 flex flex-wrap gap-2">{QUESTIONS.map((t) => <button key={t} className="btn min-h-9 font-medium" onClick={() => ask(t)}>{t}</button>)}</div>
      </Panel>
      {[...S.chat].reverse().map((m, i) => <Panel key={S.chat.length - i} title={m.q}><p>{m.a.p}</p>{m.a.items?.length > 0 && <ul className="mt-2 divide-y divide-line">{m.a.items.map((x, j) => <li key={j} className="py-2.5">{x.id != null ? <button className="link" onClick={() => open(x.id)}>{x.text}</button> : x.text}{x.sub && <span className="block text-sm text-mute">{x.sub}</span>}</li>)}</ul>}</Panel>)}
    </Page>
  )
}

function findings(k, name) {
  const L = acts(), F = fairKeys(), D = docsOf(L), mine = L.filter((a) => a.agent === name)
  const load = `${plural(mine.length, 'actividad asignada', 'actividades asignadas')}, ${mine.filter((a) => ['late', 'risk'].includes(status(a))).length} retrasadas o en riesgo.`
  const each = (fn) => F.map((f) => `${FAIRS[f].name}: ${fn(S.m[f])}.`)
  return {
    seg: () => [load, `${dueWithin(L, S.lead).length} vencen en ${S.lead} días o menos.`],
    doc: () => [load, `${D.filter((d) => d.st === 'rev').length} entregables en revisión.`],
    cmu: () => [`${S.notes.filter((n) => n.date === S.day).length} avisos preparados hoy.`],
    com: () => [load, ...each((m) => `${m.ss} de ${m.sg} stands`)],
    mkt: () => [load, ...each((m) => `${pct((100 * m.vr) / m.vg)} de la meta de visitantes`)],
    fin: () => [load, ...each((m) => `${pct(m.com * 100)} comprometido, ${pct(m.exe * 100)} ejecutado`)],
    ope: () => [load],
    cal: () => [`${D.filter((d) => d.st === 'apr').length} entregables esperan aprobación.`],
    ana: () => { const a = attention(L)[0]; return [a ? `Mayor desviación: ${a.name} (${a.own}).` : 'Sin desviaciones relevantes.'] },
  }[k]()
}
export function Agentes() {
  const { toast } = useUI()
  return (
    <Page title="Agentes" sub="Nueve revisiones automáticas que siguen las ferias. Por ahora son reglas simuladas.">
      <Panel><ul className="divide-y divide-line">{AGENTS.map(([k, n, d, fq]) => {
        const R = findings(k, n)
        return (
          <li key={k} className="grid items-center gap-x-6 gap-y-2 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]">
            <div><b className="font-semibold">{n}</b><p className="text-sm text-mute">{d} {S.agents[k] ? `Última revisión manual: ${fd(pd(S.agents[k]))}.` : `Frecuencia: ${fq.toLowerCase()}.`}</p></div>
            <ul>{R.map((x) => <li key={x}>{x}</li>)}</ul>
            <button className="btn justify-self-start" onClick={() => { runAgent(k, n, R[0]); toast('Revisión registrada en el historial.') }}>Registrar revisión</button>
          </li>
        )
      })}</ul></Panel>
    </Page>
  )
}
