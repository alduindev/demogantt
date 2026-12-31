// Estado de la plataforma: consultas, reglas y acciones con sus permisos.
import { add, diff, dow, fd, fitBlocks, iso, pct, plural, valid } from './dates.js'
import { DSTATUS, EXT, OPEN, PRIO, PROJECT, START, STATUS, areaOf, baseActs, baseAreas, basePerms, baseRules, baseUsers, nrm, people, suggestConf, suggestReq } from './model.js'
import { PLANS, fit, relative, template } from './plans.js'
import { step } from './sim.js'
import { uploads } from './sample.js'

const KEY = 'ccl-se-v14'
export let S = null
export let storageFull = false
let version = 0, dirty = true, IX = null
const subs = new Set()
export const subscribe = (fn) => (subs.add(fn), () => subs.delete(fn))
export const getVersion = () => version
export function commit() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); storageFull = false } catch { storageFull = true }
  version++
  subs.forEach((f) => f())
}

/* ---------- índices ---------- */
export const touch = () => { dirty = true }
function ix() {
  if (!dirty && IX) return IX
  const by = new Map(S.acts.map((a) => [a.id, a])), kids = new Map(), next = new Map(), dels = new Map()
  const push = (m, k, v) => (m.has(k) ? m.get(k).push(v) : m.set(k, [v]))
  for (const a of S.acts) { if (a.up) push(kids, a.up, a); for (const r of a.req) push(next, r, a) }
  for (const d of S.dels) push(dels, d.act, d) // de la más reciente a la más antigua
  dirty = false
  return (IX = { by, kids, next, dels })
}
export const act = (id) => ix().by.get(id)
export const kids = (a) => ix().kids.get(a.id) || []
export const nexts = (a) => ix().next.get(a.id) || []
export const delsOf = (a, out) => { const L = ix().dels.get(a.id) || []; return out == null ? L : L.filter((d) => d.out === out) }
export const project = (id) => S.projects.find((p) => p.id === id)

/* ---------- usuarios y permisos ---------- */
export const me = () => S.users.find((u) => u.id === S.u && u.on)
export const can = (p, u = me()) => !!u && !!S.perms[u.role][p]
export const names = (role) => S.users.filter((u) => u.on && u.role === role).map((u) => u.name)
const inProject = (u, p) => u.pr === 'all' || u.pr.includes(p)
export const isMine = (a, u = me()) => !!u && (a.own.includes(u.name) || a.sub === u.name || a.sup === u.name)
export const canSee = (a, u = me()) => !!u && inProject(u, a.p) && ((can('all', u) && (!a.conf || can('conf', u))) || isMine(a, u))
export const canReg = (a) => { const u = me(); return !!u && !a.done && !kids(a).length && (can('any') || (can('own') && isMine(a, u))) }
export const canJudge = (a, u = me()) => can('approve', u) && canSee(a, u) && (!u.area || u.area === a.area)
export const projects = () => S.projects.filter((p) => me() && inProject(me(), p.id))
/** Actividades que el usuario puede ver en el proyecto elegido arriba. */
export const visible = () => S.acts.filter((a) => canSee(a) && (S.cur ? a.p === S.cur : !project(a.p).off))
export const leaves = (L) => L.filter((a) => !kids(a).length)

/* ---------- avance y estado ---------- */
/** Avance esperado (0 a 100). Las pausas del Gantt no suman. */
export function expected(a, t = S.day) {
  if (!a.st) return null
  if (t < a.st) return 0
  if (t >= a.en) return 100
  let total = 0, past = 0
  for (const [i, f] of a.bl) { total += diff(i, f) + 1; if (t >= i) past += diff(i, t < f ? t : f) + 1 }
  return (100 * past) / total
}
export const paused = (a, t = S.day) => !!a.st && t > a.st && t < a.en && !a.bl.some(([i, f]) => t >= i && t <= f)
export const progress = (a) => { const K = kids(a); return K.length ? K.reduce((n, k) => n + progress(k), 0) / K.length : a.prog }
export const lastDel = (a, out) => delsOf(a, out)[0]
const received = (a, o) => !['fis', 'mix'].includes(o.mode) || !!lastDel(a, o.id)?.phys?.ok
export const outOk = (a, o) => lastDel(a, o.id)?.st === 'ok' && received(a, o)
export const blocked = (a) => S.daily.some((d) => d.act === a.id && d.kind === 'Bloqueo' && !d.fixed)
export const isActive = (a) => !!a.st && a.st <= S.day && !a.done

/** Lo que falta para poder seguir la actividad. */
export const missing = (a) => [!a.en && 'fecha', !a.own.length && 'responsable', !a.out.length && 'entregable'].filter(Boolean)
/** Por qué está en riesgo: bloqueo, desvío o cierre cercano sin entregable. */
export const riskWhy = (a) => (blocked(a) ? 'block' : expected(a) - progress(a) >= S.rules.risk ? 'gap' : diff(S.day, a.en) <= S.rules.lead ? 'near' : '')
/** Día en que se entregó lo aprobado; la demora de quien aprueba no cuenta como atraso. */
export const delivered = (a) => (a.done ? a.out.map((o) => lastDel(a, o.id)?.d).filter(Boolean).sort().at(-1) || a.done : '')
/** Días de atraso (positivo) o de adelanto (negativo). Nulo si aún no se puede saber. */
export const lag = (a) => (!a.en ? null : a.done ? diff(a.en, delivered(a)) : status(a) === 'late' ? diff(a.en, S.day) : null)

