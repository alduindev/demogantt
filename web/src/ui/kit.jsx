import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { STATUS, nrm } from '../lib/model.js'
import { S, act, expected, progress, status } from '../lib/engine.js'
import { fd, pct } from '../lib/dates.js'

/** { open(id), toast(texto), go(ruta), edit(id, valores), confirm(texto, acción, fn) } */
export const UI = createContext(null)
export const useUI = () => useContext(UI)
export const tone = (s) => ({ '--c': `var(--color-${s})` })
export const Chip = ({ s, children }) => <span className="chip" style={tone(s)}>{children || STATUS[s]}</span>
export const Dot = ({ s, className = '' }) => <i className={`inline-block size-2.5 shrink-0 rounded-full bg-(--c) ${className}`} style={tone(s)} />
export const Empty = ({ children }) => <p className="py-3 text-mute">{children}</p>
export const Row = ({ label, value }) => <div className="flex items-baseline justify-between gap-4 py-1"><span>{label}</span><b className="font-semibold tabular-nums">{value}</b></div>

export function Page({ title, sub, actions, children }) {
  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold sm:text-[28px]">{title}</h1>{sub && <p className="mt-1 max-w-[75ch] text-mute">{sub}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      <div className="grid gap-4">{children}</div>
    </>
  )
}
export function Panel({ title, note, action, className = '', children }) {
  return (
    <section className={`panel min-w-0 ${className}`}>
      {title && <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><h2 className="text-[17px] font-semibold">{title}</h2>{action || (note != null && <span className="text-sm text-mute">{note}</span>)}</div>}
      {children}
    </section>
  )
}
export function Bar({ value, mark, s = 'accent', label }) {
  return (
    <div className="relative h-2 rounded-full bg-line" role="img" aria-label={label || `Avance ${pct(value)}`}>
      <div className="h-full rounded-full bg-(--c)" style={{ ...tone(s), width: `${Math.max(0, Math.min(100, value))}%` }} />
      {mark != null && <i className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: `calc(${Math.min(100, mark)}% - 1px)` }} title={`Planificado a hoy: ${pct(mark)}`} />}
    </div>
  )
}
export function Tabs({ value, onChange, items, label }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {items.map(([k, l, n]) => (
        <button type="button" key={k} aria-pressed={value === k} onClick={() => onChange(k)} className="min-h-9 rounded-lg border border-line bg-surface px-3 text-sm font-medium hover:border-accent aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white">
          {l}{n != null && <span className="ml-1.5 tabular-nums opacity-75">{n}</span>}
        </button>
      ))}
    </div>
  )
}
export const Field = ({ label, hint, className = '', children }) => <label className={`grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.5 text-sm font-medium ${className}`}>{label}{children}{hint && <span className="font-normal text-mute">{hint}</span>}</label>
export const Pick = ({ items, ...p }) => <select {...p} className={`field font-normal ${p.className || ''}`}>{items.map((x) => (Array.isArray(x) ? <option key={x[0]} value={x[0]}>{x[1]}</option> : <option key={x}>{x}</option>))}</select>

/** Ventana modal. side: se abre como panel lateral. */
export function Modal({ title, onClose, side, wide, children }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  const close = () => ref.current.close()
  return (
    <dialog ref={ref} aria-label={title} onClose={(e) => e.target === ref.current && onClose()} onMouseDown={(e) => e.target === ref.current && close()}
      className={`bg-surface text-ink backdrop:bg-black/40 ${side ? 'm-0 ml-auto h-dvh max-h-none w-full max-w-[600px]' : `m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] rounded-xl ${wide ? 'max-w-[880px]' : 'max-w-[560px]'}`}`}>
      <div className="p-5 sm:p-6">
        {!side && <div className="mb-4 flex items-start justify-between gap-3"><h2 className="text-xl font-bold">{title}</h2><button type="button" onClick={close} aria-label="Cerrar" className="-mt-1 -mr-2 grid size-10 place-items-center rounded-lg hover:bg-bg"><X size={20} /></button></div>}
        {typeof children === 'function' ? children(close) : children}
      </div>
    </dialog>
  )
}
/** Selección de varios elementos con búsqueda. */
export function Multi({ value, onChange, items, empty = 'Ninguno', label }) {
  const [q, setQ] = useState('')
  const opts = items.map((x) => (Array.isArray(x) ? x : [x, x])), name = Object.fromEntries(opts)
  const shown = opts.filter(([k, l]) => value.includes(k) || !q || nrm(l).includes(nrm(q))).slice(0, 60)
  return (
    <details className="rounded-lg border border-line font-normal">
      <summary className="min-h-10 px-3 py-2 text-sm">{value.length ? value.map((v) => name[v] || v).join(', ') : empty}</summary>
      <div className="border-t border-line p-2">
        {opts.length > 8 && <input type="search" className="field mb-2 w-full" placeholder="Buscar" aria-label={`Buscar en ${label}`} value={q} onChange={(e) => setQ(e.target.value)} />}
        <div className="grid max-h-44 overflow-auto">{shown.map(([k, l]) => <label key={k} className="flex items-start gap-2 rounded px-1.5 py-1.5 text-sm hover:bg-bg"><input type="checkbox" className="mt-0.5 size-4 accent-(--color-accent)" checked={value.includes(k)} onChange={(e) => onChange(e.target.checked ? [...value, k] : value.filter((v) => v !== k))} />{l}</label>)}</div>
      </div>
    </details>
  )
}

