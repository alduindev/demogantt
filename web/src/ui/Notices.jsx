import { useEffect, useRef, useState } from 'react'
import { Bell, CircleAlert, CircleCheck, FileText, Flag, Info, X } from 'lucide-react'
import { ALERTS, alertTone } from '../lib/model.js'
import { S, act, getVersion, me, myAlerts, readAlert, readAll } from '../lib/engine.js'
import { fd } from '../lib/dates.js'
import { Empty, Pop, tone, useUI } from './kit.jsx'

const ICON = { done: CircleCheck, rev: FileText, late: CircleAlert, risk: Flag, obs: CircleAlert, accent: Info }
const Badge = ({ s }) => { const Icon = ICON[s] || Info; return <span className="avatar size-9" style={tone(s)}><Icon size={18} aria-hidden /></span> }
const KEY = 'ccl-se-notices', EVERY = 3500
const wanted = () => { try { return localStorage.getItem(KEY) !== 'off' } catch { return true } }

/** Campana del encabezado con lo más reciente. */
export function Inbox({ show, setShow }) {
  const { open, go } = useUI(), u = me(), L = myAlerts(), fresh = L.filter((n) => !n.read.includes(u.id)).length
  return (
    <Pop label={fresh ? `Notificaciones, ${fresh} sin leer` : 'Notificaciones'} className="relative size-10 justify-center! rounded-lg hover:bg-bg" trigger={<><Bell size={20} aria-hidden />{fresh > 0 && <span key={fresh} className="pop absolute -top-0.5 -right-1 rounded-full bg-late px-1.5 text-xs leading-5 font-semibold text-white tabular-nums">{fresh > 99 ? '99+' : fresh}</span>}</>}>{(close) => (
      <div className="flex min-h-0 w-[min(360px,calc(100vw-32px))] flex-col">
        <div className="flex items-center justify-between gap-3 px-2.5 py-1.5"><b className="text-base font-semibold">Notificaciones</b><button type="button" className="link text-accent disabled:text-mute disabled:no-underline" disabled={!fresh} onClick={readAll}>Marcar como leídas</button></div>
        <div className="min-h-0 overflow-y-auto">{L.length ? L.slice(0, 8).map((n) => (
          <button key={n.id} type="button" data-go onClick={() => { close(); readAlert(n); open(n.act) }} className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-bg">
            <Badge s={alertTone(n)} /><span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><span className={n.read.includes(u.id) ? 'font-medium' : 'font-semibold'}>{ALERTS[n.type]}</span><span className="shrink-0 text-mute">{n.d === S.day ? 'Hoy' : fd(n.d)}</span></span><span className="line-clamp-2 text-mute wrap-anywhere">{act(n.act).name}</span></span>
            {!n.read.includes(u.id) && <i className="mt-2 size-2 shrink-0 rounded-full bg-accent" title="Sin leer" />}
          </button>
        )) : <div className="px-2.5"><Empty>Aún no tienes notificaciones.</Empty></div>}</div>
        <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-line px-2.5 pt-2.5 pb-1"><label className="flex items-center gap-2"><input type="checkbox" role="switch" className="switch" checked={show} onChange={(e) => setShow(e.target.checked)} />Mostrar en pantalla</label><button type="button" className="link text-accent" onClick={() => { close(); go('alertas') }}>Ver todas</button></div>
      </div>
    )}</Pop>
  )
}
export const useShow = () => { const [v, set] = useState(wanted); return [v, (x) => { try { localStorage.setItem(KEY, x ? 'on' : 'off') } catch { /* solo esta visita */ } set(x) }] }

const count = (L) => Object.entries(L.reduce((o, n) => ({ ...o, [n.type]: (o[n.type] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${ALERTS[k]}: ${n}`).join('. ')
const worst = (L) => (L.some((n) => n.type === 'late') ? 'late' : L.some((n) => n.level > 0) ? 'risk' : L.some((n) => n.type === 'done') ? 'done' : 'accent')
const single = (n) => ({ id: n.id, s: alertTone(n), t: ALERTS[n.type], d: ['done', 'start'].includes(n.type) ? act(n.act).name : `${act(n.act).name}. ${n.why}`, n })

/** Toda alerta nueva aparece en pantalla, la cause la simulación o una persona. Si llegan muchas juntas, una sola las resume.
 *  Al entrar y al abrir Alertas se recuerda lo que sigue sin leer. */
export function Notices({ show, shift, page }) {
  const { open, go } = useUI(), v = getVersion(), [cards, setCards] = useState([]), u = S.u
  const seen = useRef(null), top = () => myAlerts()[0]?.id || 0
  const drop = (id) => setCards((L) => L.filter((c) => c.id !== id))
  const push = (made) => { setCards((C) => [...made, ...C.filter((c) => !made.some((m) => m.id === c.id))].slice(0, 3)); made.forEach((c) => setTimeout(() => drop(c.id), 6500)) }
  if (!seen.current || seen.current.u !== u || seen.current.S !== S) seen.current = { u, S, id: top(), at: 0 }
  useEffect(() => {
    const s = seen.current, flush = () => {
      const L = myAlerts().filter((n) => n.id > s.id)
      if (!L.length) return
      Object.assign(s, { id: L[0].id, at: Date.now() })
      if (show) push(L.length <= 2 ? L.map(single) : [{ id: L[0].id, s: worst(L), t: `${L.length} novedades`, d: count(L) }])
    }
    const t = setTimeout(flush, Math.max(0, s.at + EVERY - Date.now()))
    return () => clearTimeout(t)
  }, [v, show])
  const remind = () => {
    const L = myAlerts().filter((n) => !n.read.includes(u))
    if (show && L.length) push([{ id: 'resumen', s: worst(L), t: L.length === 1 ? 'Tienes 1 alerta sin leer' : `Tienes ${L.length} alertas sin leer`, d: count(L) }])
  }
  useEffect(() => { setCards([]); remind() }, [u, S])
  useEffect(() => { if (page === 'alertas') remind() }, [page])
  return (
    <div role="log" aria-label="Avisos recientes" aria-live="polite" className={`pointer-events-none fixed ${page === 'alertas' ? 'top-40' : 'top-16'} right-3 z-[17] grid w-[min(340px,calc(100vw-24px))] gap-2 transition-[right] duration-300 sm:right-5`} style={shift ? { right: shift + 16 } : undefined}>
      {show && cards.map((c) => (
        <div key={c.id} className="notice pointer-events-auto flex items-start gap-1 rounded-xl border border-line bg-surface p-1.5 shadow-[0_10px_28px_rgb(9_36_66/.2)]">
          <button className="flex min-w-0 flex-1 items-start gap-3 rounded-lg p-1.5 text-left hover:bg-bg" onClick={() => { drop(c.id); if (c.n) { readAlert(c.n); open(c.n.act) } else go('alertas') }}><Badge s={c.s} /><span className="min-w-0 text-sm"><b className="block font-semibold">{c.t}</b><span className="line-clamp-3 text-mute wrap-anywhere">{c.d}</span></span></button>
          <button className="grid size-8 shrink-0 place-items-center rounded-lg text-mute hover:bg-bg" aria-label="Cerrar aviso" onClick={() => drop(c.id)}><X size={16} /></button>
        </div>
      ))}
    </div>
  )
}
