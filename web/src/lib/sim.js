// Simulación de un día de trabajo: avances, incidencias, entregas y revisiones.
// Los demás siguen con lo que uno ingresa (campo `man`): lo trabajan, lo revisan y contestan.
// Solo se queda quieto lo que le toca a la persona conectada.
import { add, diff } from './dates.js'
import { OPEN } from './model.js'
import { S, act, alert, can, canJudge, hist, me, addDel, askExtension, bossOf, expected, isActive, kids, logDaily, outOk, paused, project, resolve, sampleName, settleExt, status, lastDel } from './engine.js'

function rnd() {
  S.r = (S.r + 0x6d2b79f5) | 0
  let t = S.r
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = (L) => L[Math.floor(rnd() * L.length)]
const FAULTS = ['Falta la firma del responsable.', 'No corresponde a la versión aprobada.', 'Faltan anexos solicitados en el brief.', 'No incluye el sustento de cotizaciones.']
const INCS = [['Incidencia', 'El proveedor no confirmó la entrega.'], ['Incidencia', 'Faltan datos de otra área.'], ['Bloqueo', 'Espera la firma del contrato.'], ['Bloqueo', 'No hay presupuesto aprobado para continuar.'], ['Incidencia', 'Se pidieron cambios de último momento.']]
const DONE = ['Coordinación con proveedores.', 'Revisión de la propuesta con el área.', 'Avance del documento principal.', 'Reunión de seguimiento y ajustes.', 'Consolidación de información recibida.']
const NEXT = ['Cerrar observaciones del área.', 'Enviar la versión para revisión.', 'Confirmar fechas con el proveedor.', 'Completar la información faltante.']

function deliver(a) {
  a.prog = 100
  for (const o of a.out) if (!outOk(a, o) && lastDel(a, o.id)?.st !== 'rev') addDel(a, o, { name: sampleName(a, o), size: 30000 + Math.round(rnd() * 8e5) }, a.own[0] || 'Equipo Ferias', true)
}
function review(d) {
  const a = act(d.act), o = a.out.find((x) => x.id === d.out), by = bossOf(a)
  if (rnd() < 0.87) {
    if (o && o.mode !== 'dig' && o.mode !== 'def') d.phys = { by: a.sup, d: S.day, ok: true, img: '', note: '' }
    resolve(d, 'ok', '', by, true)
  } else resolve(d, rnd() < 0.8 ? 'obs' : 'rej', pick(FAULTS), by, true)
}
/** Lo que la persona conectada ya tomó en sus manos, o lo creado a mano que nadie tiene a cargo. */
const hers = (a) => a.man && (!a.own.length || a.own.includes(me()?.name))
const undated = (a) => !a.st && !hers(a) && !a.done && a.prog > 0 && status(a) === 'nodate' // sin fecha en el Gantt, pero ya empezadas
const open = (a) => undated(a) || (!hers(a) && !a.done && !kids(a).length && ['pro', 'risk'].includes(status(a)) && diff(S.day, a.en) > S.rules.lead)
const teams = () => [...S.users.filter((u) => u.on && u.role === 'res').slice(0, 4).map((u) => (a) => a.own.includes(u.name)), ...S.areas.map((x) => (a) => a.area === x.name)]
/** La más avanzada de un equipo, sin dejar a ningún equipo sin actividades abiertas. */
function ready(own, T) {
  const L = S.acts.filter(open)
  return L.filter((a) => own(a) && T.every((g) => !g(a) || L.filter(g).length > 1)).sort((a, b) => b.prog - a.prog)[0]
}

/** Contestan los pedidos de avance y los comentarios de los días anteriores. */
function answers(t) {
  const I = me()?.name
  for (const a of S.acts) if (a.ask && a.ask.d < t && a.own.length && !a.own.includes(I) && !a.done && !kids(a).length && rnd() < 0.6) {
    const s = status(a), said = s === 'rev' ? 'Ya está presentado; espero la revisión.' : s === 'pend' ? 'Todavía no empieza según el cronograma.' : pick(DONE)
    a.off = ''
    logDaily(a, { prog: ['rev', 'pend'].includes(s) ? a.prog : Math.min(95, a.prog + 3 + rnd() * 5), done: said, next: pick(NEXT) }, a.own[0], true)
  }
  for (const d of S.dels) if (d.ask && d.ask.d < t && rnd() < 0.5) {
    const a = act(d.act), by = a.own.includes(d.ask.by) ? bossOf(a) : a.own[0]
    if (by && by !== I && by !== d.ask.by) { const say = a.own.includes(d.ask.by) ? 'Gracias, lo tomo en cuenta en la revisión.' : 'Recibido, lo reviso y te confirmo.'; d.com.push({ by, d: t, t: say }); alert('com', a, [d.ask.by], `${by} contestó en “${d.name}”: ${say}`) }
    d.ask = null
  }
}

export function step() {
  const t = S.day, shown = S.zero || S.day > OPEN
  for (const d of S.dels.filter((d) => d.st === 'rev' && d.d < t && !(d.man && me()?.role !== 'sup' && canJudge(act(d.act))))) if (rnd() < (d.man ? 0.35 : 0.15)) review(d)
  for (const e of S.exts.filter((e) => !e.st && e.d < t && !act(e.act).done && !(e.man && me()?.role !== 'sup' && can('extend')))) if (rnd() < (e.man ? 0.35 : 0.15)) settleExt(e, rnd() < 0.7, '', project(act(e.act).p).coord || 'Sistema', true)
  for (const d of S.daily) if (d.kind && !d.fixed && d.d < t && rnd() < (d.man ? 0.3 : 0.12)) {
    d.fixed = t
    if (d.man) { const a = act(d.act), by = project(a.p).coord || bossOf(a); hist(a, `Ayudó a resolver: ${d.inc}`, by); alert('fix', a, [d.by], `${by} ayudó a resolver: ${d.inc}`) }
  }
  answers(t)
  let logs = 0
  for (const a of S.acts) {
    if (S.zero && !a.st && !hers(a) && !a.done && !a.prog && a.own.length && rnd() < 0.004) { a.prog = 5; a.upd = t } // empieza aunque el Gantt no le puso fecha
    else if (undated(a)) { a.prog = Math.min(95, a.prog + Math.round(rnd() * 3)); a.upd = t }
    else if (!a.st && !hers(a) && !a.done && status(a) === 'obs' && rnd() < 0.2) deliver(a)
  }
  for (const a of S.acts) {
    if (hers(a) || !isActive(a) || kids(a).length) continue
    const s = status(a), redo = s === 'obs' || a.out.some((o) => ['obs', 'rej'].includes(lastDel(a, o.id)?.st))
    if (s === 'rev' || (!redo && paused(a, t))) continue
    if (a.off > t) continue // dejó de reportar unos días
    if (rnd() < 0.008) { a.off = add(t, 8 + Math.floor(rnd() * 6)); continue }
    a.k ||= 0.55 + rnd() * 0.75
    const days = a.bl.reduce((n, [i, f]) => n + diff(i, f) + 1, 0)
    const p = Math.min(100, a.prog + (redo ? 4 : (100 / days) * a.k * (0.4 + rnd() * 1.1)))
    a.upd = t
    if (p >= 100) { deliver(a); continue }
    a.prog = Math.round(p * 10) / 10
    if (logs < 3 && rnd() < 0.08) {
      logs++
      const [kind, inc] = rnd() < 0.09 ? pick(INCS) : ['', '']
      logDaily(a, { prog: a.prog, done: pick(DONE), todo: 'Completar el entregable.', next: pick(NEXT), kind, inc, why: kind && expected(a) > a.prog ? inc : '' }, a.own[0] || 'Equipo Ferias', true)
    }
    if (s === 'late' && rnd() < 0.05) askExtension(a, add(t, 7 + Math.floor(rnd() * 8)), 'El proveedor entregó fuera de fecha.', a.own[0] || 'Equipo Ferias', true)
  }
  // Casi cada día alguien entrega antes de su fecha.
  if (shown && rnd() < 0.75) { const T = teams(), a = ready(pick(T), T); if (a?.prog > 30) deliver(a) }
}
/** Deja trabajo en cada etapa para que todos los perfiles abran con algo que hacer. */
step.seed = () => {
  for (const a of S.acts) if (!a.st && a.own.length && rnd() < 0.6) { a.prog = 15 + Math.round(rnd() * 70); a.upd = S.day }
  const T = teams(), stages = [() => {}, (d) => resolve(d, 'obs', pick(FAULTS), 'Gerencia General', true), () => {}]
  for (const own of T) for (const stage of stages) {
    const a = ready(own, T)
    if (!a) continue
    deliver(a); stage(lastDel(a))
  }
  // Lo que vence en estos días abre cerca de lo previsto, para que se vea el aviso de vencimiento.
  for (const a of S.acts) if (status(a) === 'risk' && diff(S.day, a.en) <= S.rules.lead) a.prog = Math.round(expected(a) - 8)
  const late = S.acts.filter((a) => status(a) === 'risk' && !S.exts.some((e) => e.act === a.id && !e.st)).slice(0, 2)
  late.forEach((a) => askExtension(a, add(a.en, 10), 'Falta la respuesta del proveedor para completar el entregable.', a.own[0] || 'Equipo Ferias', true))
}
