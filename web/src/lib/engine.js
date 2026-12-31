// Estado y reglas del seguimiento. El avance diario es una simulación: ver step().
import { ACTS, FAIRS, AREAS, STATUS, SCHED, USERS, ROLES, EXT, T0, CUT, nrm } from './catalog.js'
import { pd, iso, add, diff, fd, fdl, plural } from './dates.js'

const KEY = 'ccl-se-v5'
export let S = null
let version = 0
const subs = new Set()
export const subscribe = (fn) => (subs.add(fn), () => subs.delete(fn))
export const getVersion = () => version
function commit() {
  try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { /* sin almacenamiento: la sesión sigue en memoria */ }
  version++
  subs.forEach((f) => f())
}

function rnd() {
  S.r = (S.r + 0x6d2b79f5) | 0
  let t = S.r
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/* ---------- consultas ---------- */
export const now = () => pd(S.day)
export const acts = (f) => (f ? ACTS.filter((a) => a.f === f) : ACTS)
export const fairKeys = () => Object.keys(FAIRS)
export const st = (a) => S.a[a.id]

/** Avance esperado (0 a 100) contando solo los días programados, sin las pausas. */
export function expected(a, t = now()) {
  if (!a.st) return null
  if (t < a.st) return 0
  if (t >= a.en) return 100
  return (100 * a.bl.reduce((n, [i, f]) => (t < i ? n : n + diff(i, t < f ? t : f) + 1), 0)) / a.dur
}
export const paused = (a, t = now()) => !!a.st && t > a.st && t < a.en && !a.bl.some(([i, f]) => t >= i && t <= f)

export function status(a) {
  const x = S.a[a.id]
  if (x.v) return 'done'
  if (x.r === 2) return 'apr'
  if (x.r) return 'rev'
  if (!a.en) return 'nodate'
  const t = now()
  if (t > a.en) return 'late'
  if (t < a.st) return 'pend'
  return expected(a, t) - x.p >= 15 ? 'risk' : 'pro'
}
export function summary(L) {
  const c = Object.fromEntries(Object.keys(STATUS).map((k) => [k, 0]))
  let se = 0, sp = 0, sa = 0
  for (const a of L) {
    c[status(a)]++
    const e = expected(a), p = S.a[a.id].p
    sa += p
    if (e > 0) { se += e; sp += Math.min(p, e) }
  }
  return { n: L.length, c, plan: se ? (100 * sp) / se : null, progress: L.length ? sa / L.length : 0 }
}
/** Retrasadas primero, luego en riesgo; dentro de cada grupo, la mayor desviación. */
export function attention(L) {
  const gap = (a) => expected(a) - S.a[a.id].p
  return L.map((a) => ({ a, s: status(a) })).filter((x) => x.s === 'late' || x.s === 'risk')
    .sort((x, y) => (x.s === y.s ? gap(y.a) - gap(x.a) : x.s === 'late' ? -1 : 1)).map((x) => x.a)
}
export const dueWithin = (L, days) => L.filter((a) => !S.a[a.id].v && a.en && a.en >= now() && diff(now(), a.en) <= days).sort((a, b) => a.en - b.en)
export const docsOf = (L) => { const ids = new Set(L.map((a) => a.id)); return S.docs.filter((d) => ids.has(d.act)) }
export const criterion = (a) => `Archivo ${a.tool} con los requisitos completos y aprobación de ${a.apv}.`

export function recommendations(L = acts()) {
  const R = [], att = attention(L), late = att.filter((a) => status(a) === 'late'), risk = att.filter((a) => status(a) === 'risk')
  if (late.length) {
    const by = {}
    late.forEach((a) => (by[a.own] = (by[a.own] || 0) + 1))
    const [who, n] = Object.entries(by).sort((a, b) => b[1] - a[1])[0]
    R.push(`Dar apoyo a ${who}: tiene ${plural(n, 'actividad vencida', 'actividades vencidas')}.`)
  }
  if (risk.length) R.push(`Pedir avance de ${plural(risk.length, 'actividad en riesgo', 'actividades en riesgo')}, empezando por “${risk[0].name}”.`)
  const obs = docsOf(L).filter((d) => d.st === 'obs' && !S.a[d.act].v && !S.a[d.act].r)
  if (obs.length) R.push(`Corregir ${plural(obs.length, 'documento no conforme', 'documentos no conformes')}.`)
  const nd = L.filter((a) => status(a) === 'nodate')
  if (nd.length) R.push(`Poner fecha a ${plural(nd.length, 'actividad', 'actividades')} que el Gantt no programa.`)
  const ar = Object.keys(AREAS).map((n) => [n, summary(L.filter((a) => a.area === n)).plan]).filter((x) => x[1] != null).sort((a, b) => a[1] - b[1])[0]
  if (ar && ar[1] < 95) R.push(`Reforzar ${ar[0]}: lleva ${Math.round(ar[1])}% de lo previsto a la fecha.`)
  return R
}

export function effectiveness(L = acts()) {
  const done = L.filter((a) => S.a[a.id].v), late = L.filter((a) => status(a) === 'late'), docs = docsOf(L)
  const first = docs.filter((d) => d.try === 1 && (d.st === 'ok' || d.st === 'obs'))
  const ontime = done.filter((a) => !a.en || pd(S.a[a.id].d) <= a.en).length
  const okDocs = new Set(docs.filter((d) => d.st === 'ok').map((d) => d.act))
  const linked = done.filter((a) => okDocs.has(a.id)).length
  const share = (n, t) => (t ? (100 * n) / t : null)
  return [
    ['Planificación', 'Actividades con fecha y responsable', share(L.filter((a) => a.st && a.own !== 'Sin asignar').length, L.length), 100, '%'],
    ['Ejecución', 'Actividades cerradas dentro del plazo', share(ontime, done.length + late.length), 95, '%'],
    ['Documentación', 'Actividades cerradas con entregable', share(linked, done.length), 100, '%'],
    ['Calidad', 'Entregables conformes en la primera revisión', share(first.filter((d) => d.st === 'ok').length, first.length), 85, '%'],
    ['Comunicación', 'Alertas atendidas en 24 horas', share(S.st.a24, S.st.al), 90, '%'],
    ['Riesgos', 'Actividades críticas vencidas', late.filter((a) => a.deps.length || a.area === 'Documentaria').length, 0, 'n'],
  ]
}

/** Últimos movimientos de las actividades indicadas, del más reciente al más antiguo. */
export function moves(L, max = 6) {
  const ids = new Set(L.map((a) => a.id)), out = []
  for (let i = S.log.length - 1; i >= 0 && out.length < max; i--)
    for (const [type, text, id] of [...S.log[i].ev].reverse()) if (ids.has(id) && out.length < max) out.push({ type, text, id, date: S.log[i].date })
  return out
}

/* ---------- permisos ---------- */
export const me = () => USERS.find((u) => u.id === S.u)
export const roleLabel = (u) => (u.role === 'are' ? `Área de ${u.area}` : ROLES[u.role].l)
export const canApprove = () => ['coo', 'adm'].includes(me()?.role)
export function canEdit(a) {
  const u = me()
  if (!u) return false
  if (canApprove()) return true
  return (u.per && a.ow.includes(u.per)) || (u.role === 'are' && a.area === u.area)
}
export const myNotes = () => { const u = me(); return u?.per ? S.notes.filter((n) => n.to.toLowerCase().includes(u.per.toLowerCase())) : S.notes }

/* ---------- registro ---------- */
const audit = (txt) => { (S.audit ||= []).unshift({ date: S.day, user: me()?.name || 'Sistema', txt }); S.audit.length = Math.min(S.audit.length, 300) }
function note(ch, to, subj, body) {
  S.notes.unshift({ ch, to, subj, body, date: S.day, time: ch === 'outlook' ? S.times[2] : S.times[3], read: 0 })
  S.notes.length = Math.min(S.notes.length, 250)
}
function log(type, txt, manual, id) {
  let l = S.log.find((x) => x.date === S.day)
  if (!l) S.log.push((l = { date: S.day, ev: [] }))
  if (manual) { audit(txt); txt += ` (${me().name})` }
  l.ev.push([type, txt, id])
  S.st[manual ? 'man' : 'auto']++
}
export function docName(a) {
  const v = S.docs.filter((d) => d.act === a.id).length + 1
  const b = nrm(a.name).replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 4).map((w) => w[0].toUpperCase() + w.slice(1)).join('_')
  return `${b}_${FAIRS[a.f].name}_v${v}.${EXT[a.tool]}`
}
function addDoc(a, name, size, by) {
  const d = { id: S.docs.length, name, act: a.id, date: S.day, size, st: 'rev', by, note: '', try: S.docs.filter((x) => x.act === a.id).length + 1 }
  S.docs.unshift(d)
  S.a[a.id].r = 1
  return d
}

