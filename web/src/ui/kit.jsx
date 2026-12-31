import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, CalendarDays, Check, ChevronDown, Plus } from 'lucide-react'
import { motionOn } from '../lib/motion.js'
import { STATUS, nrm } from '../lib/model.js'
import { S, act, expected, progress, status } from '../lib/engine.js'
import { fd, pct } from '../lib/dates.js'

/** { open(id), toast(texto), go(ruta), edit(id, valores), confirm(texto, acción, fn) } */
export const UI = createContext(null)
export const useUI = () => useContext(UI)
export const tone = (s) => ({ '--c': `var(--color-${s})` })
export const Chip = ({ s, children }) => <span key={s} className="chip" style={tone(s)}>{children || STATUS[s]}</span>
export const Dot = ({ s, className = '' }) => <i className={`inline-block size-2.5 shrink-0 rounded-full bg-(--c) ${className}`} style={tone(s)} />
const HUES = ['accent', 'done', 'risk', 'rev', 'obs', 'late']
const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
/** Iniciales con un color fijo por persona. */
export const Avatar = ({ name, className = 'size-9' }) => <span aria-hidden className={`avatar ${className}`} style={tone(HUES[[...name].reduce((t, c) => t + c.charCodeAt(0), 0) % HUES.length])}>{initials(name)}</span>
/** Cifra que cuenta hasta su valor cuando aparece o cambia. */
export function Num({ value }) {
  const [v, setV] = useState(value), last = useRef(0)
  useEffect(() => {
    const a = last.current, t0 = performance.now(); last.current = value
    if (a === value || !motionOn()) return setV(value)
    let id = requestAnimationFrame(function f(t) { const k = Math.min(1, Math.max(0, (t - t0) / 600)); setV(k < 1 ? Math.round(a + (value - a) * (1 - (1 - k) ** 3)) : value); if (k < 1) id = requestAnimationFrame(f) })
    return () => { cancelAnimationFrame(id); setV(value) }
  }, [value])
  return v
}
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
      <div className="grow h-full rounded-full bg-(--c)" style={{ ...tone(s), width: `${Math.max(0, Math.min(100, value))}%` }} />
      {mark != null && <i className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: `calc(${Math.min(100, mark)}% - 1px)` }} title={`Planificado a hoy: ${pct(mark)}`} />}
    </div>
  )
}
export function Tabs({ value, onChange, items, label }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {items.map(([k, l, n]) => (
        <button type="button" key={k} aria-pressed={value === k} onClick={() => onChange(k)} className="min-h-9 rounded-lg border border-line bg-surface px-3 text-sm font-medium transition-[scale,background-color,border-color] duration-300 ease-(--spring) hover:border-accent active:scale-92 aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white">
          {l}{n != null && <span className="ml-1.5 tabular-nums opacity-75">{n}</span>}
        </button>
      ))}
    </div>
  )
}
export const Field = ({ label, hint, className = '', children }) => <label className={`grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.5 text-sm font-medium ${className}`}>{label}{children}{hint && <span className="font-normal text-mute">{hint}</span>}</label>
/** Número que se puede borrar y volver a escribir; solo avisa cuando el valor es válido. */
export function NumIn({ value, onChange, min = 1, max = 60, className = '', ...p }) {
  const [t, setT] = useState(String(value))
  useEffect(() => { if (+t !== value) setT(String(value)) }, [value])
  return <input type="number" min={min} max={max} className={`field font-normal ${className}`} value={t} onChange={(e) => { const x = e.target.value, n = Math.round(+x); setT(x); if (x && n >= min && n <= max) onChange(n) }} onBlur={() => setT(String(value))} {...p} />
}
/** Botón que abre un panel flotante. No mueve lo que hay alrededor y se ajusta a la pantalla. children: (cerrar) => contenido. */
export function Pop({ trigger, label, className = 'field', disabled, onOpen, children }) {
  const id = useId(), btn = useRef(null), box = useRef(null), [on, setOn] = useState(false), close = () => box.current?.hidePopover()
  // Con un clic real, el contenido se crea antes de que el panel se vea: por eso se ubica otra vez al mostrarse.
  const place = () => {
    const r = btn.current.getBoundingClientRect(), e = box.current, below = innerHeight - r.bottom - 12, above = r.top - 12, up = below < 260 && above > below
    Object.assign(e.style, { minWidth: `${Math.min(Math.max(r.width, 220), innerWidth - 16)}px`, maxHeight: `${Math.min(380, up ? above : below)}px`, top: up ? 'auto' : `${r.bottom + 4}px`, bottom: up ? `${innerHeight - r.top + 4}px` : 'auto' })
    e.style.left = `${Math.max(8, Math.min(r.left, document.documentElement.clientWidth - e.offsetWidth - 8))}px`
    const first = e.querySelector('input[type=search]') || e.querySelector('[aria-selected=true]') || e.querySelector('button, input')
    first?.focus({ preventScroll: true }); if (first?.role === 'option') first.scrollIntoView({ block: 'nearest' })
  }
  useLayoutEffect(() => {
    if (!on) return
    place()
    const away = (x) => { if (!box.current?.contains(x.target)) close() }
    addEventListener('scroll', away, true); addEventListener('resize', close)
    return () => { removeEventListener('scroll', away, true); removeEventListener('resize', close) }
  }, [on])
  const keys = (e) => {
    if (e.key === 'Enter' && e.target.type === 'search') { e.preventDefault(); box.current.querySelector('[data-go]')?.click() }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || e.target.type === 'date') return
    e.preventDefault()
    const L = [...box.current.querySelectorAll('[data-go]')], n = L.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)
    ;(L[n] || (n < 0 ? box.current.querySelector('input[type=search]') : null) || L[0])?.focus()
  }
  return (
    <>
      <button ref={btn} type="button" popoverTarget={id} disabled={disabled} aria-label={label} className={`inline-flex min-w-0 items-center justify-between gap-2 text-left disabled:opacity-60 ${className}`} onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); box.current.showPopover() } }}>{trigger}</button>
      <div ref={box} id={id} popover="auto" onBeforeToggle={(e) => { const x = e.newState === 'open'; if (x) onOpen?.(); setOn(x) }} onToggle={(e) => { if (e.newState === 'open' && on) place() }} onKeyDown={keys} onClick={(e) => { if (!e.target.closest('button, input, label label')) e.preventDefault() }}
        className="fixed inset-auto m-0 max-w-[min(400px,calc(100vw-16px))] flex-col overflow-hidden rounded-xl border border-line bg-surface p-1.5 text-sm font-normal text-ink shadow-[0_12px_32px_rgb(9_36_66/.18)] open:flex">{on && children(close)}</div>
    </>
  )
}
const Search = ({ q, setQ, label, create }) => <input type="search" className="field mb-1.5 w-full shrink-0" placeholder={create ? 'Buscar o escribir uno nuevo' : 'Buscar'} aria-label={`Buscar ${label || ''}`} value={q} onChange={(e) => setQ(e.target.value)} />
const ROW = 'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-bg focus-visible:bg-bg focus-visible:outline-offset-[-2px]'
const canCreate = (create, q, opts) => create && q.trim() && !opts.some(([, l]) => nrm(l) === nrm(q))
/** Elegir uno. Avisa como un select: onChange({ target: { value } }). ph: texto sin elección; add: [texto, acción]; create: (texto) => valor nuevo. */
export function Pick({ items, value = '', onChange, className = '', ph, add, create, children, disabled, 'aria-label': label }) {
  const [q, setQ] = useState(''), opts = items.map((x) => (Array.isArray(x) ? [String(x[0]), x[1]] : [String(x), x])), cur = opts.find(([k]) => k === String(value))
  const shown = opts.filter(([, l]) => !q || nrm(l).includes(nrm(q))), text = (ph && !cur?.[0] ? ph : cur?.[1]) ?? 'Elegir', pick = (v, close) => { close(); if (v !== String(value)) onChange({ target: { value: v } }) }
  return (
    <Pop disabled={disabled} onOpen={() => setQ('')} label={label && `${label}: ${text}`} className={`${children ? '' : `field ${ph && cur?.[0] ? 'border-accent! font-medium' : ''}`} ${className}`} trigger={children || <><span className="truncate">{text}</span><ChevronDown size={16} aria-hidden className="shrink-0 text-mute" /></>}>{(close) => (
      <>
        {(opts.length > 8 || create) && <Search q={q} setQ={setQ} label={label} create={create} />}
        <div role="listbox" aria-label={label} className="min-h-0 overflow-y-auto">
          {shown.map(([k, l]) => <button key={k} type="button" role="option" data-go aria-selected={k === String(value)} onClick={() => pick(k, close)} className={`${ROW} aria-selected:font-semibold`}><span className="min-w-0 flex-1 wrap-anywhere">{l}</span>{k === String(value) && <Check size={16} aria-hidden className="shrink-0 text-accent" />}</button>)}
          {!shown.length && !canCreate(create, q, opts) && <p className="px-2.5 py-2 text-mute">Sin resultados.</p>}
        </div>
        {canCreate(create, q, opts) && <button type="button" data-go className={`${ROW} font-semibold text-accent`} onClick={() => { const v = create(q.trim()); if (v != null) pick(String(v), close) }}><Plus size={16} aria-hidden />Crear “{q.trim()}”</button>}
        {add && <div className="mt-1.5 shrink-0 border-t border-line pt-1.5"><button type="button" data-go className={`${ROW} font-semibold text-accent`} onClick={() => { close(); add[1]() }}>{add[2] || <Plus size={16} aria-hidden />}{add[0]}</button></div>}
      </>
    )}</Pop>
  )
}
/** Opciones cortas a la vista, dentro de un formulario. */
export const Choice = ({ label, className = '', ...p }) => <div className={`grid content-start gap-1.5 text-sm font-medium ${className}`}>{label}<Tabs label={label} {...p} /></div>

