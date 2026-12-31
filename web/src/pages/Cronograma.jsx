import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { FAIRS, PEOPLE, SECS, STATUS, T0, T1, nrm } from '../lib/catalog.js'
import { S, acts, fairKeys, now, status, summary } from '../lib/engine.js'
import { add, diff, fd, pct } from '../lib/dates.js'
import { Empty, Page, Tabs, tone, useUI } from '../ui/kit.jsx'

const MONTHS = ['Dic', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov']
const SPAN = diff(T0, T1), COLS = 'grid grid-cols-[190px_minmax(0,1fr)] sm:grid-cols-[320px_minmax(0,1fr)]'
const at = (d) => `${(100 * diff(T0, d)) / SPAN}%`

function Bars({ a, s }) {
  let left = (a.dur * S.a[a.id].p) / 100
  return a.bl.map(([i, f]) => {
    const n = diff(i, f) + 1, fill = Math.max(0, Math.min(n, left))
    left -= n
    return <span key={+i} title={`${fd(i)} a ${fd(f)}, avance ${pct(S.a[a.id].p)}`} className="absolute top-2.5 h-4 min-w-1.5 overflow-hidden rounded-sm bg-[color-mix(in_oklab,var(--c)_30%,transparent)]" style={{ ...tone(s), left: at(i), width: `${(100 * n) / SPAN}%` }}><i className="block h-full bg-(--c)" style={{ width: `${(100 * fill) / n}%` }} /></span>
  })
}

export default function Cronograma({ arg }) {
  const { open } = useUI()
  const [q, setQ] = useState(''), [who, setWho] = useState(''), [st, setSt] = useState(STATUS[arg] ? arg : ''), [tog, setTog] = useState({})
  const all = acts(), k = summary(all), filtered = q || who || st, key = nrm(q)
  const L = all.filter((a) => (!q || a.key.includes(key) || nrm(a.own).includes(key)) && (!who || a.ow.includes(who)) && (!st || status(a) === st))
  const day = now()
  return (
    <Page title="Cronograma" sub="Toca una actividad para ver su detalle, registrar avance o subir el entregable.">
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          <input type="search" className="field min-w-0 flex-1 basis-60" placeholder="Buscar actividad o responsable" aria-label="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field" aria-label="Responsable" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Todos los responsables</option>{PEOPLE.map((p) => <option key={p}>{p}</option>)}</select>
        </div>
        <Tabs label="Estado" value={st} onChange={setSt} items={[['', 'Todas', k.n], ...Object.keys(STATUS).filter((s) => k.c[s]).map((s) => [s, STATUS[s], k.c[s]])]} />
      </div>
      {!L.length && <div className="panel"><Empty>Ninguna actividad coincide. Prueba con otro filtro.</Empty></div>}
      {fairKeys().map((f) => {
        const F = L.filter((a) => a.f === f)
        return F.length > 0 && (
          <section key={f} className="overflow-hidden rounded-xl bg-surface" aria-label={FAIRS[f].name}>
            <div className="max-h-[75dvh] overflow-auto">
              <div className="min-w-[860px]">
                <div className={`${COLS} sticky top-0 z-[3] border-b border-line bg-surface`}>
                  <h2 className="sticky left-0 z-[1] bg-surface px-4 py-3 text-[17px] font-semibold">{FAIRS[f].name}</h2>
                  <div className="relative grid grid-cols-12 items-end pb-2 text-sm text-mute">{MONTHS.map((m) => <span key={m} className="pl-1.5">{m}</span>)}
                    {day < T1 && <span className="absolute top-1 -translate-x-1/2 rounded bg-ink px-1.5 text-[13px] text-bg" style={{ left: at(day) }}>Hoy</span>}</div>
                </div>
                {[...new Set(F.map((a) => a.s))].map((s) => {
                  const A = F.filter((a) => a.s === s), c = summary(A).c, id = f + s
                  const isOpen = filtered ? tog[id] !== false : (tog[id] ?? c.late + c.risk > 0)
                  return (
                    <div key={s}>
                      <button aria-expanded={isOpen} onClick={() => setTog({ ...tog, [id]: !isOpen })} className="flex min-h-11 w-full items-center border-b border-line bg-bg/60 text-left hover:bg-bg">
                        <span className="sticky left-0 flex items-center gap-2 px-3"><ChevronRight size={16} className={`transition-transform ${isOpen ? 'rotate-90' : ''}`} /><b className="font-semibold">{SECS[s]}</b><span className="text-sm text-mute">{c.done} de {A.length} completadas</span>{c.late > 0 && <span className="chip" style={tone('late')}>{c.late} retrasadas</span>}{c.risk > 0 && <span className="chip" style={tone('risk')}>{c.risk} en riesgo</span>}</span>
                      </button>
                      {isOpen && A.map((a) => {
                        const sa = status(a)
                        return (
                          <button key={a.id} onClick={() => open(a.id)} className={`${COLS} group w-full border-b border-line text-left`}>
                            <span className="sticky left-0 z-[2] flex min-h-9 items-center gap-2 bg-surface px-4 py-1 group-hover:bg-bg"><i className="size-2.5 shrink-0 rounded-full bg-(--c)" style={tone(sa)} title={STATUS[sa]} /><span className="min-w-0 flex-1 truncate" title={a.name}>{a.name}</span><span className="hidden max-w-24 truncate text-sm text-mute sm:block">{a.own}</span></span>
                            <span className="relative block group-hover:bg-bg" style={{ backgroundImage: 'linear-gradient(90deg,var(--color-line) 1px,transparent 1px)', backgroundSize: 'calc(100%/12) 100%' }}>
                              {a.st ? <Bars a={a} s={sa} /> : <span className="block px-2 py-1.5 text-sm text-mute">Sin fecha en el Gantt</span>}
                              {day < T1 && <i className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: at(day) }} />}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          </section>
        )
      })}
    </Page>
  )
}