export function status(a) {
  if (a.done) return 'done'
  const K = kids(a)
  if (!K.length) {
    const last = a.out.map((o) => lastDel(a, o.id)?.st)
    if (last.length && last.every((s) => s === 'ok' || s === 'rev') && last.includes('rev')) return 'rev'
    if (a.en && S.day > a.en) return 'late'
    if (last.some((s) => s === 'obs' || s === 'rej')) return 'obs'
  } else if (a.en && S.day > a.en) return 'late'
  if (!a.en || (!K.length && missing(a).length)) return 'nodate'
  const p = progress(a)
  if (S.day < a.st && !p) return 'pend'
  return riskWhy(a) ? 'risk' : 'pro'
}
export function summary(L) {
  const c = Object.fromEntries(Object.keys(STATUS).map((k) => [k, 0])), F = leaves(L)
  let plan = 0, real = 0, dated = 0, e = 0, got = 0
  for (const a of F) {
    c[status(a)]++
    if (!a.st) continue
    const x = expected(a)
    dated++; plan += x; real += a.prog
    if (x > 0) { e += x; got += Math.min(a.prog, x) }
  }
  return { n: F.length, c, dated, plan: dated ? plan / dated : 0, real: dated ? real / dated : 0, comply: e ? (100 * got) / e : null }
}

/* ---------- registro ---------- */
export const audit = (txt, user = me()?.name || 'Sistema') => { S.audit.unshift({ d: S.day, user, txt }); S.audit.length = Math.min(S.audit.length, 400) }
export const hist = (a, txt, user = me()?.name || 'Sistema') => { S.hist.unshift({ id: ++S.n, d: S.day, act: a.id, user, txt }); S.hist.length = Math.min(S.hist.length, 1500) }
/** level: 0 informativo, 1 atención, 2 importante, 3 crítico */
export function alert(type, a, to, why, level = 0) {
  const T = [...new Set(to.filter(Boolean))]
  if (!T.length) return
  a.al = (a.al || 0) + 1
  S.alerts.unshift({ id: ++S.n, type, act: a.id, d: S.day, to: T, why, level, prog: Math.round(progress(a)), read: [] })
  S.alerts.length = Math.min(S.alerts.length, 500)
}
export const bossOf = (a) => S.areas.find((x) => x.name === a.area)?.boss || 'Gerencia General'
/** Supervisor propuesto: la jefatura propia del área o, si no tiene, quien coordina el proyecto. */
export function defaultSup(area, pid = S.cur) {
  const on = S.users.filter((u) => u.on), boss = S.areas.find((x) => x.name === area)?.boss, coord = project(pid)?.coord
  return (on.find((u) => u.name === boss && u.area === area) || on.find((u) => u.name === coord) || on.find((u) => u.role === 'coo'))?.name || ''
}
export const judges = (a) => S.users.filter((u) => u.on && canJudge(a, u) && u.role !== 'sup').map((u) => u.name)
export const myAlerts = () => { const u = me(); return S.alerts.filter((n) => act(n.act) && canSee(act(n.act)) && (u.role === 'sup' || n.to.includes(u.name)) && (!S.cur || act(n.act).p === S.cur)) }
export const readAlert = (n) => { if (!n.read.includes(S.u)) { n.read.push(S.u); commit() } }
export const readAll = () => { myAlerts().forEach((n) => { if (!n.read.includes(S.u)) n.read.push(S.u) }); commit() }