/** Ventana modal: solo para confirmar algo que no se puede deshacer. */
export function Modal({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  const close = () => ref.current.close()
  return (
    <dialog ref={ref} role="alertdialog" aria-label={title} onClose={(e) => e.target === ref.current && onClose()} onMouseDown={(e) => e.target === ref.current && close()} className="m-auto w-[calc(100%-1.5rem)] max-w-[460px] rounded-xl bg-surface text-ink backdrop:bg-black/40">
      <div className="p-5 sm:p-6"><h2 className="mb-3 text-xl font-bold">{title}</h2>{children(close)}</div>
    </dialog>
  )
}
/** Devuelve el foco a donde estaba al cerrar. */
const useBack = () => useEffect(() => { const from = document.activeElement; return () => { if (from?.isConnected) from.focus({ preventScroll: true }) } }, [])
/** Formulario o lectura a pantalla completa, dentro del sistema. La pantalla anterior queda como estaba. */
export function View({ title, onClose, bare, children }) {
  const [at, setAt] = useState(null)
  useBack()
  useLayoutEffect(() => { const y = scrollY; setAt(document.getElementById('view')); scrollTo(0, 0); return () => { requestAnimationFrame(() => scrollTo(0, y)) } }, [])
  return at && createPortal(
    <section aria-label={title} className={`enter ${bare ? 'form max-w-[980px]' : 'max-w-[880px]'}`}>
      <button type="button" className="btn mb-4 min-h-9" onClick={onClose}><ArrowLeft size={16} aria-hidden /> Volver</button>
      <h1 className="mb-4 text-2xl font-bold sm:text-[28px]">{title}</h1>
      {bare ? children : <div className="panel">{children}</div>}
    </section>, at)
}
export const DOCK = 520
/** Panel lateral: no bloquea, se puede seguir usando el resto de la pantalla. */
export function Dock({ title, onClose, children }) {
  const ref = useRef(null)
  useBack()
  useEffect(() => {
    ref.current.focus({ preventScroll: true })
    const esc = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open], [popover]:popover-open:not([role=status])')) onClose() }
    addEventListener('keydown', esc, true); return () => removeEventListener('keydown', esc, true)
  }, [])
  return <aside ref={ref} tabIndex={-1} aria-label={title} className="dock fixed inset-0 z-[16] overflow-y-auto border-line bg-surface p-5 outline-none sm:p-6 lg:top-[61px] lg:left-auto lg:w-[520px] lg:border-l lg:shadow-[-12px_0_32px_rgb(9_36_66/.12)]">{children(onClose)}</aside>
}
/** Selección de varios elementos con búsqueda. */
export function Multi({ value, onChange, items, empty = 'Ninguno', label, create, disabled }) {
  const [q, setQ] = useState('')
  const opts = items.map((x) => (Array.isArray(x) ? x : [x, x])), name = Object.fromEntries(opts)
  const shown = opts.filter(([k, l]) => (!q && value.includes(k)) || !q || nrm(l).includes(nrm(q))).slice(0, 80)
  return (
    <Pop disabled={disabled} onOpen={() => setQ('')} label={`${label}: ${value.length ? value.map((v) => name[v] || v).join(', ') : empty}`} className="field w-full font-normal" trigger={<><span className="line-clamp-2 py-1.5">{value.length ? value.map((v) => name[v] || v).join(', ') : empty}</span><ChevronDown size={16} aria-hidden className="shrink-0 text-mute" /></>}>{() => (
      <>
        {(opts.length > 8 || create) && <Search q={q} setQ={setQ} label={label} create={create} />}
        <div className="min-h-0 overflow-y-auto">{shown.map(([k, l]) => <label key={k} className={ROW}><input type="checkbox" data-go className="size-4 shrink-0 accent-(--color-accent)" checked={value.includes(k)} onChange={(e) => onChange(e.target.checked ? [...value, k] : value.filter((v) => v !== k))} />{l}</label>)}</div>
        {canCreate(create, q, opts) && <button type="button" data-go className={`${ROW} font-semibold text-accent`} onClick={() => { const v = create(q.trim()); if (v != null) { onChange([...value, v]); setQ('') } }}><Plus size={16} aria-hidden />Crear “{q.trim()}”</button>}
      </>
    )}</Pop>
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
    && (!f.st || f.st.split(',').includes(status(a))) && (!f.from || (a.en && a.en >= f.from)) && (!f.to || (a.st && a.st <= f.to)))
}
export function Filters({ f, set, L, search = true, extra }) {
  const own = [...new Set(L.flatMap((a) => a.own))].sort()
  return (
    <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap max-sm:[&>input]:col-span-2">
      {search && <input type="search" className="field min-w-0 flex-1 basis-56" placeholder="Buscar actividad o responsable" aria-label="Buscar" value={f.q} onChange={(e) => set({ q: e.target.value })} />}
      <Pick aria-label="Área" ph="Área" value={f.area} onChange={(e) => set({ area: e.target.value })} items={[['', 'Todas las áreas'], ...S.areas.map((x) => x.name)]} />
      <Pick aria-label="Responsable" ph="Responsable" value={f.who} onChange={(e) => set({ who: e.target.value })} items={[['', 'Todos los responsables'], ...own, ['-', 'Sin asignar']]} />
      <Pick aria-label="Estado" ph="Estado" value={f.st} onChange={(e) => set({ st: e.target.value })} items={[['', 'Todos los estados'], ...Object.entries(STATUS), ...(f.st.includes(',') ? [[f.st, f.st.split(',').map((s) => STATUS[s]).join(' o ')]] : [])]} />
      <Pop label="Fechas" className={`field ${f.from || f.to ? 'border-accent! font-medium' : ''}`} trigger={<><span className="truncate">{f.from && f.to ? `${fd(f.from)} a ${fd(f.to)}` : f.from ? `Desde ${fd(f.from)}` : f.to ? `Hasta ${fd(f.to)}` : 'Fechas'}</span><CalendarDays size={16} aria-hidden className="shrink-0 text-mute" /></>}>{(close) => (
        <div className="grid gap-3 p-2">
          <Field label="Desde"><input type="date" className="field font-normal" max={f.to || undefined} value={f.from} onChange={(e) => set({ from: e.target.value })} /></Field>
          <Field label="Hasta"><input type="date" className="field font-normal" min={f.from || undefined} value={f.to} onChange={(e) => set({ to: e.target.value })} /></Field>
          <div className="flex gap-2"><button type="button" className="btn btn-main min-h-9" onClick={close}>Listo</button>{(f.from || f.to) && <button type="button" className="btn min-h-9" onClick={() => set({ from: '', to: '' })}>Borrar fechas</button>}</div>
        </div>
      )}</Pop>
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
