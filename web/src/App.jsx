import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Activity, BarChart3, Bell, Bot, CalendarRange, ClipboardList, FileText, History, LogOut, Megaphone, Menu, MessageCircle, Pause, Play, Settings, Store, Wallet, FileBarChart, X } from 'lucide-react'
import { ACTS, FAIRS, ROLES, T1, USERS } from './lib/catalog.js'
import { S, advance, getVersion, login, logout, me, myNotes, now, roleLabel, subscribe } from './lib/engine.js'
import { fdl } from './lib/dates.js'
import { UI } from './ui/kit.jsx'
import Detail from './ui/Detail.jsx'
import Monitor from './pages/Monitor.jsx'
import Cronograma from './pages/Cronograma.jsx'
import { Pendientes, Documentos } from './pages/Trabajo.jsx'
import { Marketing, Comercial, Presupuestos } from './pages/Areas.jsx'
import { Seguimiento, Notificaciones, Configuracion } from './pages/Registro.jsx'
import { Indicadores, Reportes, Asistente, Agentes } from './pages/Analisis.jsx'

const NAV = [
  ['Monitorear', [['monitor', 'Monitor', Activity, Monitor], ['cronograma', 'Cronograma', CalendarRange, Cronograma], ['seguimiento', 'Historial diario', History, Seguimiento], ['notificaciones', 'Notificaciones', Bell, Notificaciones]]],
  ['Trabajar', [['pendientes', 'Pendientes', ClipboardList, Pendientes], ['documentos', 'Documentos', FileText, Documentos]]],
  ['Áreas', [['marketing', 'Marketing', Megaphone, Marketing], ['comercial', 'Comercial', Store, Comercial], ['presupuestos', 'Presupuestos', Wallet, Presupuestos]]],
  ['Analizar', [['indicadores', 'Indicadores', BarChart3, Indicadores], ['reportes', 'Reportes', FileBarChart, Reportes], ['asistente', 'Asistente', MessageCircle, Asistente], ['agentes', 'Agentes', Bot, Agentes]]],
  ['Sistema', [['configuracion', 'Configuración', Settings, Configuracion]]],
]
const PAGES = Object.fromEntries(NAV.flatMap(([, l]) => l).map((p) => [p[0], p[3]]))
const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
const useHash = () => useSyncExternalStore((f) => (addEventListener('hashchange', f), () => removeEventListener('hashchange', f)), () => location.hash.slice(1))