/* ---------- flujo del entregable: requisitos, aprobación, cierre ---------- */
const REASONS = ['Falta la firma del responsable.', 'No corresponde a la versión aprobada.', 'Faltan anexos solicitados en el brief.', 'No incluye el sustento de cotizaciones.', 'La cantidad de stands no coincide con la distribución.']
function validate(d, ok, why) {
  const a = ACTS[d.act]
  if (!ok) return reject(d, why || REASONS[Math.floor(rnd() * REASONS.length)])
  d.st = 'apr'
  d.note = `Requisitos conformes. Falta la aprobación de ${a.apv}.`
  S.a[a.id].r = 2
  note('outlook', a.apv, `Aprobación requerida: ${a.name}`, `El entregable “${d.name}” de ${a.own} (${FAIRS[a.f].name}) cumple los requisitos.\n\nAprueba o pide una corrección desde la plataforma.`)
  log('agent', `Requisitos conformes: ${a.name}. Pasa a aprobación.`, false, a.id)
}
function approve(d, by) {
  const a = ACTS[d.act], x = S.a[a.id]
  Object.assign(x, { r: 0, v: 1, p: 100, d: S.day })
  d.st = 'ok'
  d.note = `Aprobado por ${by || a.apv}`
  note('teams', a.own, `Actividad cerrada: ${a.name}`, `${a.name} (${FAIRS[a.f].name}) fue aprobada.`)
  log('ok', `Aprobada y cerrada: ${a.name}.`, false, a.id)
  const dep = a.deps.map((i) => ACTS[i]).filter((b) => !S.a[b.id].v)
  if (dep.length) note('outlook', [...new Set(dep.map((b) => b.own))].join(', '), `Ya pueden avanzar ${plural(dep.length, 'actividad', 'actividades')}`, `Al cerrarse “${a.name}” quedan habilitadas:\n${dep.map((b) => `• ${b.name} (${b.own})`).join('\n')}`)
}
function reject(d, why) {
  const a = ACTS[d.act], x = S.a[a.id]
  x.r = 0
  x.p = Math.min(x.p, 85)
  d.st = 'obs'
  d.note = why
  note('outlook', a.own, `Corrección solicitada: ${a.name}`, `Tu entregable “${d.name}” no está conforme.\n\nMotivo: ${why}\n\nSube la versión corregida en la plataforma.`)
  log('obs', `No conforme: ${a.name}. ${why}`, false, a.id)
}

