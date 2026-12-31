import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { GripHorizontal, Maximize2, Minus, Paperclip, Pause, Play, RotateCcw } from 'lucide-react'
import { S, advance, atZero, lastDay, me, reset } from '../lib/engine.js'
import { diff, fdl, fdy } from '../lib/dates.js'
import { onSlots, slots } from '../lib/slots.js'
import { motionOn, setMotion } from '../lib/motion.js'
import { Tabs } from './kit.jsx'

const KEY = 'ccl-se-sim', SPEED = { lenta: 2000, normal: 1000, rapida: 350 }, GAP = 8
const WIPE = 'Se borrarán los proyectos, actividades y cambios guardados en este navegador. No se puede deshacer.'
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }

/** Ventana flotante de la demostración: está fuera del sistema, se mueve y se minimiza. */
export default function Simulator({ shift, live, setLive, toast, confirm }) {
  const [v, setV] = useState(() => ({ r: 20, b: 20, min: innerWidth < 640, speed: 'normal', ...saved() })), [anim, setAnim] = useState(motionOn), box = useRef(null), from = useRef(null)
  const slot = useSyncExternalStore(onSlots, slots)[0]
  const put = (p) => setV((x) => ({ ...x, ...p })), end = lastDay(), over = S.day >= end, right = shift ? Math.max(v.r, shift + 16) : v.r
  // La posición se mide desde abajo a la derecha y nunca sale de la pantalla.
  const fit = (r, b) => { const e = box.current, W = document.documentElement.clientWidth; return { r: Math.max(GAP, Math.min(r, W - e.offsetWidth - GAP)), b: Math.max(GAP, Math.min(b, innerHeight - e.offsetHeight - GAP)) } }
  useLayoutEffect(() => { const f = () => setV((x) => ({ ...x, ...fit(x.r, x.b) })); f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [v.min, !!slot])
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* sin espacio: solo se pierde la posición */ } }, [v])
  useEffect(() => {
    if (!live) return
    const t = setInterval(() => {
      if (!me()) return setLive(false)
      if (S.day >= lastDay()) { setLive(false); return toast('El proyecto llegó a su fecha de fin.') }
      advance(1)
    }, SPEED[v.speed] || SPEED.normal)
    return () => clearInterval(t)
  }, [live, v.speed])
  const drag = {
    onPointerDown: (e) => { if (e.button || e.target.closest('button')) return; from.current = { x: e.clientX, y: e.clientY, r: right, b: v.b }; e.currentTarget.setPointerCapture(e.pointerId) },
    onPointerMove: (e) => { const f = from.current; if (f) put(fit(f.r - e.clientX + f.x, f.b - e.clientY + f.y)) },
    onPointerUp: () => { from.current = null }, onPointerCancel: () => { from.current = null },
  }
  const play = () => setLive(!live), PlayIcon = live ? Pause : Play, icon = 'grid size-9 shrink-0 place-items-center rounded-lg hover:bg-white/15'
  return (
    <aside ref={box} aria-label="Simulador de la demostración" className={`${v.min ? 'bump-a' : 'bump-b'} fixed z-[15] overflow-hidden rounded-xl border border-navy bg-surface shadow-[0_14px_40px_rgb(9_36_66/.3)]`} style={{ right, bottom: v.b }}>
      <div {...drag} className="flex cursor-grab touch-none items-center gap-2 bg-navy py-1.5 pr-1.5 pl-3 text-white select-none active:cursor-grabbing">
        {live ? <i className="live size-2.5 shrink-0 rounded-full bg-gold" /> : <GripHorizontal size={16} aria-hidden className="shrink-0 text-white/60" />}
        <span className="mr-auto pr-2 text-sm font-semibold tabular-nums">{v.min ? fdy(S.day) : 'Simulador'}</span>
        {v.min && <button className={icon} disabled={over} aria-label={live ? 'Pausar la simulación' : 'Simular en vivo'} title={live ? 'Pausar' : 'Simular en vivo'} onClick={play}><PlayIcon size={16} /></button>}
        <button className={icon} aria-label={v.min ? 'Abrir el simulador' : 'Minimizar el simulador'} title={v.min ? 'Abrir' : 'Minimizar'} onClick={() => put({ min: !v.min })}>{v.min ? <Maximize2 size={15} /> : <Minus size={17} />}</button>
      </div>
      {!v.min && <div className="grid w-[272px] gap-3 p-3.5 text-sm">
        <div>
          <p className="font-semibold first-letter:uppercase">{fdl(S.day)}</p>
          <div className="mt-2 h-1.5 rounded-full bg-line"><i className="grow block h-full rounded-full bg-gold" style={{ width: `${Math.max(0, Math.min(100, (100 * diff(S.d0, S.day)) / (diff(S.d0, end) || 1)))}%` }} /></div>
        </div>
        <button className={`btn ${live ? '' : 'btn-main'}`} disabled={over && !live} onClick={play}><PlayIcon size={16} /> {live ? 'Pausar' : over ? 'Proyecto terminado' : 'Simular en vivo'}</button>
        <div className="grid grid-cols-3 gap-1.5">{[[1, '+1 día'], [7, '+7 días'], [30, '+30 días']].map(([n, l]) => <button key={n} className="btn min-h-9 px-1" disabled={over} onClick={() => advance(Math.min(n, diff(S.day, end)))}>{l}</button>)}</div>
        <div className="flex items-center justify-between gap-2"><span className="text-mute">Velocidad</span><Tabs label="Velocidad" value={v.speed} onChange={(speed) => put({ speed })} items={[['lenta', '½×'], ['normal', '1×'], ['rapida', '3×']]} /></div>
        <label className="flex items-center justify-between gap-2"><span className="text-mute">Animaciones</span><input type="checkbox" role="switch" className="switch" checked={anim} onChange={(e) => { setMotion(e.target.checked); setAnim(e.target.checked) }} /></label>
        {slot && <button className="btn min-h-9 justify-start" title={slot.name} onClick={slot.run}><Paperclip size={15} aria-hidden className="shrink-0" /><span className="truncate">Adjuntar archivo de ejemplo</span></button>}
        {!S.projects.length && <p className="text-mute">Al simular, el equipo crea una feria y registra su plan, sus avances y sus entregables.</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-3">{(!atZero() || S.projects.length > 0) && <button className="link flex items-center gap-1.5 text-accent" onClick={() => confirm(WIPE, 'Empezar en 0', () => { setLive(false); reset(); toast('Listo: no hay proyectos ni actividades.') })}><RotateCcw size={14} aria-hidden /> Empezar en 0</button>}
          <button className="link text-accent" title="Tecnosalud 2027 al 25 de agosto de 2027, con trabajo en cada etapa" onClick={() => confirm(WIPE, 'Cargar ejemplo avanzado', () => { setLive(false); reset(true); toast('Tecnosalud 2027 cargado, al 25 de agosto de 2027.') })}>Cargar ejemplo avanzado</button></div>
      </div>}
    </aside>
  )
}
