// Entregables que esperan un archivo en pantalla. Solo los usa la ventana flotante, para adjuntar uno de ejemplo.
let L = []
const subs = new Set(), tell = () => subs.forEach((f) => f())
export const slots = () => L
export const onSlots = (f) => (subs.add(f), () => subs.delete(f))
/** Registra un entregable abierto; devuelve cómo retirarlo. */
export const addSlot = (s) => { L = [...L, s]; tell(); return () => { L = L.filter((x) => x !== s); tell() } }
