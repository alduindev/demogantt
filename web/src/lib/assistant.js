// Asistente simulado: responde con reglas sobre los datos que el usuario puede ver.
// En la segunda etapa, un backend enviará estos mismos datos a la API de Claude.
import { diff, fd, fdy, pct, plural } from './dates.js'
import { adjustments, attention, byArea, byOwner, dueWithin, forecast, idle, impact, isCritical, pendingOuts, riskLevel, slackMap, advice, unproven } from './analysis.js'
import { S, act, canSee, leaves, nexts, openIncs, status, summary, visible } from './engine.js'
import { STATUS, nrm } from './model.js'

export const QUESTIONS = [
  '¿Cuál es el estado general del proyecto al día de hoy?', '¿Qué actividades podrían retrasar el proyecto?', '¿Qué responsables tienen entregables pendientes?', '¿Qué actividades deben finalizar esta semana?',
  '¿Qué áreas presentan mayores retrasos?', '¿Cuáles son las actividades críticas?', '¿Qué ocurriría si una actividad se retrasa tres días?', '¿Qué acciones podemos tomar para cumplir el cronograma?',
  '¿Qué actividades no tienen actualizaciones recientes?', '¿Los avances coinciden con las evidencias?', '¿Qué ajustes propones al cronograma?',
]
const NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, diez: 10, quince: 15 }
const STOP = new Set(['actividad', 'actividades', 'para', 'como', 'cual', 'cuales', 'esta', 'este', 'dias', 'retrasa', 'retraso', 'ocurriria', 'pasaria', 'responsable', 'entregable', 'proyecto'])
const line = (a) => ({ id: a.id, t: a.name, s: `${a.own.join(', ') || 'Sin asignar'}. ${STATUS[status(a)]}${a.en ? `, vence el ${fd(a.en)}` : ''}. Avance ${pct(a.prog)}.` })

/** Busca en la pregunta el nombre de una actividad. */
function mentioned(q, L) {
  const W = nrm(q).split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w))
  const score = (a) => { const n = nrm(a.name).split(/[^a-z0-9]+/); return W.filter((w) => n.includes(w)).length / Math.max(2, n.filter((w) => w.length > 3).length) }
  const best = L.map((a) => [a, score(a)]).sort((a, b) => b[1] - a[1])[0]
  return best?.[1] >= 0.5 ? best[0] : null
}

