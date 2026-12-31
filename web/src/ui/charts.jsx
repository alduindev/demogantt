import { useState } from 'react'
import { STATUS } from '../lib/model.js'
import { S } from '../lib/engine.js'
import { diff, fd, fdy, pct, plural } from '../lib/dates.js'
import { Empty, tone } from './kit.jsx'

const ORDER = ['done', 'rev', 'pro', 'risk', 'obs', 'late', 'pend', 'nodate']
/** Actividades por estado: una barra con partes que filtran. */
export function StatusBar({ c, n, onPick, picked }) {
  const L = ORDER.filter((s) => c[s])
  return (
    <div>
      <div className="flex h-9 gap-0.5 overflow-hidden rounded-lg" role="img" aria-label={L.map((s) => `${STATUS[s]}: ${c[s]}`).join(', ')}>
        {L.map((s) => <button key={s} tabIndex={-1} title={`${STATUS[s]}: ${c[s]}`} onClick={() => onPick(s)} className={`grow min-w-1 bg-(--c) hover:opacity-80 ${picked && picked !== s ? 'opacity-35' : ''}`} style={{ ...tone(s), flexGrow: c[s], flexBasis: 0 }} />)}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">{L.map((s) => <li key={s}><button aria-pressed={picked === s} onClick={() => onPick(s)} className="flex items-center gap-2 text-sm hover:underline aria-pressed:font-semibold"><i className="size-2.5 rounded-xs bg-(--c)" style={tone(s)} />{STATUS[s]} <b className="font-semibold tabular-nums">{c[s]}</b></button></li>)}</ul>
      <p className="sr-only">Total: {n}</p>
    </div>
  )
}
/** Curva S: avance planificado frente a real. */
export function SCurve({ data, event }) {
  const [i, setI] = useState(null)
  if (data.length < 2) return <Empty>No hay actividades con fecha para dibujar la curva.</Empty>
  const small = innerWidth < 640, W = small ? 380 : 600, H = small ? 250 : 320, L = 38, B = 24, T = 14, from = data[0].d, span = diff(from, data.at(-1).d) || 1
  const x = (d) => L + ((W - L - 8) * diff(from, d)) / span, y = (v) => T + (H - T - B) * (1 - v / 100)
  const line = (k) => data.filter((p) => p[k] != null).map((p, j) => `${j ? 'L' : 'M'}${x(p.d).toFixed(1)} ${y(p[k]).toFixed(1)}`).join('')
  const months = data.filter((p, j) => !j || p.d.slice(0, 7) !== data[j - 1].d.slice(0, 7)), step = Math.ceil(months.length / (small ? 5 : 8))
  const cur = data[i ?? data.findIndex((p) => p.d === S.day)] || data.at(-1), inside = S.day >= from && S.day <= data.at(-1).d
  const R = data.filter((p) => p.real != null)
  const move = (e) => { const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W; let b = 0; data.forEach((p, j) => { if (Math.abs(x(p.d) - px) < Math.abs(x(data[b].d) - px)) b = j }); setI(b) }
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm"><span className="text-mute">{fdy(cur.d)}</span><span className="flex items-center gap-1.5"><i className="h-0 w-5 border-t-2 border-dashed border-mute" />Planificado <b className="font-semibold tabular-nums">{pct(cur.plan)}</b></span>{cur.real != null && <span className="flex items-center gap-1.5"><i className="h-0.5 w-5 bg-accent" />Real <b className="font-semibold tabular-nums">{pct(cur.real)}</b></span>}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" aria-label={`Avance planificado ${pct(cur.plan)}${cur.real != null ? ` y real ${pct(cur.real)}` : ''}`} onPointerMove={move} onPointerLeave={() => setI(null)}>
        {[0, 25, 50, 75, 100].map((v) => <g key={v}><line x1={L} x2={W - 8} y1={y(v)} y2={y(v)} stroke="var(--color-line)" /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--color-mute)">{v}%</text></g>)}
        {months.filter((p, j) => j % step === 0 && x(p.d) < W - 30).map((p) => <text key={p.d} x={x(p.d)} y={H - 6} fontSize="12" fill="var(--color-mute)">{fd(p.d).split(' ').at(-1)}</text>)}
        {event && event <= data.at(-1).d && <g><line x1={x(event)} x2={x(event)} y1={T} y2={H - B} stroke="var(--color-mute)" strokeDasharray="4 4" /><text x={x(event) - 5} y={T + 8} textAnchor="end" fontSize="12" fill="var(--color-mute)">Evento</text></g>}
        {inside && <g><line x1={x(S.day)} x2={x(S.day)} y1={T} y2={H - B} stroke="var(--color-ink)" /><text x={x(S.day) + 5} y={H - B - 6} fontSize="12" fontWeight="600" fill="var(--color-ink)">Hoy</text></g>}
        <path d={line('plan')} fill="none" stroke="var(--color-mute)" strokeWidth="2" strokeDasharray="6 4" />
        {R.length > 1 && <path d={`${line('real')}L${x(R.at(-1).d)} ${y(0)}L${x(R[0].d)} ${y(0)}Z`} fill="var(--color-accent)" opacity=".1" />}
        <path d={line('real')} pathLength="1" className="draw" fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeLinejoin="round" />
        <circle cx={x(cur.d)} cy={y(cur.plan)} r="4" fill="var(--color-mute)" className="popin" style={{ '--d': '.7s' }} />{cur.real != null && <circle cx={x(cur.d)} cy={y(cur.real)} r="6" fill="var(--color-accent)" className="popin" style={{ '--d': '.8s' }} />}
      </svg>
    </figure>
  )
}
/** Indicadores del plan con su meta. */
export function Kpis({ rows, wide }) {
  return (
    <ul className={`grid gap-x-8 ${wide ? 'md:grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2'}`}>{rows.map((r) => (
      <li key={r.key} className="flex items-start justify-between gap-4 border-t border-line py-4">
        <span className="min-w-0"><span className="block font-medium">{r.l}</span><span className="mt-0.5 block text-sm text-mute">{r.how}</span><span className="block text-sm text-mute">Meta: {r.goal}</span></span>
        <span className="flex shrink-0 flex-col items-end gap-1.5"><b className={`leading-tight font-semibold tabular-nums ${r.ok == null ? 'text-sm text-mute' : 'text-xl'}`}>{r.show}</b>{r.ok != null && <span className="chip" style={tone(r.ok ? 'done' : 'late')}>{r.ok ? 'En meta' : 'Fuera de meta'}</span>}</span>
      </li>
    ))}</ul>
  )
}
/** Cumplimiento por área o responsable; cada fila filtra. */
export function Compliance({ rows, onPick, picked, max = 8 }) {
  const [all, setAll] = useState(false)
  return (
    <>
      <ul className="grid gap-1">{(all ? rows : rows.slice(0, max)).map((r) => {
        const v = r.comply, s = v == null ? 'pend' : v >= 90 ? 'done' : v >= 70 ? 'risk' : 'late', bad = r.c.late + r.c.risk + r.c.obs
        return <li key={r.k}><button aria-pressed={picked === r.k} onClick={() => onPick(r.k)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 rounded-md px-2 py-2 text-left hover:bg-bg aria-pressed:bg-bg">
          <span className="truncate font-medium">{r.k}</span><b className="text-sm font-semibold tabular-nums">{v == null ? 'Sin iniciar' : pct(v)}</b>
          <span className="col-span-2 h-2 rounded-full bg-line"><i className="grow block h-full rounded-full bg-(--c)" style={{ ...tone(s), width: `${v ?? 0}%` }} /></span>
          <span className="col-span-2 text-sm text-mute">{r.c.done} de {r.n} cumplidas{bad ? `, ${plural(bad, 'con desvío', 'con desvíos')}` : ''}</span>
        </button></li>
      })}</ul>
      {rows.length > max && <button className="btn mt-2" onClick={() => setAll(!all)}>{all ? 'Ver menos' : `Ver los ${rows.length}`}</button>}
    </>
  )
}