/* ---------- actividades ---------- */
const LABEL = { name: 'Nombre', desc: 'Descripción', area: 'Área', sec: 'Frente', own: 'Responsables', sub: 'Suplente', sup: 'Supervisor', prio: 'Prioridad', st: 'Inicio', en: 'Fin', req: 'Dependencias', out: 'Entregables', conf: 'Confidencial', up: 'Actividad principal' }
const show = (k, v) => (k === 'req' ? v.map((i) => act(i)?.name).join(', ') || 'ninguna' : k === 'out' ? v.map((o) => `${o.name} (${o.fmt})`).join(', ') : k === 'own' ? v.join(', ') || 'sin asignar' : k === 'prio' ? PRIO[v] : k === 'conf' ? (v ? 'sí' : 'no') : k === 'up' ? act(v)?.name || 'ninguna' : k === 'st' || k === 'en' ? fd(v) : v || 'vacío')
/** ¿Depender de `req` crearía un ciclo? */
export function makesCycle(id, req) {
  const seen = new Set(), stack = [...req]
  while (stack.length) { const i = stack.pop(); if (i === id) return true; if (!seen.has(i)) { seen.add(i); stack.push(...(act(i)?.req || [])) } }
  return false
}
export function checkAct(f, id) {
  if (!f.name.trim()) return 'Escribe el nombre de la actividad.'
  if (!!f.st !== !!f.en) return 'Completa las dos fechas o deja ambas vacías.'
  if (f.st && (!valid(f.st) || !valid(f.en))) return 'Revisa las fechas.'
  if (f.st > f.en) return 'La fecha de fin no puede ser anterior al inicio.'
  if (!f.out.length) return 'Define al menos un entregable: sin él la actividad no puede cerrarse.'
  if (f.out.some((o) => !o.name.trim())) return 'Cada entregable necesita un nombre.'
  if (id && makesCycle(id, f.req)) return 'Esas dependencias forman un ciclo.'
  return ''
}
export function setDates(a, st, en) {
  if (st === a.st && en === a.en) return
  Object.assign(a, { st, en, bl: fitBlocks(a.bl, st, en) })
}
function syncParent(id) {
  const p = act(id), K = p ? kids(p).filter((k) => k.st) : []
  if (!K.length) return
  setDates(p, K.map((k) => k.st).sort()[0], K.map((k) => k.en).sort().at(-1))
  if (p.up) syncParent(p.up)
}
/** Crea (id nulo) o modifica una actividad. Devuelve { err } o { id }. */
export function saveAct(id, f) {
  const old = id && act(id)
  if (!can('acts')) return { err: 'Tu perfil no puede editar actividades.' }
  if (!old && !S.cur && !projects().length) return { err: 'Primero crea un proyecto.' }
  const err = checkAct(f, id)
  if (err) return { err }
  if (!can('assign') && old && (String(old.own) !== String(f.own) || (old.sub || '') !== (f.sub || '') || old.sup !== f.sup)) return { err: 'Tu perfil no puede asignar responsables.' }
  const { st, en, ...rest } = f
  rest.name = rest.name.trim()
  let a = old
  if (!a) {
    if (f.up && delsOf(act(f.up)).length) return { err: 'Esa actividad ya tiene entregables registrados; no puede dividirse en subactividades.' }
    a = { id: ++S.n, p: S.cur || projects()[0].id, up: null, code: '', sec: f.area, bl: [], prog: 0, done: '', upd: '', man: true, ...rest, st: '', en: '' }
    a.code = f.up ? `${act(f.up).code}.${kids(act(f.up)).length + 1}` : `N${S.acts.filter((x) => x.p === a.p && /^N/.test(x.code)).length + 1}`
    S.acts.push(a); touch()
    setDates(a, st, en)
    hist(a, 'Actividad creada')
    if (a.own.length) alert('asg', a, a.own, `${me().name} te asignó esta actividad.`)
  } else {
    const moved = st !== a.st || en !== a.en, news = f.own.filter((o) => !a.own.includes(o))
    for (const k of Object.keys(LABEL)) if (f[k] !== undefined && JSON.stringify(f[k]) !== JSON.stringify(a[k])) hist(a, `${LABEL[k]}: de “${show(k, a[k])}” a “${show(k, f[k])}”`)
    Object.assign(a, rest); setDates(a, st, en); touch()
    if (moved) alert('chg', a, a.own, `${me().name} cambió las fechas: ${fd(st)} a ${fd(en)}.`)
    if (news.length) alert('asg', a, news, `${me().name} te asignó esta actividad.`)
  }
  if (a.up) syncParent(a.up)
  if (old) tryClose(a) // pudo quitarse el único entregable pendiente
  audit(`${old ? 'Editó' : 'Creó'} la actividad “${a.name}”`)
  commit()
  return { id: a.id }
}
export function removeAct(id) {
  if (!can('acts')) return 'Tu perfil no puede eliminar actividades.'
  const a = act(id), ids = new Set(), walk = (x) => { ids.add(x.id); kids(x).forEach(walk) }
  walk(a)
  S.acts = S.acts.filter((x) => !ids.has(x.id))
  S.acts.forEach((x) => { if (x.req.some((r) => ids.has(r))) x.req = x.req.filter((r) => !ids.has(r)) })
  for (const k of ['dels', 'daily', 'exts', 'alerts', 'hist']) S[k] = S[k].filter((x) => !ids.has(x.act))
  touch(); if (a.up) { syncParent(a.up); tryClose(act(a.up)) }
  audit(`Eliminó la actividad “${a.name}”`)
  commit()
  return 'Actividad eliminada.'
}
export function askUpdate(a) {
  if (!can('ask')) return ''
  if (!a.own.length) return 'La actividad no tiene responsable asignado.'
  alert('ask', a, a.own, `${me().name} pide actualizar el avance.`, 1)
  a.ask = { by: me().name, d: S.day }
  hist(a, 'Pidió una actualización de avance'); commit()
  return `Se pidió la actualización a ${a.own.join(' y ')}.`
}