export function answer(q) {
  const s = nrm(q), all = visible()
  const area = S.areas.find((x) => s.includes(nrm(x.name))), who = S.users.find((u) => u.role === 'res' && u.name !== area?.name && new RegExp(`\\b${nrm(u.name).replace(/\W/g, '.')}\\b`).test(s))
  const L = all.filter((a) => (!area || a.area === area.name) && (!who || a.own.includes(who.name))), F = leaves(L), scope = who ? ` de ${who.name}` : area ? ` de ${area.name}` : ''
  if (!F.length) return { p: `No hay actividades${scope} que puedas consultar en este proyecto.` }

  if (/ocurr|pasa(ria)? si|si .*(retras|atras|demor)/.test(s)) {
    const n = +(s.match(/(\d+)\s*dia/)?.[1] || NUM[s.match(/(\w+)\s+dias?/)?.[1]] || 3)
    const cand = F.filter((a) => !a.done && a.en), a = mentioned(q, cand) || cand.map((x) => [x, impact(x, n).list.length]).sort((x, y) => y[1] - x[1])[0]?.[0]
    if (!a) return { p: 'No hay actividades abiertas con fecha para simular un retraso.' }
    const { list: hit, crosses } = impact(a, n), list = hit.filter((x) => canSee(x.a)), named = mentioned(q, cand)
    return {
      p: `${named ? '' : 'Tomo como ejemplo la actividad abierta con más dependencias. '}Si “${a.name}” se retrasa ${plural(n, 'día', 'días')}, ${list.length ? `se mueven ${plural(list.length, 'actividad dependiente', 'actividades dependientes')}` : 'no se mueve ninguna otra actividad'}${crosses.length ? ` y ${plural(crosses.length, 'actividad cruzaría', 'actividades cruzarían')} la fecha del evento` : ', sin cruzar la fecha del evento'}.`,
      items: [line(a), ...list.slice(0, 8).map((x) => ({ id: x.a.id, t: x.a.name, s: `Se mueve ${plural(x.d, 'día', 'días')}: terminaría el ${fd(x.en)}.` }))], tip: named ? '' : 'Escribe el nombre de una actividad y los días para simular otro caso.',
    }
  }
  if (/ajust|reprogram/.test(s)) {
    const A = adjustments(L)
    return A.length ? { p: 'Propongo estas nuevas fechas. No cambio nada por mi cuenta: puedes enviarlas a aprobación.', fixes: A.map((x) => ({ id: x.a.id, t: x.a.name, from: x.a.en, to: x.to, why: x.why })) } : { p: `No veo ajustes necesarios${scope}: lo abierto puede terminar dentro de su plazo.` }
  }
  if (/evidencia|coheren|coincid|respald/.test(s)) {
    const A = unproven(L)
    return A.length ? { p: `${plural(A.length, 'actividad declara', 'actividades declaran')} 80% o más de avance sin ningún entregable presentado:`, items: A.slice(0, 8).map(line) } : { p: 'Sí. Ninguna actividad abierta declara 80% o más de avance sin un entregable que la respalde.' }
  }
  if (/actualiz|sin avance|sin reporte|recientes/.test(s)) {
    const A = idle(L)
    return A.length ? { p: `${plural(A.length, 'actividad lleva', 'actividades llevan')} ${S.rules.idle} días o más sin avances${scope}:`, items: A.slice(0, 8).map((a) => ({ ...line(a), s: `${a.own.join(', ') || 'Sin asignar'}. Último avance: ${a.upd ? fd(a.upd) : 'ninguno'}.` })) } : { p: `Todas las actividades en curso${scope} tienen avances recientes.` }
  }
  if (/incidenc|bloque|problema|dificult/.test(s)) {
    const I = openIncs(L)
    return I.length ? { p: `Hay ${plural(I.length, 'incidencia o bloqueo abierto', 'incidencias y bloqueos abiertos')}${scope}:`, items: I.slice(0, 8).map((d) => ({ id: d.act, t: act(d.act).name, s: `${d.kind}: ${d.inc} Reportó ${d.by} el ${fd(d.d)}.` })) } : { p: `No hay incidencias abiertas${scope}.` }
  }
  if (/accion|recomend|podemos hacer|que hac|prioriz|cumplir/.test(s)) {
    const A = advice(L)
    return A.length ? { p: 'Estas acciones ayudarían más a cumplir el cronograma, en orden:', items: A.map((x) => ({ id: x.ids.length === 1 ? x.ids[0] : null, t: x.t })) } : { p: 'No hay desviaciones que corregir hoy.' }
  }
  if (/critic/.test(s)) {
    const m = slackMap(), A = F.filter((a) => isCritical(a, m)).sort((a, b) => (m.get(a.id) ?? 99) - (m.get(b.id) ?? 99))
    return A.length ? { p: `Hay ${plural(A.length, 'actividad crítica', 'actividades críticas')}${scope}: tienen ${S.rules.slack} días o menos de holgura, o prioridad crítica.`, items: A.slice(0, 10).map((a) => ({ ...line(a), s: `${line(a).s}${m.has(a.id) ? ` Holgura: ${plural(Math.max(0, m.get(a.id)), 'día', 'días')}.` : ''}` })) } : { p: `No hay actividades críticas abiertas${scope}.` }
  }
  if (/area/.test(s) && !area) {
    const A = byArea(L).filter((x) => x.c.late + x.c.risk + x.c.obs).sort((a, b) => b.c.late - a.c.late || b.c.risk + b.c.obs - a.c.risk - a.c.obs)
    return A.length ? { p: `${A[0].k} es el área con más desviaciones hoy.`, items: A.map((x) => ({ t: x.k, s: `${x.c.late} retrasadas, ${x.c.risk} en riesgo, ${x.c.obs} observadas. Cumple ${pct(x.comply ?? 100)} de lo previsto.` })) } : { p: 'Ninguna área tiene actividades retrasadas, observadas ni en riesgo.' }
  }
  if (/responsable|quien|pendiente/.test(s)) {
    const P = pendingOuts(L), m = {}
    P.forEach(({ a, d }) => (a.own.length ? a.own : ['Sin asignar']).forEach((o) => { const x = (m[o] ||= { n: 0, late: 0, rev: 0 }); x.n++; if (status(a) === 'late') x.late++; if (d?.st === 'rev') x.rev++ }))
    return { p: `Hay ${plural(P.length, 'entregable pendiente', 'entregables pendientes')} en actividades ya iniciadas${scope}:`, items: Object.entries(m).sort((a, b) => b[1].late - a[1].late || b[1].n - a[1].n).slice(0, 10).map(([k, x]) => ({ t: k, s: `${x.n} pendientes, ${x.late} vencidos y ${x.rev} en revisión.` })) }
  }
  if (/semana|finaliz|vence|proxim/.test(s)) {
    const A = dueWithin(L, 7), V = F.filter((a) => status(a) === 'late')
    return { p: A.length ? `En los próximos 7 días ${A.length === 1 ? 'debe finalizar 1 actividad' : `deben finalizar ${A.length} actividades`}${scope}${V.length ? `, y hay ${plural(V.length, 'vencida', 'vencidas')} sin cerrar` : ''}:` : `Nada vence en los próximos 7 días${scope}.${V.length ? ` Pero hay ${plural(V.length, 'actividad vencida', 'actividades vencidas')} sin cerrar:` : ''}`, items: [...V, ...A].slice(0, 10).map(line) }
  }
  if (/retras|atras|podria|riesgo|incumpl/.test(s)) {
    const A = attention(L).filter((a) => status(a) !== 'obs')
    return A.length ? { p: `${plural(A.length, 'actividad podría', 'actividades podrían')} retrasar el proyecto${scope}. Primero las vencidas y las más desviadas:`, items: A.slice(0, 8).map((a) => { const f = forecast(a), k = nexts(a).filter((b) => !b.done).length; return { ...line(a), s: `${line(a).s}${f && f > a.en ? ` A este ritmo terminaría el ${fdy(f)}.` : ''}${k ? ` Afecta a ${k}.` : ''}` } }) } : { p: `Ninguna actividad está retrasada ni en riesgo${scope}.` }
  }
  if (/estado|resumen|general|como va|como vamos|avance|informe/.test(s) || who || area) return { p: brief(L, scope), items: attention(L).slice(0, 4).map(line) }
  return { p: 'No entendí la pregunta. Puedo responder sobre estado, retrasos, responsables, vencimientos, áreas, actividades críticas, incidencias, evidencias, ajustes y efectos de un retraso.' }
}
/** Resumen ejecutivo en un párrafo. */
export function brief(L, scope = '') {
  const k = summary(L), r = riskLevel(L), due = dueWithin(L, 7).length, ev = S.projects.find((p) => p.id === S.cur)?.event
  return `Al ${fd(S.day)}, el avance real${scope} es ${pct(k.real)} frente a ${pct(k.plan)} planificado. Hay ${k.c.done} de ${k.n} actividades completadas, ${k.c.late} retrasadas, ${k.c.risk} en riesgo y ${k.c.rev} en revisión. ${due ? `${plural(due, 'vence', 'vencen')} en 7 días. ` : ''}El nivel de riesgo es ${r.l.toLowerCase()}.${ev && ev > S.day && !scope ? ` Faltan ${diff(S.day, ev)} días para el evento.` : ''}`
}
