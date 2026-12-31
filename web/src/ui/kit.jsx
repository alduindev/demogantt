import { createContext, useContext } from 'react'
import { STATUS } from '../lib/catalog.js'
import { moves, status, S, expected } from '../lib/engine.js'
import { fd, pct, pd } from '../lib/dates.js'

/** { open(id), toast(texto), go(ruta) } */
export const UI = createContext(null)
export const useUI = () => useContext(UI)
export const tone = (s) => ({ '--c': `var(--color-${s})` })

export const Chip = ({ s, children }) => <span className="chip" style={tone(s)}>{children || STATUS[s]}</span>

export function Page({ title, sub, actions, children }) {
  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-[28px]">{title}</h1>
          {sub && <p className="mt-1 max-w-[70ch] text-mute">{sub}</p>}
        </div>
        {actions}
      </header>
      <div className="grid gap-4">{children}</div>
    </>
  )
}
export function Panel({ title, note, action, className = '', children }) {
  return (
    <section className={`panel min-w-0 ${className}`}>
      {title && (
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          {action || (note && <span className="text-sm text-mute">{note}</span>)}
        </div>
      )}
      {children}
    </section>
  )
}
export function Bar({ value, mark, s = 'accent', label }) {
  const w = Math.max(0, Math.min(100, value))
  return (
    <div className="relative h-2 rounded-full bg-line" role="img" aria-label={label || pct(value)}>
      <div className="h-full rounded-full bg-(--c)" style={{ ...tone(s), width: `${w}%` }} />
      {mark != null && <i className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: `calc(${Math.min(100, mark)}% - 1px)` }} title={`Esperado: ${pct(mark)}`} />}
    </div>
  )
}
export const Row = ({ label, value }) => <div className="flex items-baseline justify-between gap-4 py-1"><span>{label}</span><b className="font-semibold tabular-nums">{value}</b></div>
export const Empty = ({ children }) => <p className="py-3 text-mute">{children}</p>

export function Tabs({ value, onChange, items, label }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {items.map(([k, l, n]) => (
        <button key={k} aria-pressed={value === k} onClick={() => onChange(k)}
          className="min-h-9 rounded-lg border border-line px-3 text-sm font-medium hover:border-accent aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white">
          {l}{n != null && <span className="ml-1.5 tabular-nums opacity-75">{n}</span>}
        </button>
      ))}
    </div>
  )
}

export const EV = { ok: 'done', obs: 'late', late: 'late', up: 'rev', agent: 'rev', prog: 'pro', mail: 'pro' }
/** Últimos movimientos registrados en las actividades dadas. */
export function Moves({ items, max }) {
  const { open } = useUI(), L = moves(items, max)
  if (!L.length) return <Empty>Todavía no hay movimientos.</Empty>
  return (
    <ul className="divide-y divide-line">{L.map((m) => (
      <li key={m.date + m.type + m.id + m.text}><button onClick={() => open(m.id)} className="flex w-full gap-3 py-2.5 text-left hover:bg-bg">
        <i className="mt-1.5 size-2.5 shrink-0 rounded-full bg-(--c)" style={tone(EV[m.type])} /><span className="min-w-0 flex-1">{m.text}</span><span className="shrink-0 text-sm text-mute">{fd(pd(m.date))}</span>
      </button></li>
    ))}</ul>
  )
}

/** Lista de actividades; toda la fila abre el detalle. */
export function ActList({ items, empty, showDue = true }) {
  const { open } = useUI()
  if (!items.length) return <Empty>{empty}</Empty>
  return (
    <ul className="divide-y divide-line">
      {items.map((a) => {
        const s = status(a)
        return (
          <li key={a.id}>
            <button onClick={() => open(a.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 rounded-md py-3 text-left hover:bg-bg sm:grid-cols-[minmax(0,1fr)_150px_110px] sm:px-2">
              <span className="min-w-0">
                <span className="line-clamp-2 font-medium">{a.name}</span>
                <span className="text-sm text-mute">{a.own}{showDue && a.en ? `. ${s === 'late' ? 'Venció' : 'Vence'} el ${fd(a.en)}` : ''}</span>
              </span>
              <span className="col-span-2 row-start-2 flex items-center gap-2 text-sm tabular-nums sm:col-span-1 sm:row-start-auto">
                <span className="flex-1"><Bar value={S.a[a.id].p} mark={a.st ? expected(a) : null} s={s} /></span>{pct(S.a[a.id].p)}
              </span>
              <span className="justify-self-end"><Chip s={s} /></span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