/* ---------- seguimiento diario ---------- */
export function logDaily(a, f, by = me().name, quiet) {
  a.prog = Math.max(0, Math.min(100, Math.round(f.prog))); a.upd = S.day
  S.daily.unshift({ id: ++S.n, act: a.id, d: S.day, by, done: '', todo: '', kind: '', inc: '', why: '', next: '', evid: '', fixed: '', ...f, prog: a.prog, man: !quiet })
  S.daily.length = Math.min(S.daily.length, 900)
  if (f.kind) alert('inc', a, [a.sup, ...(f.kind === 'Bloqueo' ? [bossOf(a)] : [])], `${by} reportó ${f.kind === 'Bloqueo' ? 'un bloqueo' : 'una incidencia'}: ${f.inc}`, f.kind === 'Bloqueo' ? 2 : 1)
  if (a.ask) { alert('upd', a, [a.ask.by], `${by} respondió: lleva ${a.prog}%.${f.done ? ` ${f.done}` : ''}`); a.ask = null }
  if (!quiet) { a.man = true; hist(a, `Registró avance de ${a.prog}%`); audit(`Registró avance de ${a.prog}% en “${a.name}”`); commit() }
}
export function saveDaily(a, f) {
  if (!canReg(a)) return 'No puedes registrar avances en esta actividad.'
  if (f.kind && !f.inc.trim()) return 'Describe la incidencia o el bloqueo.'
  logDaily(a, f)
  return a.prog === 100 ? 'Avance guardado. La actividad se completa cuando se aprueben sus entregables.' : 'Avance guardado.'
}
export function fixInc(d) {
  const a = act(d.act)
  if (!canReg(a) && !can('acts')) return ''
  d.fixed = S.day; hist(a, `Marcó como resuelto: ${d.inc}`); commit()
  return 'Marcado como resuelto.'
}
export const openIncs = (L) => { const ids = new Set(L.map((a) => a.id)); return S.daily.filter((d) => d.kind && !d.fixed && ids.has(d.act)) }

/* ---------- entregables: versiones, revisión y cierre ---------- */
export function addDel(a, o, f, by = me().name, quiet) {
  const v = delsOf(a, o.id).length + 1
  const d = { id: ++S.n, act: a.id, out: o.id, v, d: S.day, by, st: 'rev', kind: 'file', name: '', url: '', size: 0, img: '', phys: null, com: [], ...f }
  S.dels.unshift(d); touch()
  a.upd = S.day
  alert('del', a, [...judges(a), a.sup], `${by} presentó “${d.name}”, versión ${v}.`)
  hist(a, `Presentó “${d.name}”, versión ${v}`, by)
  if (!quiet) { if (a.out.every((x) => ['ok', 'rev'].includes(lastDel(a, x.id)?.st))) a.prog = 100; d.man = a.man = true; audit(`Presentó “${d.name}” en “${a.name}”`); commit() }
  return d
}
export function submit(a, o, f) {
  if (!canReg(a)) return 'No puedes presentar entregables en esta actividad.'
  if (f.kind === 'link') { try { const u = new URL(f.url); if (!/^https?:$/.test(u.protocol)) throw 0; f.url = u.href } catch { return 'El enlace debe empezar con http:// o https://.' } }
  if (!f.name?.trim()) return 'Falta el nombre del entregable.'
  const { file, ...info } = f, d = addDel(a, o, info)
  if (file) uploads.set(d.id, file)
  return `Versión ${d.v} presentada. Queda en revisión.`
}
/** st: 'ok' aprobado, 'obs' observado, 'rej' rechazado. */
export function resolve(d, st, txt, by, quiet) {
  const a = act(d.act)
  d.st = st; d.j = { by, d: S.day }
  if (txt) d.com.push({ by, d: S.day, t: txt })
  const verb = { ok: 'aprobó', obs: 'observó', rej: 'rechazó' }[st]
  alert(st === 'ok' ? 'ok' : 'obs', a, [...a.own, a.sup], `${by} ${verb} “${d.name}”${txt ? `: ${txt}` : '.'}`, st === 'ok' ? 0 : 1)
  hist(a, `${verb[0].toUpperCase() + verb.slice(1)} “${d.name}”, versión ${d.v}${txt ? `: ${txt}` : ''}`, by)
  if (st !== 'ok') a.prog = Math.min(a.prog, 90)
  tryClose(a)
  if (!quiet) { audit(`${verb[0].toUpperCase() + verb.slice(1)} “${d.name}” de “${a.name}”`); commit() }
}
/** Una actividad se completa solo con todos sus entregables aprobados (y recibidos, si son físicos). */
export function tryClose(a) {
  const K = kids(a)
  if (a.done || (K.length ? !K.every((k) => k.done) : !a.out.length || !a.out.every((o) => outOk(a, o)))) return
  a.done = S.day; a.prog = 100
  hist(a, 'Actividad cumplida', 'Sistema')
  alert('done', a, [...a.own, a.sup], 'Todos los entregables están aprobados.')
  const free = nexts(a).filter((b) => !b.done && b.req.every((i) => act(i)?.done))
  free.forEach((b) => alert('dep', b, b.own, `Ya puede avanzar: se completó “${a.name}”.`))
  if (a.up) tryClose(act(a.up))
}
export function judge(d, st, txt = '') {
  const a = act(d.act), o = a.out.find((x) => x.id === d.out)
  if (!canJudge(a)) return 'Tu perfil no puede aprobar este entregable.'
  if (d.st !== 'rev') return 'Este entregable ya fue revisado.'
  if (st !== 'ok' && !txt.trim()) return 'Escribe qué debe corregirse.'
  if (st === 'ok' && o && ['fis', 'mix'].includes(o.mode) && !d.phys?.ok) return 'Falta registrar la recepción física conforme.'
  resolve(d, st, txt.trim(), me().name)
  return st === 'ok' ? (a.done ? 'Entregable aprobado. La actividad quedó cumplida.' : 'Entregable aprobado. Faltan otros entregables para completar la actividad.') : `Entregable ${DSTATUS[st].toLowerCase()}. Se avisó al responsable.`
}
export const canReceive = (a) => canJudge(a) || (can('acts') && canSee(a))
export function receive(d, f) {
  const a = act(d.act)
  if (!canReceive(a)) return 'Tu perfil no puede registrar recepciones.'
  if (!f.by.trim() || !valid(f.d)) return 'Completa quién recibió y la fecha.'
  d.phys = f
  hist(a, `Registró la recepción física ${f.ok ? 'conforme' : 'no conforme'} de “${d.name}”`)
  tryClose(a); commit()
  return 'Recepción registrada.'
}
export function comment(d, t) {
  if (!t.trim()) return ''
  const a = act(d.act)
  d.com.push({ by: me().name, d: S.day, t: t.trim() }); d.ask = { by: me().name, d: S.day }
  alert('com', a, [...a.own, a.sup, ...judges(a)].filter((n) => n !== me().name), `${me().name} comentó “${d.name}”: ${t.trim()}`)
  commit()
  return 'Comentario agregado.'
}
export function sampleName(a, o) {
  const b = nrm(a.name).replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 4).map((w) => w && w[0].toUpperCase() + w.slice(1)).join('_')
  return `${b}_v${delsOf(a, o.id).length + 1}.${EXT[o.fmt] || 'pdf'}`
}

