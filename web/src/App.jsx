import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Bell, Bot, CalendarDays, ChartGantt, ChevronsUpDown, ClipboardCheck, FileBarChart, FileText, FolderKanban, House, ListChecks, LogOut, Menu, Pause, Play, Settings, X } from 'lucide-react'
import { ROLES } from './lib/model.js'
import { S, act, advance, can, canSee, getVersion, login, logout, me, myAlerts, projects, setProject, storageFull, subscribe } from './lib/engine.js'
import { diff, fdl } from './lib/dates.js'
import { Avatar, Modal, Pick, UI } from './ui/kit.jsx'
import Detail from './ui/Detail.jsx'
import ActForm from './ui/ActForm.jsx'
import logo from './assets/logo-ccl.webp'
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

  const leave = () => { setDetail(null); setLive(false); location.hash = '' }
  const nav = NAV.filter((n) => !n[4] || n[4]()), cur = nav.find((n) => n[0] === page) || nav[0], Current = cur[3]
  const unread = myAlerts().filter((n) => !n.read.includes(u.id)).length, P = projects(), shown = detail && act(detail.id) && canSee(act(detail.id))
  return (
    <UI.Provider value={ui}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
        {menu && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMenu(false)} />}
        <aside className={`fixed inset-y-0 left-0 z-30 flex w-[260px] flex-col overflow-y-auto bg-navy text-white lg:sticky lg:top-0 lg:h-dvh lg:w-auto ${menu ? '' : 'max-lg:hidden'}`}>
          <div className="flex items-start justify-between px-5 pt-5 pb-4">
            <div><img src={logo} alt="Cámara de Comercio de Lima" width="800" height="182" className="h-auto w-[168px]" /><span className="mt-2.5 block text-[15px] font-semibold text-gold" style={{ fontStretch: '115%' }}>Smart Events</span></div>
            <button className="grid size-10 place-items-center lg:hidden" aria-label="Cerrar menú" onClick={() => setMenu(false)}><X size={20} /></button>
          </div>
          <nav className="grid gap-0.5 px-3 pb-4" aria-label="Secciones">
            {nav.map(([k, l, Icon]) => (
              <a key={k} href={`#${k}`} aria-current={cur[0] === k ? 'page' : undefined} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-[15px] text-white/90 transition-colors hover:bg-white/10 aria-[current=page]:[&>svg]:text-gold aria-[current=page]:bg-white/12 aria-[current=page]:font-semibold aria-[current=page]:text-white aria-[current=page]:shadow-[inset_4px_0_0_var(--color-gold)]">
                <Icon size={18} aria-hidden />{l}
                {k === 'alertas' && unread > 0 && <span key={unread} className="pop ml-auto rounded-md bg-gold px-1.5 text-sm font-semibold text-navy tabular-nums">{unread > 99 ? '99+' : unread}</span>}
              </a>
            ))}
          </nav>
          <div className="mt-auto border-t border-white/15 p-3">
            <Pick aria-label="Cambiar de perfil" className="w-full rounded-lg px-2 py-2 hover:bg-white/10" value={u.id} onChange={(e) => { leave(); login(+e.target.value) }} items={S.users.filter((x) => x.on).map((x) => [x.id, `${x.name}, ${ROLES[x.role].l.toLowerCase()}`])} add={['Salir', () => { leave(); logout() }, <LogOut key="i" size={16} aria-hidden />]}>
              <Avatar name={u.name} />
              <span className="min-w-0 flex-1 text-sm leading-tight"><b className="block truncate font-semibold">{u.name}</b><span className="block truncate text-white/70">{ROLES[u.role].l}</span></span>
              <ChevronsUpDown size={16} aria-hidden className="shrink-0 text-white/70" />
            </Pick>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="sticky top-0 z-10 flex items-center justify-between bg-navy px-4 py-2 text-white lg:hidden"><button className="-ml-2 grid size-10 place-items-center" aria-label="Abrir menú" onClick={() => setMenu(true)}><Menu size={22} /></button><img src={logo} alt="Cámara de Comercio de Lima" width="800" height="182" className="h-7 w-auto" /></div>
          <header className="z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2.5 sm:px-6 lg:sticky lg:top-0">
            {P.length > 1 || can('projects') ? <Pick aria-label="Proyecto" className="max-w-[60vw] font-semibold" value={S.cur || ''} onChange={(e) => setProject(+e.target.value || null)} items={[...P.map((p) => [p.id, p.name]), ...(P.length > 1 ? [['', 'Todos los proyectos']] : [])]} add={can('projects') ? ['Nuevo proyecto', () => ui.go('proyectos?nuevo')] : null} /> : <b className="text-[17px] font-semibold">{P[0]?.name}</b>}
            <div className="flex flex-wrap items-center gap-2 text-sm sm:ml-auto">
              <span><span className="text-mute">Día simulado:</span> <b className="font-semibold">{fdl(S.day)}</b></span>
              <button className={`btn min-h-9 ${live ? '' : 'btn-main'}`} onClick={() => setLive(!live)}>{live ? <><i className="live size-2 rounded-full bg-late" /><Pause size={16} /> Pausar</> : <><Play size={16} /> Simular en vivo</>}</button>
              <button className="btn min-h-9" onClick={() => advance(1)}>+1 día</button>
              <button className="btn min-h-9" onClick={() => advance(7)}>+7 días</button>
            </div>
          </header>
          {storageFull && <p role="alert" className="bg-gold px-4 py-2 text-sm font-medium text-navy sm:px-6">El navegador no tiene espacio para guardar más. Lo último que hiciste se perderá al cerrar la página.</p>}
          <main className="mx-auto max-w-[1400px] p-4 sm:p-6"><div key={`${hash}-${u.id}-${S.cur}`} className="enter"><Current arg={arg} /></div></main>
        </div>
      </div>
      {shown && <Detail key={detail.id} id={detail.id} tab={detail.tab} onClose={() => setDetail((d) => (d === detail ? null : d))} />}
      {form && <ActForm id={form.id} preset={form.preset} onClose={() => setForm(null)} />}
      {ask && <Modal title={ask.action} onClose={() => setAsk(null)}>{(close) => <><p>{ask.text}</p><div className="mt-5 flex gap-2"><button className="btn border-late bg-late text-white hover:border-late hover:brightness-110" onClick={() => { close(); ask.fn() }}>{ask.action}</button><button className="btn" autoFocus onClick={close}>Cancelar</button></div></>}</Modal>}
      <div role="status" popover="manual" ref={(e) => { if (e) msg ? (e.hidePopover(), e.showPopover()) : e.hidePopover() }} className="fixed inset-auto bottom-5 left-1/2 m-0 max-w-[90vw] -translate-x-1/2 rounded-lg border-l-4 border-gold bg-navy px-4 py-3 text-sm font-medium text-white shadow-lg">{msg}</div>
    </UI.Provider>
  )
}