/* ---------- reportes ---------- */
function mkReport(kind) {
  const K = {}
  for (const f of fairKeys()) { const k = summary(acts(f)); K[f] = { n: k.n, c: k.c, cum: Math.round(k.plan ?? 100), av: Math.round(k.progress) } }
  const ar = Object.keys(AREAS).map((n) => [n, Math.round(summary(ACTS.filter((a) => a.area === n)).plan ?? 100)]).sort((a, b) => a[1] - b[1])
  return { id: `${S.day}-${kind}-${(S.rid = (S.rid || 0) + 1)}`, kind, date: S.day, K, att: attention(ACTS).slice(0, 8).map((a) => [a.id, status(a)]), ar, m: structuredClone(S.m), sent: 0 }
}
export function reportText(r) {
  const L = [`Informe ${r.kind.toLowerCase()}, ${fdl(pd(r.date))}`, '']
  for (const f in r.K) { const k = r.K[f]; L.push(`${FAIRS[f].name}: ${k.n} actividades, ${k.c.done} completadas, ${k.c.late} retrasadas, ${k.c.risk} en riesgo. Cumplimiento del plan ${k.cum}%. Stands ${r.m[f].ss}/${r.m[f].sg}.`) }
  L.push('', 'Requieren atención:')
  r.att.forEach(([i, s]) => L.push(`• ${ACTS[i].name} (${FAIRS[ACTS[i].f].name}, ${ACTS[i].own}): ${(STATUS[s] || s).toLowerCase()}`))
  return L.join('\n')
}