/* ---------- ampliaciones de plazo ---------- */
export function askExtension(a, en, why, by = me().name, quiet) {
  if (!a.en || !valid(en) || en <= a.en) return 'La nueva fecha debe ser posterior al vencimiento actual.'
  if (!why.trim()) return 'Explica el motivo de la ampliación.'
  if (S.exts.some((e) => e.act === a.id && !e.st)) return 'Ya hay una ampliación por decidir en esta actividad.'
  S.exts.unshift({ id: ++S.n, act: a.id, by, d: S.day, from: a.en, en, why: why.trim(), st: '', ans: '', man: !quiet })
  alert('ext', a, [a.sup, ...S.users.filter((u) => u.on && u.role === 'coo').map((u) => u.name)], `${by} pide mover el vencimiento al ${fd(en)}: ${why.trim()}`, 1)
  hist(a, `Pidió ampliar el plazo del ${fd(a.en)} al ${fd(en)}`, by)
  if (!quiet) commit()
  return 'Solicitud enviada. La fecha cambia solo si se aprueba.'
}
export function settleExt(e, ok, ans, by = me().name, quiet) {
  if (!quiet && !can('extend')) return 'Tu perfil no puede decidir ampliaciones.'
  if (e.st) return 'Esta solicitud ya fue decidida.'
  const a = act(e.act)
  if (a.done) return 'La actividad ya está cumplida: la ampliación no hace falta.'
  if (ok && (!a.en || e.en <= a.en)) return a.en ? `La actividad ya vence el ${fd(a.en)}: aprobar esta solicitud no ampliaría el plazo. Recházala o pide una nueva fecha.` : 'La actividad ya no tiene fechas. Rechaza la solicitud.'
  Object.assign(e, { st: ok ? 'ok' : 'no', ans, by2: by, d2: S.day })
  const was = a.en
  if (ok) { setDates(a, a.st, e.en); if (a.up) syncParent(a.up) }
  hist(a, ok ? `Aprobó la ampliación: Fin de “${fd(was)}” a “${fd(e.en)}”` : 'Rechazó la ampliación de plazo', by)
  alert('ext', a, a.own, ok ? `${by} aprobó la ampliación: vence el ${fd(e.en)}.` : `${by} rechazó la ampliación${ans ? `: ${ans}` : '.'}`)
  if (!quiet) { audit(`${ok ? 'Aprobó' : 'Rechazó'} la ampliación de “${a.name}”`); commit() }
  return ok ? 'Ampliación aprobada. El cronograma ya tiene la nueva fecha.' : 'Ampliación rechazada.'
}
export const pendingExts = (L = visible()) => { const ids = new Set(L.map((a) => a.id)); return S.exts.filter((e) => !e.st && ids.has(e.act) && !act(e.act).done) }