export default function App() {
  useSyncExternalStore(subscribe, getVersion)
  const hash = useHash()
  const [detail, setDetail] = useState(null)
  const [msg, setMsg] = useState('')
  const [menu, setMenu] = useState(false)
  const [live, setLive] = useState(false)
  const timer = useRef()
  const ui = useMemo(() => ({
    open: setDetail,
    go: (r) => (location.hash = r),
    toast: (t) => { if (!t) return; setMsg(t); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(''), 4000) },
  }), [])
  useEffect(() => {
    if (!live) return
    const t = setInterval(() => (me() && now() < T1 ? advance(1) : setLive(false)), 2500) // un día cada 2,5 segundos
    return () => clearInterval(t)
  }, [live])
  useEffect(() => { setMenu(false); scrollTo(0, 0) }, [hash])

  const u = me()
  if (!u) return <Login />
  const [page, arg] = hash.split('?') // p. ej. #cronograma?late abre el cronograma con ese filtro
  const role = ROLES[u.role], route = role.nav.includes(page) ? page : role.home, Current = PAGES[route]
  const unread = myNotes().filter((n) => !n.read).length

  return (
    <UI.Provider value={ui}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
        {menu && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMenu(false)} />}
        <aside className={`fixed inset-y-0 left-0 z-30 flex w-[260px] flex-col overflow-y-auto bg-navy text-white lg:sticky lg:top-0 lg:h-dvh lg:w-auto ${menu ? '' : 'max-lg:hidden'}`}>
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <span className="text-lg font-bold" style={{ fontStretch: '115%' }}>CCL Smart Events</span>
            <button className="grid size-10 place-items-center lg:hidden" aria-label="Cerrar menú" onClick={() => setMenu(false)}><X size={20} /></button>
          </div>
          <nav className="grid gap-4 px-3 pb-4" aria-label="Secciones">
            {NAV.map(([g, items]) => {
              const L = items.filter(([k]) => role.nav.includes(k))
              return L.length > 0 && (
                <div key={g}>
                  <p className="px-3 pb-1 text-[13px] text-white/65">{g}</p>
                  {L.map(([k, l, Icon]) => (
                    <a key={k} href={`#${k}`} aria-current={route === k ? 'page' : undefined} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-[15px] text-white/90 hover:bg-white/10 aria-[current=page]:bg-white/12 aria-[current=page]:font-semibold aria-[current=page]:text-white aria-[current=page]:shadow-[inset_4px_0_0_var(--color-gold)]">
                      <Icon size={18} aria-hidden />{l}
                      {k === 'notificaciones' && unread > 0 && <span className="ml-auto rounded-md bg-gold px-1.5 text-sm font-semibold text-[#092442] tabular-nums">{unread > 99 ? '99+' : unread}</span>}
                    </a>
                  ))}
                </div>
              )
            })}
          </nav>
          <div className="mt-auto flex items-center gap-3 border-t border-white/15 px-5 py-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-sm font-semibold">{initials(u.name)}</span>
            <span className="min-w-0 flex-1 text-sm leading-tight"><b className="block font-semibold">{u.name}</b>{roleLabel(u) !== u.name && u.role !== 'coo' && <span className="text-white/70">{roleLabel(u)}</span>}</span>
            <button aria-label="Cambiar de perfil" title="Cambiar de perfil" className="grid size-10 place-items-center rounded-lg hover:bg-white/10" onClick={() => { setDetail(null); logout() }}><LogOut size={18} /></button>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-bg px-4 py-2.5 sm:px-6">
            <button className="-ml-2 grid size-10 place-items-center lg:hidden" aria-label="Abrir menú" onClick={() => setMenu(true)}><Menu size={22} /></button>
            <p className="text-[17px] font-semibold">{FAIRS.tec.name} 2027</p>
            <div className="flex flex-wrap items-center gap-2 text-sm sm:ml-auto">
              <span><span className="text-mute">Día simulado:</span> <b className="font-semibold">{fdl(now())}</b></span>
              <button className={`btn min-h-9 ${live ? '' : 'btn-main'}`} onClick={() => setLive(!live)}>{live ? <><Pause size={16} /> Pausar</> : <><Play size={16} /> Simular en vivo</>}</button>
              <button className="btn min-h-9" onClick={() => advance(1)} aria-label="Avanzar 1 día">+1 día</button>
              <button className="btn min-h-9" onClick={() => advance(7)} aria-label="Avanzar 7 días">+7 días</button>
            </div>
          </header>
          <main className="mx-auto max-w-[1400px] p-4 sm:p-6"><Current key={hash} arg={arg} /></main>
        </div>
      </div>
      {detail != null && <Detail key={detail} id={detail} onClose={() => setDetail((d) => (d === detail ? null : d))} />}
      <div role="status" popover="manual" ref={(e) => { if (e) msg ? (e.hidePopover(), e.showPopover()) : e.hidePopover() }} className="fixed inset-auto bottom-5 left-1/2 m-0 max-w-[90vw] -translate-x-1/2 rounded-lg bg-ink px-4 py-3 text-sm font-medium text-bg">{msg}</div>
    </UI.Provider>
  )
}

function Login() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col justify-between gap-10 bg-navy p-6 text-white sm:p-10 lg:p-14">
        <span className="text-lg font-bold" style={{ fontStretch: '115%' }}>CCL Smart Events</span>
        <div>
          <h1 className="max-w-[14ch] text-4xl leading-[1.05] font-bold sm:text-6xl" style={{ fontStretch: '118%' }}>Sigue Tecnosalud día a día</h1>
          <p className="mt-5 max-w-[46ch] text-lg text-white/80">Qué está retrasado, quién lo tiene a cargo y qué falta aprobar en la feria de noviembre de 2027.</p>
        </div>
        <p className="text-white/70">{ACTS.length} actividades en seguimiento</p>
      </section>
      <section className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">
        <h2 className="text-2xl font-bold">Elige un perfil</h2>
        <p className="mt-1 mb-5 text-mute">Versión de demostración: no pide contraseña.</p>
        <ul className="grid max-w-[600px] gap-2">
          {USERS.map((u) => (
            <li key={u.id}><button onClick={() => login(u.id)} className="grid w-full grid-cols-[40px_1fr] items-center gap-4 rounded-lg border border-line bg-surface px-4 py-3 text-left hover:border-accent">
              <span className="grid size-10 place-items-center rounded-full bg-bg text-sm font-semibold">{initials(u.name)}</span>
              <span><b className="font-semibold">{u.name}</b>{u.role === 'res' && <span className="text-mute">, responsable</span>}<span className="block text-sm text-mute">{ROLES[u.role].d}</span></span>
            </button></li>
          ))}
        </ul>
      </section>
    </div>
  )
}
