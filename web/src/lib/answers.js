// Respuestas del asistente: reglas sobre los datos registrados, sin modelo de IA.
import { ACTS, AREAS, FAIRS, STATUS, nrm } from './catalog.js'
import { S, acts, attention, fairKeys, summary, status, expected, now, recommendations, docsOf } from './engine.js'
import { diff, fd, pct, plural } from './dates.js'

export const QUESTIONS = ['¿Qué está retrasado?', '¿Quién tiene entregables por vencer?', '¿Qué priorizamos esta semana?', '¿Cómo va la venta de stands?', '¿Qué documentos hay que corregir?', '¿Qué área tiene más riesgo?']

export function answer(q) {
  const s = nrm(q), L = acts(), name = FAIRS.tec.name
  const line = (a) => ({ id: a.id, text: a.name, sub: `${a.own}. ${STATUS[status(a)]}, vence ${fd(a.en)}. Avance ${pct(S.a[a.id].p)} de ${pct(expected(a) || 0)} esperado.` })
  if (/retras|atras|tarde|vencid/.test(s)) {
    const A = attention(L), n = A.filter((a) => status(a) === 'late').length
    return { p: `En ${name} hay ${plural(n, 'actividad retrasada', 'actividades retrasadas')} y ${A.length - n} en riesgo.`, items: A.slice(0, 6).map(line) }
  }
  if (/prioriz|semana|urgente/.test(s)) {
    const A = L.filter((a) => !S.a[a.id].v && a.en && diff(now(), a.en) <= 7).sort((a, b) => a.en - b.en)
    return { p: A.length ? `Lo vencido y lo que vence en 7 días en ${name}:` : 'No hay vencimientos en los próximos 7 días.', items: A.slice(0, 8).map(line) }
  }
  if (/responsable|quien|pendiente/.test(s)) {
    const by = {}
    L.filter((a) => !S.a[a.id].v && a.en && diff(now(), a.en) <= 14).forEach((a) => { (by[a.own] ||= [0, 0])[a.en < now() ? 0 : 1]++ })
    const E = Object.entries(by).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1])
    return { p: E.length ? `Entregables vencidos o por vencer en 14 días en ${name}:` : 'Nadie tiene entregables por vencer en 14 días.', items: E.slice(0, 8).map(([o, [v, n]]) => ({ text: o, sub: `${v} vencidos, ${n} por vencer` })) }
  }
  if (/comercial|venta|stand|meta/.test(s)) return { p: 'Venta de stands (cifras de ejemplo):', items: fairKeys().map((k) => ({ text: FAIRS[k].name, sub: `${S.m[k].ss} de ${S.m[k].sg} stands, ${pct((100 * S.m[k].ss) / S.m[k].sg)} de la meta` })) }
  if (/document|correc|observ/.test(s)) {
    const O = docsOf(L).filter((d) => d.st === 'obs' && !S.a[d.act].v && !S.a[d.act].r)
    return { p: O.length ? `${plural(O.length, 'documento necesita', 'documentos necesitan')} corrección:` : 'No hay documentos por corregir.', items: O.slice(0, 8).map((d) => ({ id: d.act, text: ACTS[d.act].name, sub: `${ACTS[d.act].own}. ${d.note}` })) }
  }
  if (/riesgo|area/.test(s)) {
    const R = Object.keys(AREAS).map((k) => [k, summary(L.filter((a) => a.area === k))]).filter(([, r]) => r.c.late + r.c.risk).sort((a, b) => b[1].c.late * 2 + b[1].c.risk - a[1].c.late * 2 - a[1].c.risk)
    return { p: R.length ? `${R[0][0]} es el área con más riesgo hoy.` : 'Ningún área tiene actividades retrasadas ni en riesgo.', items: R.map(([k, r]) => ({ text: k, sub: `${r.c.late} retrasadas, ${r.c.risk} en riesgo, ${pct(r.plan ?? 100)} del plan` })) }
  }
  if (/resumen|estado|informe|como va/.test(s)) {
    const k = summary(L)
    return { p: `${name}: ${k.c.done} de ${k.n} actividades completadas, ${k.c.late} retrasadas y ${k.c.risk} en riesgo.`, items: recommendations(L).map((text) => ({ text })) }
  }
  return { p: 'No encontré eso en el cronograma. Pregunta por retrasos, responsables, prioridades, stands, documentos o riesgos.', items: [] }
}
