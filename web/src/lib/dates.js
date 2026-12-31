// Todas las fechas se guardan y comparan como texto ISO (AAAA-MM-DD).
const cache = new Map()
export const pd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Número de día, para restar fechas. */
export const dn = (s) => { let n = cache.get(s); if (n == null) { const [y, m, d] = s.split('-').map(Number); cache.set(s, (n = Date.UTC(y, m - 1, d) / 864e5)) } return n }
export const diff = (a, b) => dn(b) - dn(a)
export const add = (s, n) => new Date((dn(s) + n) * 864e5).toISOString().slice(0, 10)
export const dow = (s) => new Date(dn(s) * 864e5).getUTCDay()
export const valid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(dn(s)) && add(s, 0) === s
/** Ajusta los tramos de trabajo a unas fechas. Las pausas se conservan mientras quepan. */
export function fitBlocks(blocks, st, en) {
  if (!st) return []
  const bl = blocks.filter(([i, f]) => f >= st && i <= en).map((b) => [...b])
  if (!bl.length) return [[st, en]]
  bl[0][0] = st; bl.at(-1)[1] = en
  return bl
}
const loc = (s, o) => pd(s).toLocaleDateString('es-PE', o).replace('.', '')
export const fd = (s) => (s ? loc(s, { day: 'numeric', month: 'short' }) : 'sin fecha')
export const fdy = (s) => (s ? loc(s, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha')
export const fdl = (s) => pd(s).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const pct = (n) => `${Math.round(n)}%`
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
