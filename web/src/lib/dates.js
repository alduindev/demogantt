const DAY = 864e5
export const pd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const diff = (a, b) => Math.round((b - a) / DAY)
export const fd = (d) => (d ? d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }) : 'sin fecha')
export const fdl = (d) => d.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
export const pct = (n) => `${Math.round(n)}%`
export const num = (n) => Math.round(n).toLocaleString('es-PE')
export const money = (n) => `S/ ${num(n)}`
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