/* ---------- simulación ---------- */
function init() {
  const day = iso(T0)
  S = {
    v: 3, r: 20271118, day, start: day, a: {}, docs: [], notes: [], log: [], reports: [], chat: [], lead: 3,
    times: SCHED.map((s) => s[0]), al: {}, st: { al: 0, a24: 0, auto: 0, man: 0 }, agents: {},
    m: { tec: { sg: 180, ss: 61, vg: 9000, vr: 420, bud: 980000, com: 0.22, exe: 0.09 } },
  }
  for (const a of ACTS) {
    const k = 0.7 + rnd() * 0.7
    const p = a.av != null ? a.av * 100 : Math.min(100, Math.round((expected(a) || 0) * k))
    S.a[a.id] = { p: Math.round(p), k, v: 0, r: 0, d: '' }
  }
  log('up', `Cronograma 2027 cargado: ${ACTS.length} actividades.`)
  S.reports.push(mkReport('Diario'))
  while (now() < CUT) step()
  seedFlow()
  S.notes.forEach((n) => { if (n.date < iso(add(CUT, -3))) n.read = 1 })
}
// Responsables y áreas que deben tener movimiento en la demostración.
const teams = [...['Ibarra', 'Turin', 'Teresa'].map((p) => (a) => a.ow.includes(p)), ...Object.keys(AREAS).map((n) => (a) => a.area === n)]
const isOpen = (a) => ['pro', 'risk'].includes(status(a))
/** Actividad más avanzada que un equipo puede entregar sin dejar a otro equipo sin actividades abiertas. */
const nextDelivery = (own, skip) => ACTS.filter((a) => own(a) && isOpen(a) && !skip?.has(a.id) && teams.every((g) => !g(a) || ACTS.filter((b) => g(b) && isOpen(b)).length > 1))
  .sort((a, b) => S.a[b.id].p - S.a[a.id].p)[0]

