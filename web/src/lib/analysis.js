// Ruta crítica, efecto de retrasos, riesgo y recomendaciones. Son cálculos sobre el cronograma, no un modelo de IA.
import { add, diff, dow, fdy, plural } from './dates.js'
import { S, act, bossOf, delsOf, lag, missing, expected, isActive, kids, leaves, nexts, openIncs, outOk, paused, progress, project, status, summary } from './engine.js'

/** Días que la actividad puede atrasarse sin afectar a otra ni al evento (o al cierre, si es posterior). */
export function slackMap() {
  const memo = new Map(), going = new Set()
  const end = (a) => {
    if (memo.has(a.id)) return memo.get(a.id)
    const p = project(a.p), limit = p.event && a.en < p.event ? add(p.event, -1) : p.en > a.en ? p.en : a.en
    if (going.has(a.id)) return limit
    going.add(a.id)
    let last = limit
    for (const b of nexts(a)) if (b.en && !b.done && b.st > a.en) { const x = add(end(b), -diff(b.st, b.en) - 1); if (x < last) last = x }
    going.delete(a.id); memo.set(a.id, last)
    return last
  }
  const out = new Map()
  for (const a of S.acts) if (a.en && !a.done) out.set(a.id, diff(a.en, end(a)))
  return out
}
export const isCritical = (a, slack) => !a.done && (a.prio === 'critica' || (slack.has(a.id) && slack.get(a.id) <= S.rules.slack))

/** Efecto en cadena de atrasar `n` días una actividad. */
export function impact(a, n) {
  const moved = new Map([[a.id, n]]), queue = [a]
  while (queue.length) {
    const x = queue.shift(), d = moved.get(x.id)
    for (const b of nexts(x)) {
      if (b.done || !b.st || !x.en) continue
      const push = d - Math.max(0, diff(x.en, b.st) - 1)
      if (push > (moved.get(b.id) || 0) && moved.size < 500) { moved.set(b.id, push); queue.push(b) }
    }
  }
  const p = project(a.p), list = [...moved].filter(([i]) => i !== a.id).map(([i, d]) => ({ a: act(i), d, en: add(act(i).en, d) }))
  const crosses = [{ a, d: n, en: a.en && add(a.en, n) }, ...list].filter((x) => x.en && p.event && x.a.en < p.event && x.en >= p.event)
  return { list, crosses }
}
/** Fecha probable de término al ritmo real que lleva. */
export function forecast(a) {
  if (!isActive(a) || !a.prog || a.prog >= 100) return null
  const e = expected(a)
  if (e <= 0) return null
  const days = diff(a.st, a.en) + 1
  return add(a.st, Math.min(900, Math.ceil((days * e) / a.prog)) - 1)
}

export const gap = (a) => (expected(a) ?? 0) - progress(a)
export const attention = (L) => leaves(L).map((a) => [a, status(a)]).filter(([, s]) => ['late', 'risk', 'obs'].includes(s))
  .sort(([a, s], [b, t]) => ['late', 'obs', 'risk'].indexOf(s) - ['late', 'obs', 'risk'].indexOf(t) || gap(b) - gap(a)).map(([a]) => a)
export const dueWithin = (L, n) => leaves(L).filter((a) => !a.done && a.en && a.en >= S.day && diff(S.day, a.en) <= n).sort((a, b) => (a.en < b.en ? -1 : 1))
export const idle = (L, n = S.rules.idle) => leaves(L).filter((a) => isActive(a) && !paused(a) && status(a) !== 'rev' && diff(a.upd > a.st ? a.upd : a.st, S.day) >= n)
/** Avance alto sin un entregable que lo respalde. */
export const unproven = (L) => leaves(L).filter((a) => !a.done && a.prog >= 80 && !delsOf(a).length)