/* ---------- alertas automáticas (una revisión por día) ---------- */
export function runRules() {
  const R = S.rules, t = S.day
  for (const a of S.acts) {
    if (a.done || !a.en || kids(a).length || project(a.p).off) continue
    const left = diff(t, a.en), s = status(a)
    if (a.st === t && s !== 'rev') alert('start', a, a.own, `Empieza hoy y vence el ${fd(a.en)}.`)
    if (a.st <= t && s !== 'rev') {
      if (R.pre.includes(left)) alert('soon', a, a.own, `Vence en ${plural(left, 'día', 'días')}.`, 1)
      if (left === 0) alert('soon', a, [...a.own, a.sub], 'Vence hoy.', 2)
    }
    if (left < 0 && s === 'late') {
      const n = -left, high = a.prio === 'alta' || a.prio === 'critica', chief = project(a.p).coord || a.sup
      const top = n === (high ? R.high : R.esc[1]) // Gerencia: antes si la prioridad es alta
      if (top || n === R.esc[0]) alert('late', a, [...a.own, chief, ...(top ? [bossOf(a), ...names('ger').filter((x) => !S.users.find((u) => u.name === x).area)] : [])], `Lleva ${plural(n, 'día', 'días')} de atraso.${top ? ' Se escaló a Gerencia.' : ''}`, top ? 3 : 2)
      const hit = nexts(a).filter((b) => !b.done)
      if (n === 1 && hit.length) alert('dep', a, [a.sup, ...hit.flatMap((b) => b.own)], `Su retraso afecta a ${plural(hit.length, 'actividad dependiente', 'actividades dependientes')}: ${hit.slice(0, 3).map((b) => b.name).join(', ')}.`, 2)
    }
    const idle = isActive(a) && !paused(a) && s !== 'rev' ? diff(a.upd > a.st ? a.upd : a.st, t) : 0
    if (idle && idle % R.idle === 0) alert('idle', a, [...a.own, ...(idle > R.idle ? [a.sup] : [])], `Sin avances registrados hace ${idle} días.`, idle > R.idle ? 2 : 1)
    if (s === 'risk' && riskWhy(a) === 'gap' && (!a.ai || diff(a.ai, t) >= 14) && !paused(a)) { a.ai = t; alert('ai', a, [...a.own, a.sup], `Lleva ${pct(a.prog)} y debería ir en ${pct(expected(a))}. A este ritmo no llega al ${fd(a.en)}.`, 2) }
  }
}
export function snapshot() {
  const o = { d: S.day }
  for (const p of S.projects) {
    const A = leaves(S.acts.filter((a) => a.p === p.id && a.st)), avg = (L) => (L.length ? Math.round((10 * L.reduce((n, a) => n + a.prog, 0)) / L.length) / 10 : 0)
    o[p.id] = { '': avg(A), ...Object.fromEntries(S.areas.map((x) => [x.name, avg(A.filter((a) => a.area === x.name))])) }
  }
  S.curve = S.curve.filter((c) => c.d !== S.day); S.curve.push(o)
}