/** El calendario real de la feria por área, con el día del evento. */
function Plan() {
  const A = S.acts.filter((a) => a.st && a.en), p = projects()[0] || S.projects?.[0], ends = (k) => A.map((a) => a[k]).sort()
  if (!A.length) return null
  const from = ends('st')[0], span = diff(from, ends('en').at(-1)) || 1, at = (d) => (100 * diff(from, d)) / span
  const rows = S.areas.map((x) => [x.name, A.filter((a) => a.area === x.name)]).filter(([, L]) => L.length).map(([n, L]) => [n, L.map((a) => a.st).sort()[0], L.map((a) => a.en).sort().at(-1)]).sort((a, b) => (a[1] < b[1] ? -1 : 1)).slice(0, 7)
  return (
    <div className="hidden sm:block">
      <div className="relative grid gap-2.5" aria-hidden>
        {rows.map(([n, a, b], i) => <div key={n} className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-3 text-sm text-white/80"><span className="truncate">{n}</span><span className="relative h-2.5 rounded-full bg-white/10"><i className={`grow absolute inset-y-0 rounded-full ${i % 2 ? 'bg-pro' : 'bg-gold'}`} style={{ left: `${at(a)}%`, width: `${Math.max(2, at(b) - at(a))}%`, animationDelay: `${i * 80}ms` }} /></span></div>)}
      </div>
      <p className="mt-4 text-sm text-white/80">{S.acts.length} actividades en seguimiento{p?.event ? `, evento el ${fdl(p.event).replace(/^.*?, /, '')}` : ''}</p>
    </div>
  )
}
function Login() {
  const U = S.users.filter((u) => u.on), n = (u) => S.acts.filter((a) => a.own.includes(u.name)).length, main = U.filter((u) => u.role !== 'res' || U.filter((x) => x.role === 'res').indexOf(u) < 2), more = U.filter((u) => !main.includes(u))
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col justify-between gap-10 bg-navy p-6 text-white sm:p-10 lg:sticky lg:top-0 lg:h-dvh lg:px-14">
        <div><img src={logo} alt="Cámara de Comercio de Lima" width="800" height="182" className="h-auto w-[230px]" /><span className="mt-3 block text-lg font-semibold text-gold" style={{ fontStretch: '115%' }}>Smart Events</span></div>
        <div>
          <h1 className="max-w-[14ch] text-4xl leading-[1.05] font-bold sm:text-[52px]" style={{ fontStretch: '118%' }}>Sigue Tecnosalud {'día\u00a0a\u00a0día'}</h1>
          <p className="mt-5 max-w-[46ch] text-lg text-white/80">Qué está vencido, quién lo tiene a cargo y qué falta aprobar en la feria de noviembre de 2027.</p>
        </div>
        <Plan />
      </section>
      <section className="flex flex-col justify-center p-6 sm:p-10 lg:px-14 lg:py-6">
        <h2 className="text-2xl font-bold">Elige un perfil</h2>
        <p className="mt-1 mb-4 text-mute">Versión de demostración: no pide contraseña.</p>
        <ul className="grid max-w-[640px] gap-1.5">
          {main.map((u) => (
            <li key={u.id}><button onClick={() => login(u.id)} className="grid w-full grid-cols-[40px_1fr] items-center gap-4 rounded-lg border border-line bg-surface px-4 py-2 text-left transition hover:border-accent active:scale-99">
              <Avatar name={u.name} className="size-10" />
              <span><b className="font-semibold">{u.name}</b><span className="block text-sm text-mute">{ROLES[u.role].l}{u.role === 'res' ? `, ${n(u)} actividades` : u.area ? `, área ${u.area}` : ''}. {ROLES[u.role].d}</span></span>
            </button></li>
          ))}
        </ul>
        {more.length > 0 && <div className="mt-4 flex max-w-[600px] flex-wrap items-center gap-3 text-sm font-medium">Otro usuario<Pick aria-label="Otro usuario" className="min-w-0 flex-1" value="" onChange={(e) => login(+e.target.value)} items={[['', 'Elige un nombre'], ...more.map((u) => [u.id, `${u.name}, ${ROLES[u.role].l.toLowerCase()}`])]} /></div>}
      </section>
    </div>
  )
}
