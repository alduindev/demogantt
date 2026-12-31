import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Bell, Bot, CalendarDays, ChartGantt, ClipboardCheck, FileBarChart, FileText, FolderKanban, House, ListChecks, LogOut, Menu, Pause, Play, Settings, X } from 'lucide-react'
import { ROLES } from './lib/model.js'
import { S, act, advance, can, canSee, getVersion, login, logout, me, myAlerts, projects, setProject, storageFull, subscribe } from './lib/engine.js'
import { fdl } from './lib/dates.js'
import { Modal, Pick, UI } from './ui/kit.jsx'
import Detail from './ui/Detail.jsx'
import ActForm from './ui/ActForm.jsx'
import Inicio from './pages/Inicio.jsx'
import Proyectos from './pages/Proyectos.jsx'
import Gantt from './pages/Gantt.jsx'
import { Entregables, MisActividades, Seguimiento } from './pages/Trabajo.jsx'
import Calendario from './pages/Calendario.jsx'
import Alertas from './pages/Alertas.jsx'
import Asistente from './pages/Asistente.jsx'
import Reportes from './pages/Reportes.jsx'
import Admin from './pages/Admin.jsx'

// [ruta, nombre, icono, página, permiso]
const NAV = [
  ['inicio', 'Inicio', House, Inicio], ['proyectos', 'Proyectos', FolderKanban, Proyectos], ['gantt', 'Cronograma Gantt', ChartGantt, Gantt], ['mias', 'Mis actividades', ListChecks, MisActividades, () => can('own')],
  ['seguimiento', 'Seguimiento diario', ClipboardCheck, Seguimiento], ['entregables', 'Entregables', FileText, Entregables], ['calendario', 'Calendario', CalendarDays, Calendario], ['alertas', 'Alertas', Bell, Alertas],
  ['asistente', 'Asistente IA', Bot, Asistente], ['reportes', 'Reportes', FileBarChart, Reportes, () => can('reports')], ['admin', 'Administración', Settings, Admin, () => can('admin')],
]
const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
const useHash = () => useSyncExternalStore((f) => (addEventListener('hashchange', f), () => removeEventListener('hashchange', f)), () => location.hash.slice(1))

export default function App() {
  useSyncExternalStore(subscribe, getVersion)
  const hash = useHash()
  const [detail, setDetail] = useState(null), [form, setForm] = useState(null), [ask, setAsk] = useState(null)
  const [msg, setMsg] = useState(''), [menu, setMenu] = useState(false), [live, setLive] = useState(false)
  const timer = useRef()
  const ui = useMemo(() => ({
    open: (id, tab) => setDetail(id ? { id, tab } : null),
    go: (r) => (location.hash = r),
    edit: (id, preset) => setForm({ id, preset }),
    confirm: (text, action, fn) => setAsk({ text, action, fn }),
    toast: (t) => { if (!t) return; setMsg(t); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(''), 4500) },
  }), [])
  useEffect(() => {
    if (!live) return
    const t = setInterval(() => (me() ? advance(1) : setLive(false)), 2500) // un día cada 2,5 segundos
    return () => clearInterval(t)
  }, [live])
  const u = me(), [page, arg] = hash.split('?')
  useEffect(() => { setMenu(false); scrollTo(0, 0) }, [hash])
  // Enlace directo a una actividad, como el que llevan los avisos: #act?12
  useEffect(() => { if (u && page === 'act') { const a = act(+arg); if (a && canSee(a)) { if (S.cur && S.cur !== a.p) setProject(a.p); setDetail({ id: a.id }) } else ui.toast('No tienes acceso a esa actividad o ya no existe.'); location.replace('#gantt') } }, [hash, u?.id])
  if (!u) return <Login />

  const nav = NAV.filter((n) => !n[4] || n[4]()), cur = nav.find((n) => n[0] === page) || nav[0], Current = cur[3]
  const unread = myAlerts().filter((n) => !n.read.includes(u.id)).length, P = projects(), shown = detail && act(detail.id) && canSee(act(detail.id))
  return (
    <UI.Provider value={ui}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
        {menu && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMenu(false)} />}
        <aside className={`fixed inset-y-0 left-0 z-30 flex w-[260px] flex-col overflow-y-auto bg-navy text-white lg:sticky lg:top-0 lg:h-dvh lg:w-auto ${menu ? '' : 'max-lg:hidden'}`}>
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <span className="text-lg font-bold" style={{ fontStretch: '115%' }}>CCL Smart Events</span>
            <button className="grid size-10 place-items-center lg:hidden" aria-label="Cerrar menú" onClick={() => setMenu(false)}><X size={20} /></button>
          </div>
          <nav className="grid gap-0.5 px-3 pb-4" aria-label="Secciones">
            {nav.map(([k, l, Icon]) => (
              <a key={k} href={`#${k}`} aria-current={cur[0] === k ? 'page' : undefined} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-[15px] text-white/90 hover:bg-white/10 aria-[current=page]:bg-white/12 aria-[current=page]:font-semibold aria-[current=page]:text-white aria-[current=page]:shadow-[inset_4px_0_0_var(--color-gold)]">
                <Icon size={18} aria-hidden />{l}
                {k === 'alertas' && unread > 0 && <span className="ml-auto rounded-md bg-gold px-1.5 text-sm font-semibold text-navy tabular-nums">{unread > 99 ? '99+' : unread}</span>}
              </a>
            ))}
          </nav>
          <div className="mt-auto flex items-center gap-3 border-t border-white/15 px-5 py-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-sm font-semibold">{initials(u.name)}</span>
            <span className="min-w-0 flex-1 text-sm leading-tight"><b className="block font-semibold">{u.name}</b><span className="text-white/70">{ROLES[u.role].l}</span></span>
            <button aria-label="Cambiar de perfil" title="Cambiar de perfil" className="grid size-10 place-items-center rounded-lg hover:bg-white/10" onClick={() => { setDetail(null); setLive(false); logout(); location.hash = '' }}><LogOut size={18} /></button>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-bg px-4 py-2.5 sm:px-6">
            <button className="-ml-2 grid size-10 place-items-center lg:hidden" aria-label="Abrir menú" onClick={() => setMenu(true)}><Menu size={22} /></button>
            <Pick aria-label="Proyecto" className="max-w-[60vw] font-semibold!" value={S.cur || ''} onChange={(e) => setProject(+e.target.value || null)} items={[...P.map((p) => [p.id, p.name]), ...(P.length > 1 ? [['', 'Todos los proyectos']] : [])]} />
            <div className="flex flex-wrap items-center gap-2 text-sm sm:ml-auto">
              <span><span className="text-mute">Día simulado:</span> <b className="font-semibold">{fdl(S.day)}</b></span>
              <button className={`btn min-h-9 ${live ? '' : 'btn-main'}`} onClick={() => setLive(!live)}>{live ? <><Pause size={16} /> Pausar</> : <><Play size={16} /> Simular en vivo</>}</button>
              <button className="btn min-h-9" onClick={() => advance(1)}>+1 día</button>
              <button className="btn min-h-9" onClick={() => advance(7)}>+7 días</button>
            </div>
          </header>
          {storageFull && <p role="alert" className="bg-gold px-4 py-2 text-sm font-medium text-navy sm:px-6">El navegador no tiene espacio para guardar más. Lo último que hiciste se perderá al cerrar la página.</p>}
          <main className="mx-auto max-w-[1400px] p-4 sm:p-6"><Current key={`${hash}-${u.id}-${S.cur}`} arg={arg} /></main>
        </div>
      </div>
      {shown && <Detail key={detail.id} id={detail.id} tab={detail.tab} onClose={() => setDetail((d) => (d === detail ? null : d))} />}
      {form && <ActForm id={form.id} preset={form.preset} onClose={() => setForm(null)} />}
      {ask && <Modal title={ask.action} onClose={() => setAsk(null)}>{(close) => <><p>{ask.text}</p><div className="mt-5 flex gap-2"><button className="btn border-late bg-late text-white hover:border-late hover:brightness-110" onClick={() => { close(); ask.fn() }}>{ask.action}</button><button className="btn" autoFocus onClick={close}>Cancelar</button></div></>}</Modal>}
      <div role="status" popover="manual" ref={(e) => { if (e) msg ? (e.hidePopover(), e.showPopover()) : e.hidePopover() }} className="fixed inset-auto bottom-5 left-1/2 m-0 max-w-[90vw] -translate-x-1/2 rounded-lg bg-ink px-4 py-3 text-sm font-medium text-bg">{msg}</div>
    </UI.Provider>
  )
}