/* ---------- proyectos, usuarios y reglas ---------- */
export function saveProject(id, f) {
  if (!can('projects')) return { err: 'Tu perfil no puede editar proyectos.' }
  if (!f.name.trim()) return { err: 'Escribe el nombre del proyecto.' }
  if (!valid(f.st) || !valid(f.en) || f.st > f.en) return { err: 'Revisa las fechas del proyecto.' }
  if (f.event && (!valid(f.event) || f.event < f.st || f.event > f.en)) return { err: 'La fecha del evento debe estar entre el inicio y el fin.' }
  const { plan, ...rest } = f
  let p = id && project(id)
  if (p) Object.assign(p, rest)
  else { p = { off: false, ...rest, id: ++S.n }; S.projects.push(p); const u = me(); if (u.pr !== 'all') u.pr.push(p.id) }
  if (plan !== undefined && isEmpty(p)) setPlan(p, plan)
  audit(`${id ? 'Editó' : 'Creó'} el proyecto “${p.name}”`); commit()
  return { id: p.id }
}
export const isEmpty = (p) => !S.acts.some((a) => a.p === p.id)
/** Actividades de la plantilla elegida, con las fechas del proyecto. `k` es una plantilla o el número de otro proyecto. */
const planItems = (p) => { const src = project(p.plan.k); return fit(PLANS[p.plan.k] ? template(p.plan.k) : relative(S.acts.filter((a) => a.p === p.plan.k), src), p) }
function setPlan(p, k) {
  delete p.plan
  if (!k) return
  p.plan = { k: PLANS[k] ? k : +k, map: {}, n: 0, per: 1 }
  const n = planItems(p).length
  if (n) Object.assign(p.plan, { n, per: Math.ceil(n / 25) }); else delete p.plan
}
/** Cuántas actividades de la plantilla ya se agregaron: { got, n }, o nulo si no hay nada pendiente. */
export const planLeft = (p) => (p?.plan ? { got: Object.keys(p.plan.map).length, n: p.plan.n } : null)
/** Responsables de una actividad de plantilla: los que trae, si existen; si no, alguien del área. */
function crew(x, i) {
  const on = S.users.filter((u) => u.on), has = (n) => on.some((u) => u.name === n), own = (x.own || []).filter(has)
  if (own.length || x.own?.length === 0) return own
  const load = {}
  for (const a of template('feria').items) if (a.area === x.area) for (const o of a.own) if (has(o)) load[o] = (load[o] || 0) + 1
  const L = on.filter((u) => u.role === 'res' && u.area === x.area).map((u) => u.name), usual = Object.keys(load).sort((a, b) => load[b] - load[a]).slice(0, 2), T = L.length ? L : usual.length ? usual : on.filter((u) => u.role === 'res').map((u) => u.name)
  return T.length ? [T[i % T.length]] : []
}
/** El equipo agrega al cronograma las siguientes actividades de la plantilla, o todas. */
function grow(p, all) {
  const { map, per } = p.plan, items = planItems(p), left = items.filter((x) => !map[x.key]), by = p.coord || 'Equipo Ferias', fresh = new Set()
  for (const x of all ? left : left.slice(0, per)) {
    const { key, own, up, req, ...rest } = x
    const a = { ...rest, id: ++S.n, p: p.id, up: map[up] || null, own: crew(x, key), sup: S.users.some((u) => u.on && u.name === x.sup) ? x.sup : defaultSup(x.area, p.id), out: structuredClone(x.out), req: [], prog: 0, done: '', upd: '' }
    S.acts.push(a); map[key] = a.id; fresh.add(key); touch()
    hist(a, 'Agregó la actividad al plan', by)
    if (a.own.length) alert('asg', a, a.own, `${by} te asignó esta actividad.`)
  }
  for (const x of items) { const a = act(map[x.key]); if (a) for (const r of x.req) if (map[r] && act(map[r]) && (fresh.has(r) || fresh.has(x.key)) && !a.req.includes(map[r])) a.req.push(map[r]) }
  touch()
  if (all || left.length <= per) { delete p.plan; audit(`Terminó de armar el plan de “${p.name}”`, by) }
}
export function growNow(p) {
  if (!can('acts') || !p.plan) return 'Tu perfil no puede agregar actividades.'
  const n = p.plan.n - planLeft(p).got
  grow(p, true); snapshot(); commit()
  return `Se agregaron ${plural(n, 'actividad', 'actividades')}.`
}
/** Si alguien simula sin haber creado nada, el equipo abre un evento de ejemplo. */
function example() {
  const coord = S.users.find((u) => u.on && u.role === 'coo')?.name || '', p = { id: ++S.n, name: `Feria CCL ${add(S.day, 352).slice(0, 4)}`, desc: 'Feria organizada por la Cámara de Comercio de Lima.', st: S.day, en: add(S.day, 365), event: add(S.day, 352), coord, off: false }
  S.projects.push(p); setPlan(p, 'feria'); S.cur = p.id
  audit(`Creó el proyecto “${p.name}”`, coord || 'Sistema')
}
/** Agrega actividades leídas de Excel a un proyecto. */
export function importActs(pid, items) {
  if (!can('projects') || !can('acts')) return 0
  const made = new Map(), first = S.n
  for (const x of items) {
    const area = areaOf(x.sec, S.areas.map((a) => a.name)), own = people(x.own)
    const a = { id: ++S.n, p: pid, up: null, code: x.code || String(S.n - first), sec: x.sec || area, area, name: x.name, desc: '', own, sub: people(x.sub)[0] || '', sup: S.users.some((u) => u.name === x.sup) ? x.sup : defaultSup(area, pid), prio: Object.keys(PRIO).find((k) => nrm(PRIO[k]) === nrm(x.prio)) || 'media', st: x.st, en: x.en, bl: x.bl, prog: Math.max(0, Math.min(100, x.prog || 0)), req: [], out: [x.out ? { ...suggestReq(x.out), name: x.out } : suggestReq(x.name)], conf: x.conf ?? suggestConf(x.name), done: '', upd: '', man: true }
    S.acts.push(a)
    for (const k of [x.code, x.name]) if (k && !made.has(nrm(k))) made.set(nrm(k), a)
    for (const o of [...own, ...people(x.sub).slice(0, 1)]) if (!S.users.some((u) => nrm(u.name) === nrm(o))) S.users.push({ id: ++S.n, name: o, role: 'res', area: '', mail: '', on: true, pr: 'all' })
    a.ref = x
  }
  touch()
  for (const a of S.acts) if (a.ref) {
    const up = a.ref.parent && made.get(nrm(a.ref.parent)), req = a.ref.req.map((r) => made.get(nrm(r))?.id).filter((i) => i && i !== a.id)
    if (up && up !== a && !up.up) a.up = up.id
    if (!makesCycle(a.id, req)) a.req = [...new Set(req)]
    delete a.ref; touch()
  }
  new Set(S.acts.filter((a) => a.p === pid && a.up).map((a) => a.up)).forEach(syncParent)
  audit(`Importó ${items.length} actividades en “${project(pid).name}”`); snapshot(); commit()
  return items.length
}
const admin = (fn, txt) => { if (!can('admin')) return 'Solo quien administra la plataforma puede hacer este cambio.'; const r = fn(); if (r) return r; audit(txt); commit(); return 'Cambios guardados.' }
export const saveUser = (id, f) => {
  const name = f.name.trim(), old = id && S.users.find((u) => u.id === id)
  if (!name) return 'Escribe el nombre.'
  if (S.users.some((u) => u.id !== id && nrm(u.name) === nrm(name))) return 'Ya existe un usuario con ese nombre.'
  if (old && old.role === 'sup' && (f.role !== 'sup' || !f.on) && S.users.filter((u) => u.role === 'sup' && u.on).length === 1) return 'Debe quedar al menos un superadministrador activo.'
  return admin(() => {
    if (old && old.name !== name) { for (const a of S.acts) { a.own = a.own.map((o) => (o === old.name ? name : o)); if (a.sub === old.name) a.sub = name; if (a.sup === old.name) a.sup = name } S.areas.forEach((x) => { if (x.boss === old.name) x.boss = name }); S.projects.forEach((p) => { if (p.coord === old.name) p.coord = name }); S.alerts.forEach((n) => { n.to = n.to.map((o) => (o === old.name ? name : o)) }) }
    old ? Object.assign(old, f, { name }) : S.users.push({ ...f, name, id: ++S.n })
  }, `${old ? 'Editó' : 'Creó'} el usuario “${name}”`)
}
export const setPerm = (role, p, v) => (role === 'sup' ? 'El superadministrador conserva todos los permisos.' : admin(() => { S.perms[role][p] = v }, `${v ? 'Dio' : 'Quitó'} un permiso a un perfil`))
export const saveArea = (old, name, boss) => admin(() => {
  if (!name.trim()) return 'Escribe el nombre del área.'
  if (S.areas.some((x) => x.name !== old && nrm(x.name) === nrm(name))) return 'Ya existe un área con ese nombre.'
  const x = S.areas.find((q) => q.name === old)
  if (x) { S.acts.forEach((a) => { if (a.area === old) a.area = name.trim() }); S.users.forEach((u) => { if (u.area === old) u.area = name.trim() }); x.name = name.trim(); x.boss = boss } else S.areas.push({ name: name.trim(), boss })
}, `Guardó el área “${name.trim()}”`)
export const setRules = (f) => admin(() => { if (f.esc && !(f.esc[0] < f.esc[1])) return 'El aviso a Gerencia debe tener más días que el aviso al encargado.'; if (f.pre && !(f.pre[0] > f.pre[1] && f.pre[1] > f.pre[2])) return 'Los avisos previos van de más a menos días.'; Object.assign(S.rules, f) }, 'Cambió las reglas de seguimiento')