export function groupBy(L, keys) {
  const m = new Map()
  for (const a of leaves(L)) for (const k of keys(a)) (m.get(k) || m.set(k, []).get(k)).push(a)
  return [...m].map(([k, A]) => ({ k, A, ...summary(A) }))
}
export const byArea = (L) => groupBy(L, (a) => [a.area]).sort((a, b) => (a.comply ?? 101) - (b.comply ?? 101))
export const byOwner = (L) => groupBy(L, (a) => (a.own.length ? a.own : ['Sin asignar'])).sort((a, b) => (a.comply ?? 101) - (b.comply ?? 101))

/** Nivel de riesgo: pesa retrasos (3), observados (2) y en riesgo (1) sobre las actividades en curso. */
export function riskLevel(L) {
  const { c } = summary(L), open = c.late + c.obs + c.risk + c.pro + c.rev, x = open ? (3 * c.late + 2 * c.obs + c.risk) / (3 * open) : 0
  const [l, s] = x >= 0.5 ? ['Crítico', 'late'] : x >= 0.3 ? ['Alto', 'late'] : x >= 0.12 ? ['Medio', 'risk'] : ['Bajo', 'done']
  return { l, s, x }
}
export function advice(L) {
  const R = [], att = attention(L), late = att.filter((a) => status(a) === 'late'), risk = att.filter((a) => status(a) === 'risk'), obs = att.filter((a) => status(a) === 'obs')
  const top = (A) => byOwner(A).sort((a, b) => b.n - a.n)[0]
  if (late.length) R.push({ t: `Da apoyo a ${top(late).k}: tiene ${plural(top(late).n, 'actividad vencida', 'actividades vencidas')}.`, ids: late.map((a) => a.id) })
  const chain = [...late, ...risk].map((a) => [a, nexts(a).filter((b) => !b.done).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1])[0]
  if (chain) R.push({ t: `Prioriza “${chain[0].name}”: de ella ${chain[1] === 1 ? 'depende 1 actividad' : `dependen ${chain[1]} actividades`}.`, ids: [chain[0].id] })
  const stop = openIncs(L).filter((d) => d.kind === 'Bloqueo')
  if (stop.length) R.push({ t: `Resuelve ${plural(stop.length, 'bloqueo abierto', 'bloqueos abiertos')}. El primero: ${stop[0].inc.toLowerCase()}`, ids: [...new Set(stop.map((d) => d.act))] })
  if (obs.length) R.push({ t: `Pide la corrección de ${plural(obs.length, 'entregable observado', 'entregables observados')}.`, ids: obs.map((a) => a.id) })
  if (risk.length) R.push({ t: `Acelera ${plural(risk.length, 'actividad en riesgo', 'actividades en riesgo')}. La primera es “${risk[0].name}”, ${gap(risk[0]) >= S.rules.risk ? `${Math.round(gap(risk[0]))} puntos por debajo de lo previsto` : `que vence el ${fdy(risk[0].en)}`}.`, ids: risk.map((a) => a.id) })
  const quiet = idle(L)
  if (quiet.length) R.push({ t: `Pide avances: ${plural(quiet.length, 'actividad lleva', 'actividades llevan')} ${S.rules.idle} días o más sin actualizarse.`, ids: quiet.map((a) => a.id) })
  const nd = leaves(L).filter((a) => !a.done && !a.en)
  if (nd.length) R.push({ t: `Pon fecha a ${plural(nd.length, 'actividad', 'actividades')} que el Gantt no programa.`, ids: nd.map((a) => a.id) })
  return R
}
/** Ajustes de fecha sugeridos. Solo se aplican si alguien los aprueba. */
export const adjustments = (L) => attention(L).filter((a) => a.en && !S.exts.some((e) => e.act === a.id && !e.st)).map((a) => {
  const f = forecast(a), to = f && f > a.en ? f : status(a) === 'late' ? add(S.day, 7) : null
  if (!to) return null
  const event = project(a.p).event, cap = event && a.en < event && to >= event ? add(event, -1) : to
  return cap > a.en ? { a, to: cap, why: `Al ritmo actual terminaría el ${fdy(to)}.${cap < to ? ' Propongo el día previo al evento; además necesita refuerzo.' : ''}` } : null
}).filter(Boolean).slice(0, 5)