function Login() {
  const U = S.users.filter((u) => u.on), n = (u) => S.acts.filter((a) => a.own.includes(u.name)).length, main = U.filter((u) => u.role !== 'res' || U.filter((x) => x.role === 'res').indexOf(u) < 2), more = U.filter((u) => !main.includes(u))
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col justify-between gap-10 bg-navy p-6 text-white sm:p-10 lg:p-14">
        <span className="text-lg font-bold" style={{ fontStretch: '115%' }}>CCL Smart Events</span>
        <div>
          <h1 className="max-w-[14ch] text-4xl leading-[1.05] font-bold sm:text-6xl" style={{ fontStretch: '118%' }}>Sigue Tecnosalud día a día</h1>
          <p className="mt-5 max-w-[46ch] text-lg text-white/80">Qué está retrasado, quién lo tiene a cargo y qué falta aprobar en la feria de noviembre de 2027.</p>
        </div>
        <p className="text-white/70">{S.acts.length} actividades en seguimiento</p>
      </section>
      <section className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">
        <h2 className="text-2xl font-bold">Elige un perfil</h2>
        <p className="mt-1 mb-5 text-mute">Versión de demostración: no pide contraseña.</p>
        <ul className="grid max-w-[600px] gap-2">
          {main.map((u) => (
            <li key={u.id}><button onClick={() => login(u.id)} className="grid w-full grid-cols-[40px_1fr] items-center gap-4 rounded-lg border border-line bg-surface px-4 py-2.5 text-left hover:border-accent">
              <span className="grid size-10 place-items-center rounded-full bg-bg text-sm font-semibold">{initials(u.name)}</span>
              <span><b className="font-semibold">{u.name}</b><span className="block text-sm text-mute">{ROLES[u.role].l}{u.role === 'res' ? `, ${n(u)} actividades` : u.area ? `, área ${u.area}` : ''}. {ROLES[u.role].d}</span></span>
            </button></li>
          ))}
        </ul>
        {more.length > 0 && <label className="mt-4 flex max-w-[600px] flex-wrap items-center gap-3 text-sm font-medium">Otro usuario<Pick className="min-w-0 flex-1" value="" onChange={(e) => login(+e.target.value)} items={[['', 'Elige un nombre'], ...more.map((u) => [u.id, `${u.name}, ${ROLES[u.role].l.toLowerCase()}`])]} /></label>}
      </section>
    </div>
  )
}
