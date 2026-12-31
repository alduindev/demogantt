import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { STATUS } from '../lib/model.js'
import { S, act, can, expected, kids, progress, project, status, summary, visible } from '../lib/engine.js'
import { isCritical, slackMap } from '../lib/analysis.js'
import { add, diff, dow, fd, fdy, pct } from '../lib/dates.js'
import { Chip, Dot, Empty, Filters, Page, applyFilters, isFiltered, tone, useFilters, useUI } from '../ui/kit.jsx'

const ZOOM = { dia: ['Día', 32], semana: ['Semana', 13], mes: ['Mes', 5], anio: ['Año'] }, H = 36
const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']

function ticks(zoom, from, days) {
  const T = []
  for (let i = 0; i < days; i++) {
    const d = add(from, i), dd = +d.slice(8), m = +d.slice(5, 7)
    if (zoom === 'dia') T.push([i, `${dd}`, dd === 1 || !i])
    else if (zoom === 'semana' && dow(d) === 1) T.push([i, fd(d)])
    else if (zoom === 'mes' && (dd === 1 || dd === 15)) T.push([i, dd === 1 ? MES[m - 1] : '15'])
    else if (zoom === 'anio' && dd === 1) T.push([i, MES[m - 1]])
  }
  return T
}
export default function Gantt({ arg }) {
  const { open, edit } = useUI(), [f, set] = useFilters({ st: arg?.split(',').every((s) => STATUS[s]) ? arg : '' })
  const [zoom, setZoom] = useState('anio'), [crit, setCrit] = useState(arg === 'criticas'), [deps, setDeps] = useState(true), [tog, setTog] = useState({})
  const box = useRef(null), [room, setRoom] = useState(700), all = visible(), slack = slackMap()
  let L = applyFilters(all, f)
  if (crit) L = L.filter((a) => isCritical(a, slack))
  const dated = all.filter((a) => a.st), p = project(S.cur)
  const from = [p?.st, ...dated.map((a) => a.st)].filter(Boolean).sort()[0] || S.day, to = [p?.en, ...dated.map((a) => a.en)].filter(Boolean).sort().at(-1) || add(S.day, 30)
  const days = diff(from, to) + 1, px = ZOOM[zoom][1] || Math.max(1.1, room / days), W = days * px, T = useMemo(() => ticks(zoom, from, days), [zoom, from, days]), x = (d) => diff(from, d) * px
  const narrow = isFiltered(f) || crit
  // Filas: frente, actividad y subactividad.
  const rows = [], shown = new Set(L.map((a) => a.id))
  for (const a of L) if (a.up) shown.add(a.up)
  const base = all.filter((a) => shown.has(a.id)), groups = new Map()
  for (const a of base) if (!a.up || !shown.has(a.up)) { const k = `${a.p}|${a.sec}`; (groups.get(k) || groups.set(k, []).get(k)).push(a) }
  for (const [k, A] of groups) {
    const c = summary(A.flatMap((a) => [a, ...kids(a)])), isOpen = tog[k] ?? (narrow || c.c.late + c.c.risk + c.c.obs > 0 || groups.size === 1)
    rows.push({ k, group: S.cur ? k.split('|')[1] : `${project(A[0].p).name}: ${k.split('|')[1]}`, c, isOpen })
    if (isOpen) for (const a of A) { rows.push({ k: a.id, a, lv: 0 }); for (const b of kids(a)) if (shown.has(b.id)) rows.push({ k: b.id, a: b, lv: 1 }) }
  }
  const at = new Map(rows.map((r, i) => [r.k, i]))
  const links = deps ? rows.flatMap((r) => (r.a?.st ? r.a.req.map((i) => [act(i), r.a]).filter(([q]) => q?.en && at.has(q.id)) : [])) : []
  // La vista de año ajusta el proyecto completo al ancho disponible.
  useEffect(() => { const fit = () => { const e = box.current; if (e?.clientWidth) setRoom(e.clientWidth - e.querySelector('[data-name]').offsetWidth - 2) }; fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit) }, [])
  useEffect(() => { const e = box.current; if (e) e.scrollLeft = Math.max(0, x(S.day) - (e.clientWidth - 300) / 2) }, [zoom, S.cur])
  const toggleAll = (v) => setTog(Object.fromEntries([...groups.keys()].map((k) => [k, v])))
  return (
    <Page title="Cronograma Gantt" sub="Toca una actividad para ver su detalle. La parte llena de cada barra es el avance real; la marca vertical, lo planificado a hoy."
      actions={can('acts') && S.cur && <button className="btn btn-main" onClick={() => edit(null)}><Plus size={16} /> Nueva actividad</button>}>
      <Filters f={f} set={set} L={all} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <div className="flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Escala">{Object.entries(ZOOM).map(([k, [l]]) => <button key={k} aria-pressed={zoom === k} onClick={() => setZoom(k)} className="min-h-9 rounded-md px-3 font-medium aria-pressed:bg-navy aria-pressed:text-white">{l}</button>)}</div>
        <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="switch" role="switch" checked={crit} onChange={(e) => setCrit(e.target.checked)} />Solo críticas</label>
        <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="switch" role="switch" checked={deps} onChange={(e) => setDeps(e.target.checked)} />Ver dependencias</label>
        <span className="flex gap-3 sm:ml-auto"><button className="link" onClick={() => toggleAll(true)}>Abrir todo</button><button className="link" onClick={() => toggleAll(false)}>Cerrar todo</button></span>
      </div>
      {!rows.length ? <div className="panel"><Empty>{narrow ? 'Ninguna actividad coincide. Prueba con otro filtro.' : 'Aún no hay actividades en este proyecto.'}</Empty></div> : (
        <div ref={box} className="max-h-[78dvh] overflow-auto rounded-xl bg-surface">
          <div className="relative" style={{ width: `calc(var(--g) + ${W}px)`, '--g': 'clamp(150px, 34vw, 340px)' }}>
            <div className="sticky top-0 z-[5] flex h-11 border-b border-line bg-surface">
              <div data-name className="sticky left-0 z-[1] flex w-(--g) shrink-0 items-center bg-surface px-3 font-semibold">Actividad</div>
              <div className="relative overflow-x-clip text-[13px] text-mute" style={{ width: W }}>
                {zoom === 'dia' && T.filter((t) => t[2]).map(([i]) => <span key={`m${i}`} className="absolute top-0.5 font-semibold" style={{ left: i * px + 4 }}>{MES[+add(from, i).slice(5, 7) - 1]}</span>)}
                {T.map(([i, l]) => <span key={i} className={`absolute bottom-1 whitespace-nowrap ${zoom === 'dia' ? 'w-8 text-center' : 'pl-1'}`} style={{ left: i * px }}>{l}</span>)}
                {S.day >= from && S.day <= to && <span className="absolute top-0.5 z-[1] -translate-x-1/2 rounded bg-ink px-1.5 text-bg" style={{ left: x(S.day) + px / 2 }}>Hoy</span>}
              </div>
            </div>
            <div className="pointer-events-none absolute top-11 bottom-0" style={{ left: 'var(--g)', width: W }}>
              {T.map(([i]) => <i key={i} className="absolute inset-y-0 w-px bg-line/70" style={{ left: i * px }} />)}
              {S.day >= from && S.day <= to && <i className="absolute inset-y-0 z-[2] w-0.5 bg-ink" style={{ left: x(S.day) + px / 2 }} />}
              {p?.event && <i className="absolute inset-y-0 border-l-2 border-dashed border-mute" style={{ left: x(p.event) }} title="Evento" />}
              <svg className="absolute inset-0 z-[3]" width={W} height={rows.length * H} aria-hidden>
                {links.map(([q, a]) => { const y1 = at.get(q.id) * H + H / 2, y2 = at.get(a.id) * H + H / 2, x1 = x(q.en) + px, x2 = x(a.st), m = x2 > x1 + 12 ? x2 - 7 : x1 + 7, up = y2 > y1 ? -1 : 1; return <path key={`${q.id}-${a.id}`} d={x2 > x1 + 12 ? `M${x1} ${y1}H${m}V${y2}H${x2 - 2}` : `M${x1} ${y1}H${m}V${y2 + up * 13}H${x2 - 7}V${y2}H${x2 - 2}`} fill="none" stroke="var(--color-ink)" strokeOpacity=".45" strokeWidth="1.3" markerEnd="url(#fl)" /> })}
                <defs><marker id="fl" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--color-ink)" fillOpacity=".6" /></marker></defs>
              </svg>
            </div>
            {rows.map((r, row) => {
              if (r.group) return (
                <div key={r.k} className="flex h-9 border-b border-line bg-bg/70"><button aria-expanded={r.isOpen} onClick={() => setTog({ ...tog, [r.k]: !r.isOpen })} className="sticky left-0 z-[4] flex w-(--g) shrink-0 items-center gap-1.5 bg-bg px-2 text-left hover:bg-line/50"><ChevronRight size={16} className={`shrink-0 transition-transform ${r.isOpen ? 'rotate-90' : ''}`} /><b className="truncate font-semibold">{r.group}</b><span className="ml-auto shrink-0 text-sm text-mute tabular-nums">{r.c.c.done}/{r.c.n}</span>{r.c.c.late > 0 && <Dot s="late" />}</button></div>
              )
              const a = r.a, s = status(a), pr = progress(a), K = kids(a).length, hot = isCritical(a, slack), total = a.bl.reduce((n, [i, e]) => n + diff(i, e) + 1, 0)
              let left = (total * pr) / 100, plan = a.st && !a.done ? (total * expected(a)) / 100 : 0
              return (
                <button key={r.k} onClick={() => open(a.id)} className="group flex h-9 w-full border-b border-line/70 text-left" title={`${a.name}\n${a.own.join(', ') || 'Sin asignar'}. ${STATUS[s]}${a.st ? `\n${fdy(a.st)} a ${fdy(a.en)}. Real ${pct(pr)}, planificado ${pct(expected(a))}` : ''}`}>
                  <span className={`sticky left-0 z-[4] flex w-(--g) shrink-0 items-center gap-2 bg-surface pr-2 group-hover:bg-bg ${r.lv ? 'pl-9' : 'pl-4'}`}><Dot s={s} /><span className={`min-w-0 flex-1 truncate ${K ? 'font-semibold' : ''}`}>{a.name}</span><span className="hidden max-w-20 truncate text-sm text-mute lg:block">{a.own[0]}</span></span>
                  <span className="relative block" style={{ width: W }}>
                    {a.bl.map(([i, e]) => {
                      const n = diff(i, e) + 1, fill = Math.max(0, Math.min(n, left)), mk = plan > 0 && plan <= n ? plan : null
                      left -= n; plan -= n
                      return <span key={i} className={`grow absolute z-[1] bg-[color-mix(in_oklab,var(--c)_30%,var(--color-surface))] ${K ? 'top-3.5 h-2 rounded-full' : 'top-2.5 h-4 rounded-sm'} ${hot ? 'outline-2 outline-late' : ''}`} style={{ ...tone(s), left: x(i), width: Math.max(4, n * px), '--d': `${Math.min(row, 24) * 25}ms` }}><i className="block h-full rounded-[inherit] bg-(--c) transition-[width] duration-700" style={{ width: `${(100 * fill) / n}%` }} />{mk != null && !K && <i className="absolute -inset-y-0.5 w-0.5 bg-ink" style={{ left: `${(100 * mk) / n}%` }} />}</span>
                    })}
                    {!a.st && <span className="sticky left-[calc(var(--g)+8px)] inline-block py-1.5 text-sm text-mute">Sin fecha en el Gantt</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-mute">{Object.keys(STATUS).map((s) => <li key={s}><Chip s={s} /></li>)}<li className="flex items-center gap-2"><i className="h-3 w-6 rounded-sm outline-2 outline-late" />Crítica</li></ul>
    </Page>
  )
}