/** Curva planificada frente a real, con un punto por semana. */
export function curve(L, area, exact) {
  const F = leaves(L).filter((a) => a.st)
  if (!F.length) return []
  const p = project(S.cur || F[0].p), out = []
  const real = new Map(S.cur && exact ? S.curve.filter((c) => c[S.cur]).map((c) => [c.d, c[S.cur][area || '']]) : [])
  const from = p.st, days = new Set([from, S.day, p.en])
  for (let d = from; d <= p.en; d = add(d, 1)) if (dow(d) === 1) days.add(d)
  for (const d of [...days].sort()) if (d >= from && d <= p.en) out.push({ d, plan: F.reduce((n, a) => n + expected(a, d), 0) / F.length, real: d === S.day ? F.reduce((n, a) => n + a.prog, 0) / F.length : d < S.day ? real.get(d) ?? null : null })
  return out
}
/** Los seis indicadores del plan de trabajo. ok es nulo cuando aún no hay con qué calcular. */
export function kpis(L) {
  const F = leaves(L), k = summary(L), due = F.filter((a) => a.en && a.en < S.day), good = due.filter((a) => a.done && lag(a) <= 0)
  const late = F.filter((a) => status(a) === 'late'), high = late.filter((a) => ['alta', 'critica'].includes(a.prio)).length, lags = F.map(lag).filter((n) => n > 0)
  const ended = F.filter((a) => a.done || a.prog >= 100), proof = ended.filter((a) => a.out.length && a.out.every((o) => delsOf(a, o.id).length)), full = F.filter((a) => !missing(a).length)
  const dec = (n, d) => n.toLocaleString('es-PE', { minimumFractionDigits: d, maximumFractionDigits: d }), part = (x, y) => (y ? (100 * x) / y : null)
  const row = (key, l, v, show, goal, ok, how) => ({ key, l, show: v == null ? 'Sin datos aún' : show(v), goal, ok: v == null ? null : ok(v), how }), pc = (v) => `${Math.floor(v)}%`
  return [
    row('time', 'Cumplimiento a tiempo', part(good.length, due.length), pc, '85% o más', (v) => v >= 85, `${good.length} de ${due.length} con plazo vencido`),
    row('late', 'Actividades vencidas', late.length, String, '0 de prioridad alta', () => !high, `${high} de prioridad alta`),
    row('lag', 'Días de atraso promedio', lags.length ? lags.reduce((n, x) => n + x, 0) / lags.length : F.length ? 0 : null, (v) => dec(v, 1), '3 o menos', (v) => v <= 3, `${plural(lags.length, 'actividad atrasada', 'actividades atrasadas')}, abiertas o ya cumplidas`),
    row('pace', 'Avance real frente a esperado', k.plan >= 1 ? k.real / k.plan : null, (v) => dec(v, 2), '0.95 o más', (v) => v >= 0.95, `${Math.round(k.real)}% real, ${Math.round(k.plan)}% esperado`),
    row('proof', 'Evidencia completa', part(proof.length, ended.length), pc, '100%', (v) => v >= 100, `${proof.length} de ${ended.length} terminadas`),
    row('data', 'Calidad de datos', part(full.length, F.length), pc, '95% o más', (v) => v >= 95, `${full.length} de ${F.length} con fecha, responsable y entregable`),
  ]
}
export const pendingOuts = (L) => leaves(L).filter((a) => !a.done && a.st && a.st <= S.day).flatMap((a) => a.out.filter((o) => !outOk(a, o)).map((o) => ({ a, o, d: delsOf(a, o.id)[0] })))
export { bossOf, kids }
