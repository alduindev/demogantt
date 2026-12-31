// Animaciones: encendidas siempre, aunque el equipo las tenga apagadas. Se apagan solo desde el simulador.
const KEY = 'ccl-se-motion'
const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }
let on = true
const apply = (v) => { on = v; document.documentElement.dataset.motion = v ? 'on' : 'off' }
export const motionOn = () => on
export const startMotion = () => apply(read() !== 'off')
export const setMotion = (v) => { try { localStorage.setItem(KEY, v ? 'on' : 'off') } catch { /* solo dura esta visita */ } apply(v) }