/** Lista de actividades; toda la fila abre el detalle. */
export function ActList({ items, empty, max = 6 }) {
  const { open } = useUI(), [all, setAll] = useState(false)
  if (!items.length) return <Empty>{empty}</Empty>
  return (
    <>
      <ul className="divide-y divide-line">{(all ? items : items.slice(0, max)).map((a) => {
        const s = status(a), p = progress(a)
        return (
          <li key={a.id}><button onClick={() => open(a.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 rounded-md py-3 text-left hover:bg-bg sm:grid-cols-[minmax(0,1fr)_130px_128px] sm:px-2">
            <span className="min-w-0"><span className="line-clamp-2 font-medium">{a.name}</span><span className="text-sm text-mute">{a.own.join(', ') || 'Sin asignar'}{a.en ? `. ${s === 'late' ? 'Venció' : 'Vence'} el ${fd(a.en)}` : ''}</span></span>
            <span className="col-span-2 row-start-2 flex items-center gap-2 text-sm tabular-nums sm:col-span-1 sm:row-start-auto"><span className="flex-1"><Bar value={p} mark={a.st ? expected(a) : null} s={s} /></span>{pct(p)}</span>
            <span className="justify-self-end"><Chip s={s} /></span>
          </button></li>
        )
      })}</ul>
      {items.length > max && <button className="btn mt-3" onClick={() => setAll(!all)}>{all ? 'Ver menos' : `Ver las ${items.length}`}</button>}
    </>
  )
}
export const ActLink = ({ id, children }) => { const { open } = useUI(), a = act(id); return a ? <button className="link" onClick={() => open(id)}>{children || a.name}</button> : <span>Actividad eliminada</span> }

/* ---------- filtros ---------- */
export const NOFILTER = { q: '', area: '', who: '', st: '', from: '', to: '' }
export const useFilters = (init) => { const [f, setF] = useState({ ...NOFILTER, ...init }); return [f, (p) => setF((x) => ({ ...x, ...p }))] }
export const isFiltered = (f) => Object.values(f).some(Boolean)
export function applyFilters(L, f) {
  const q = nrm(f.q)
  return L.filter((a) => (!q || nrm(a.name).includes(q) || nrm(a.own.join(' ')).includes(q) || a.code === f.q) && (!f.area || a.area === f.area) && (!f.who || (f.who === '-' ? !a.own.length : a.own.includes(f.who)))
    && (!f.st || status(a) === f.st) && (!f.from || (a.en && a.en >= f.from)) && (!f.to || (a.st && a.st <= f.to)))
}
export function Filters({ f, set, L, search = true, extra }) {
  const own = [...new Set(L.flatMap((a) => a.own))].sort()
  return (
    <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap max-sm:[&>select]:w-full max-sm:[&>input]:col-span-2">
      {search && <input type="search" className="field min-w-0 flex-1 basis-56" placeholder="Buscar actividad o responsable" aria-label="Buscar" value={f.q} onChange={(e) => set({ q: e.target.value })} />}
      <Pick aria-label="Área" value={f.area} onChange={(e) => set({ area: e.target.value })} items={[['', 'Todas las áreas'], ...S.areas.map((x) => x.name)]} />
      <Pick aria-label="Responsable" value={f.who} onChange={(e) => set({ who: e.target.value })} items={[['', 'Todos los responsables'], ...own, ['-', 'Sin asignar']]} />
      <Pick aria-label="Estado" value={f.st} onChange={(e) => set({ st: e.target.value })} items={[['', 'Todos los estados'], ...Object.entries(STATUS)]} />
      <span className="col-span-2 flex items-center gap-1.5 text-sm text-mute max-sm:row-start-5">Del <input type="date" className="field min-w-0 flex-1 text-ink" aria-label="Desde" value={f.from} onChange={(e) => set({ from: e.target.value })} /> al <input type="date" className="field min-w-0 flex-1 text-ink" aria-label="Hasta" value={f.to} onChange={(e) => set({ to: e.target.value })} /></span>
      {extra}
      {isFiltered(f) && <button className="btn" onClick={() => set(NOFILTER)}>Quitar filtros</button>}
    </div>
  )
}

/* ---------- archivos ---------- */
/** Datos de un archivo; las imágenes guardan una miniatura. */
export async function fileInfo(file) {
  const o = { name: file.name, size: file.size, img: '' }
  if (/^image\/(png|jpe?g|webp|gif|bmp)/.test(file.type)) try {
    const b = await createImageBitmap(file), k = Math.min(1, 420 / Math.max(b.width, b.height)), c = document.createElement('canvas')
    c.width = b.width * k; c.height = b.height * k
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height)
    o.img = c.toDataURL('image/jpeg', 0.6)
  } catch { /* imagen ilegible: se registra solo el nombre */ }
  return o
}
export function download(data, name, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })), a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