/* ---------- sesión y simulación ---------- */
export const login = (id) => { S.u = id; const P = projects(); if (P.length && (P.length === 1 || (S.cur && !P.some((p) => p.id === S.cur)))) S.cur = P[0].id; audit('Ingresó'); commit() }
export const logout = () => { audit('Salió'); S.u = null; commit() }
export const setProject = (id) => { S.cur = id; commit() }
export const say = (m) => { (S.chat[S.u] ||= []).push(m); S.chat[S.u] = S.chat[S.u].slice(-20); commit() }
export const clearChat = () => { S.chat[S.u] = []; commit() }
/** Nadie ha empezado: la simulación está en su primer día. */
export const atZero = () => S.zero && S.day === S.d0
/** Último día de los proyectos activos: ahí termina la simulación en vivo. */
export const lastDay = () => S.projects.filter((p) => !p.off).map((p) => p.en).sort().at(-1) || (S.projects.length ? S.day : add(S.day, 365))
export const advance = (n) => { for (let i = 0; i < n; i++) nextDay(); commit() }
export const nextDay = () => { if (!S.projects.length) example(); S.day = add(S.day, 1); S.projects.forEach((p) => { if (p.plan && !p.off) grow(p) }); step(); runRules(); if (dow(S.day) === 1) snapshot() }
/** Empieza vacío, en la fecha de hoy, o con el ejemplo de Tecnosalud y meses de trabajo ya simulados (`ahead`). */
function init(ahead) {
  const base = baseActs(), acts = ahead ? base : [], day = ahead ? START : iso(new Date())
  S = { v: 14, zero: !ahead, day, d0: day, r: 20271118, n: 1000, u: null, cur: ahead ? 1 : null, projects: ahead ? [{ ...PROJECT }] : [], acts, users: baseUsers(base), areas: baseAreas(), perms: basePerms(), rules: baseRules(), dels: [], daily: [], exts: [], alerts: [], hist: [], audit: [], curve: [], chat: {} }
  uploads.clear(); touch(); snapshot()
  if (!ahead) return
  while (S.day < OPEN) nextDay()
  step.seed()
  snapshot()
  S.alerts.forEach((n) => { if (diff(n.d, S.day) > 3) n.read = S.users.map((u) => u.id) })
}
export const reset = (ahead = false) => { const u = S.u; init(ahead); S.u = u; audit('Reinició los datos'); commit() }
export function start() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 14) { S = s; S.users.forEach((u) => { if (/@ejemplo\.com$/.test(u.mail)) u.mail = '' }) } } catch { /* datos ilegibles: se empieza de nuevo */ }
  touch()
  if (!S) init()
}