/** Deja entregables en cada etapa, para que todos los roles abran la demostración con trabajo en marcha. */
function seedFlow() {
  const stages = [(d) => validate(d, true), () => {}, (d) => validate(d, false)] // por aprobar, en revisión, con corrección
  for (const own of teams) for (const stage of stages) {
    const a = nextDelivery(own)
    if (a) { S.a[a.id].p = 100; stage(deliver(a)) }
  }
}
function deliver(a) {
  log('up', `Entregable recibido: ${a.name} (${a.own}).`, false, a.id)
  return addDoc(a, docName(a), 30000 + Math.round(rnd() * 8e5), a.own)
}
/** Simula un día: avances, revisiones, alertas, cifras comerciales y reporte. */
function step() {
  const t = add(now(), 1)
  S.day = iso(t)
  for (const d of S.docs.filter((d) => d.st === 'apr' && rnd() < 0.35)) rnd() < 0.9 ? approve(d) : reject(d, 'Requiere ajustes del responsable.')
  for (const d of S.docs.filter((d) => d.st === 'rev' && rnd() < 0.5)) validate(d, rnd() < 0.85)
  const moved = []
  const observed = new Set(S.docs.filter((d) => d.st === 'obs').map((d) => d.act))
  for (const a of ACTS) {
    const x = S.a[a.id], obs = observed.has(a.id)
    if (x.v || x.r || !a.st || t < a.st || (!obs && paused(a, t))) continue
    x.p = Math.min(100, x.p + (obs ? 5 : (100 / a.dur) * x.k * (0.4 + rnd() * 1.1)))
    if (x.p >= 100) deliver(a)
    else moved.push(a)
  }
  // Desde que abre la demostración, casi cada día alguien entrega antes de su fecha: así ninguna etapa queda vacía.
  if (t > CUT && rnd() < 0.75) {
    const a = nextDelivery(teams[Math.floor(rnd() * teams.length)], observed)
    if (a && S.a[a.id].p > 30) { S.a[a.id].p = 100; deliver(a) }
  }
  for (let i = 0; i < 4 && moved.length; i++) {
    const [a] = moved.splice(Math.floor(rnd() * moved.length), 1)
    if (S.a[a.id].r) continue
    log('prog', `${a.own} avanzó a ${Math.round(S.a[a.id].p)}%: ${a.name}.`, false, a.id)
  }
  for (const id in S.al) {
    const [d0, p0] = S.al[id], x = S.a[id]
    if (diff(pd(d0), t) >= 1) { if (x.p > p0 + 3 || x.r || x.v) S.st.a24++; delete S.al[id] }
  }
  const soon = {}, late = {}
  for (const a of ACTS) {
    const x = S.a[a.id]
    if (x.v || !a.en) continue
    const dd = diff(t, a.en)
    if (dd === S.lead && !x.r) { (soon[a.own] ||= []).push(a); S.al[a.id] = [S.day, x.p]; S.st.al++ }
    if (dd === -1 && !x.r) (late[a.own] ||= []).push(a)
  }
  const list = (L) => L.slice(0, 8).map((a) => `• ${a.name}`).join('\n') + (L.length > 8 ? `\ny ${L.length - 8} más` : '')
  for (const [o, L] of Object.entries(soon)) note('outlook', o, `${plural(L.length, 'entregable vence', 'entregables vencen')} en ${plural(S.lead, 'día', 'días')}`, `Vencen el ${fd(L[0].en)}:\n${list(L)}\n\nActualiza el avance y confirma la entrega.`)
  for (const [o, L] of Object.entries(late)) {
    note('teams', o, `${plural(L.length, 'actividad vencida', 'actividades vencidas')}`, `Superaron su fecha límite sin entregable aprobado:\n${list(L)}`)
    note('outlook', 'Coordinación', `${o} tiene ${plural(L.length, 'actividad vencida', 'actividades vencidas')}`, `${list(L)}\n\nConviene dar apoyo o acordar una nueva fecha.`)
  }
  const nS = Object.values(soon).flat().length, nL = Object.values(late).flat().length
  if (nS) log('mail', `${plural(nS, 'recordatorio preventivo', 'recordatorios preventivos')} a ${plural(Object.keys(soon).length, 'responsable', 'responsables')}.`)
  if (nL) log('late', `${plural(nL, 'actividad pasó', 'actividades pasaron')} a retrasada. Se avisó a Coordinación.`)
  for (const k in S.m) {
    const m = S.m[k], left = Math.max(1, diff(t, FAIRS[k].date || pd('2027-08-15'))), boost = left < 120 ? 2 : 1
    if (rnd() < 0.32 * boost && m.ss < m.sg) m.ss++
    m.vr += Math.round(rnd() * (left < 150 ? 28 : 6) * boost)
    m.com = Math.min(0.97, m.com + rnd() * 0.0035)
    m.exe = Math.min(m.com, m.exe + rnd() * 0.0028)
  }
  S.reports.unshift(mkReport('Diario'))
  if (t.getDay() === 5) { const r = mkReport('Semanal'); S.reports.unshift(r); note('outlook', 'Gerencia', 'Informe semanal de Tecnosalud', reportText(r)) }
  S.reports.length = Math.min(S.reports.length, 40)
}

