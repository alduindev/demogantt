import { useMemo } from 'react'
import { FAIRS, T0, T1 } from '../lib/catalog.js'
import { acts, now, setFair, status, summary } from '../lib/engine.js'
import { add, diff, fd, pct, plural } from '../lib/dates.js'
import { tone } from './kit.jsx'

const SPAN = diff(T0, T1)
const MONTHS = ['Dic', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov']
const PARTS = [['done', 'Completadas'], ['late', 'Retrasadas'], ['risk', 'En riesgo'], ['pro', 'En curso'], ['pend', 'Por iniciar']]
const group = (s) => (s === 'rev' || s === 'apr' ? 'pro' : s)
const at = (d) => (100 * diff(T0, d)) / SPAN

/** Carga semanal del año: cuántas actividades programa el Gantt cada semana y en qué estado están. */
function weeks(L) {
  const st = L.filter((a) => a.st).map((a) => [a, group(status(a))])
  return Array.from({ length: Math.ceil(SPAN / 7) }, (_, i) => {
    const from = add(T0, i * 7), to = add(from, 6), c = { n: 0 }
    for (const [a, s] of st) if (a.bl.some(([x, y]) => x <= to && y >= from)) { c[s] = (c[s] || 0) + 1; c.n++ }
    return { from, c }
  })
}

export default function YearTrack({ fairs }) {
  const day = now()
  const lanes = fairs.map((f) => ({ f, w: weeks(acts(f)), k: summary(acts(f)) }))
  const max = useMemo(() => Math.max(...lanes.flatMap((l) => l.w.map((w) => w.c.n))), [lanes])
  return (
    <section className="panel" aria-label="Carga de trabajo del año">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-[17px] font-semibold">Actividades por semana</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">
          {PARTS.map(([k, l]) => <li key={k} className="flex items-center gap-1.5"><i className="size-2.5 rounded-xs bg-(--c)" style={tone(k)} />{l}</li>)}
        </ul>
      </div>
      <div className="grid gap-6">
        {lanes.map(({ f, w, k }) => {
          const F = FAIRS[f], left = F.date && diff(day, F.date)
          return (
            <div key={f} className="grid gap-x-6 gap-y-3 lg:grid-cols-[200px_minmax(0,1fr)]">
              <div>
                <button className="link text-xl font-bold" onClick={() => setFair(f)}>{F.name}</button>
                <p className="text-sm text-mute">{left == null ? F.when : left > 0 ? `Faltan ${left} días para la feria` : 'La feria ya se realizó'}</p>
                <p className="mt-1 text-sm">{pct(k.progress)} de avance, {plural(k.c.late, 'retrasada', 'retrasadas')}</p>
              </div>
              <div className="overflow-x-auto pt-5">
                <div className="relative min-w-[560px]">
                  <div className="flex h-28 items-end gap-px border-b border-line">
                    {w.map(({ from, c }) => (
                      <div key={+from} className="flex h-full flex-1 flex-col justify-end hover:bg-bg" title={`Semana del ${fd(from)}: ${plural(c.n, 'actividad', 'actividades')}${c.late ? `, ${c.late} retrasadas` : ''}`}>
                        {[...PARTS].reverse().map(([p]) => c[p] > 0 && <div key={p} className="bg-(--c)" style={{ ...tone(p), height: `${(100 * c[p]) / max}%` }} />)}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-12 pt-1 text-[13px] text-mute">{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
                  {day < T1 && <Marker x={at(day)} text="Hoy" />}
                  {F.date && <Marker x={at(F.date)} text="Feria" soft />}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
const Marker = ({ x, text, soft }) => (
  <div className={`pointer-events-none absolute -top-5 bottom-6 border-l-2 ${soft ? 'border-dashed border-mute text-mute' : 'border-ink'}`} style={{ left: `${x}%` }}>
    <span className={`absolute top-0 text-[13px] leading-4 font-semibold ${x > 90 ? 'right-1.5' : 'left-1.5'}`}>{text}</span>
  </div>
)
