// Animaciones: siguen al equipo hasta que la persona elige en el simulador.
const KEY = 'ccl-se-motion'
const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }
let on = true
const apply = (v) => { on = v; document.documentElement.dataset.motion = v ? 'on' : 'off' }
export const motionOn = () => on
export const startMotion = () => { const k = read(); apply(k ? k === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches) }
export const setMotion = (v) => { try { localStorage.setItem(KEY, v ? 'on' : 'off') } catch { /* solo dura esta visita */ } apply(v) }