/* ---------- acciones ---------- */
export const login = (id) => { S.u = id; audit('Ingresó'); commit() }
export const logout = () => { audit('Salió'); S.u = null; commit() }
export const advance = (n) => { for (let i = 0; i < n; i++) step(); commit() }
export const reset = () => { const u = S.u; init(); S.u = u; audit('Reinició la simulación'); commit() }
export const setTime = (i, v) => { S.times[i] = v; commit() }
export const setLead = (n) => { S.lead = n; commit() }
export const readNote = (n) => { if (!n.read) { n.read = 1; commit() } }
export const readAll = () => { myNotes().forEach((n) => (n.read = 1)); commit() }
export const say = (q, a) => { S.chat.push({ q, a }); S.chat = S.chat.slice(-30); commit() }
export const clearChat = () => { S.chat = []; commit() }

export function saveProgress(id, v) {
  const a = ACTS[id], x = S.a[id]
  if (!canEdit(a) || x.v || x.r) return ''
  x.p = v
  log('prog', `Avance registrado: ${a.name}, ${v}%.`, true, a.id)
  commit()
  return v >= 100 ? 'Avance guardado. Sube el entregable para cerrar la actividad.' : 'Avance guardado.'
}
export function upload(id, files) {
  const a = ACTS[id], x = S.a[id]
  if (!canEdit(a) || x.v || x.r || !files.length) return ''
  let d
  for (const f of files) { d = addDoc(a, f.name, f.size, me().name); log('up', `Archivo registrado: ${f.name}, para ${a.name}.`, true, a.id) }
  // Con varios archivos, los anteriores acompañan al último, que es el que se aprueba.
  const bad = files.find((f) => !f.size || /borrador|draft/i.test(f.name))
  S.docs.filter((q) => q.act === id && q !== d && q.st === 'rev').forEach((q) => { q.st = bad ? 'obs' : 'ok'; q.note = `Acompaña a ${d.name}` })
  validate(d, !bad, bad && (!bad.size ? `El archivo ${bad.name} está vacío.` : `${bad.name} está marcado como borrador.`))
  commit()
  return d.st === 'apr' ? `Requisitos conformes. Falta la aprobación de ${a.apv}.` : `No conforme: ${d.note}`
}
export function decide(docId, ok) {
  const d = S.docs.find((q) => q.id === docId)
  if (!d || d.st !== 'apr' || !canApprove()) return ''
  audit(`${ok ? 'Aprobó' : 'Pidió corregir'}: ${ACTS[d.act].name}`)
  ok ? approve(d, me().name) : reject(d, `Corrección pedida por ${me().name}.`)
  commit()
  return ok ? 'Entregable aprobado. La actividad quedó cerrada.' : 'Corrección pedida al responsable.'
}
export function newReport() { S.reports.unshift(mkReport('Gerencial')); log('rep', 'Informe gerencial generado.', true); commit() }
export function sendReport(r) {
  if (r.sent) return
  r.sent = 1
  note('outlook', 'Gerencia', `Informe ${r.kind.toLowerCase()}, ${fd(pd(r.date))}`, reportText(r))
  commit()
}
export function runAgent(k, name, finding) { S.agents[k] = S.day; log('agent', `Agente de ${name}: ${finding}`, true); commit() }

export function start() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 3 && Object.keys(s.a).length === ACTS.length) S = s } catch { /* datos guardados ilegibles: se empieza de nuevo */ }
  if (!S) init()
}
