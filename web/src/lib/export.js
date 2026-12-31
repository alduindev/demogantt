// Reportes: un mismo contenido para la pantalla, el PDF y el Excel.
import { add, diff, fd, fdy, pct } from './dates.js'
import { DSTATUS, MODES, PRIO, STATUS } from './model.js'
import { S, act, audit, commit, delsOf, expected, kids, lag, leaves, me, openIncs, progress, project, status, summary } from './engine.js'
import { advice, attention, byArea, byOwner, dueWithin, isCritical, kpis, pendingOuts, riskLevel, slackMap } from './analysis.js'
import { brief } from './assistant.js'
import { writeXlsx } from './xlsx.js'

export const REPORTS = {
  ejecutivo: ['Ejecutivo', 'Situación general, riesgos y recomendaciones.'], diario: ['Diario', 'Lo registrado hoy.'], semanal: ['Semanal', 'Últimos 7 días y próximos vencimientos.'], mensual: ['Mensual', 'Lo ocurrido en el mes en curso.'],
  area: ['Por área', 'Cumplimiento y actividades de cada área.'], responsable: ['Por responsable', 'Carga y cumplimiento de cada persona.'], retrasos: ['Retrasos', 'Vencidas, observadas y en riesgo, con su motivo.'],
  gantt: ['Cronograma Gantt', 'Todas las actividades con sus fechas.'], historial: ['Historial y evidencias', 'Cambios y entregables presentados.'],
}
const who = (a) => a.own.join(', ') || 'Sin asignar', P = (v) => (v == null ? '' : Math.round(v))
const ACT = ['Actividad', 'Área', 'Responsable', 'Estado', 'Vence', 'Real %', 'Plan %'], actRow = (a) => [a.name, a.area, who(a), STATUS[status(a)], a.en, P(progress(a)), P(expected(a))]
const GROUP = ['Actividades', 'Cumplidas', 'Vencidas', 'En riesgo', 'Observadas', 'En revisión', 'Real %', 'Plan %', 'Cumplimiento %'], groupRow = (r) => [r.k, r.n, r.c.done, r.c.late, r.c.risk, r.c.obs, r.c.rev, P(r.real), P(r.plan), P(r.comply)]
const why = (a) => S.daily.find((d) => d.act === a.id && (d.why || (d.kind && !d.fixed)))

function period(L, from) {
  const ids = new Set(L.map((a) => a.id)), inside = (x) => ids.has(x.act) && x.d >= from && x.d <= S.day, D = S.daily.filter(inside)
  return [
    { title: 'Actividades cumplidas', head: ['Actividad', 'Área', 'Responsable', 'Cumplida'], rows: leaves(L).filter((a) => a.done && a.done >= from).map((a) => [a.name, a.area, who(a), a.done]) },
    { title: 'Avances registrados', head: ['Fecha', 'Actividad', 'Registró', 'Avance %', 'Hecho', 'Pendiente', 'Próxima acción'], rows: D.map((d) => [d.d, act(d.act).name, d.by, d.prog, d.done, d.todo, d.next]) },
    { title: 'Incidencias y bloqueos', head: ['Fecha', 'Actividad', 'Tipo', 'Descripción', 'Resuelto'], rows: D.filter((d) => d.kind).map((d) => [d.d, act(d.act).name, d.kind, d.inc, d.fixed || 'No']) },
    { title: 'Entregables presentados', head: ['Fecha', 'Actividad', 'Entregable', 'Versión', 'Presentó', 'Estado'], rows: S.dels.filter(inside).map((d) => [d.d, act(d.act).name, d.name, d.v, d.by, DSTATUS[d.st]]) },
  ]
}
export function build(kind, L) {
  const k = summary(L), F = leaves(L), out = [], add2 = (title, head, rows) => out.push({ title, head, rows })
  const start = { diario: S.day, semanal: add(S.day, -6), mensual: `${S.day.slice(0, 7)}-01` }[kind]
  if (kind === 'ejecutivo') {
    const m = slackMap()
    add2('Indicadores del plan', ['Indicador', 'Valor', 'Meta', 'Cumple la meta', 'Detalle'], kpis(L).map((x) => [x.l, x.show, x.goal, x.ok == null ? 'Sin datos aún' : x.ok ? 'Sí' : 'No', x.how]))
    add2('Situación', ['Indicador', 'Valor'], [['Actividades', k.n], ['Avance real', pct(k.real)], ['Avance planificado', pct(k.plan)], ['Cumplidas', k.c.done], ['Vencidas', k.c.late], ['En riesgo', k.c.risk], ['Observadas', k.c.obs], ['En revisión', k.c.rev], ['Pendientes', k.c.pend], ['Sin datos', k.c.nodate], ['Nivel de riesgo', riskLevel(L).l]])
    add2('Recomendaciones del asistente (simulado)', ['Prioridad', 'Acción'], advice(L).map((r, i) => [i + 1, r.t]))
    add2('Atender primero', ACT, attention(L).slice(0, 15).map(actRow))
    add2('Cumplimiento por área', ['Área', ...GROUP], byArea(L).map(groupRow))
    add2('Entregables por aprobar', ['Actividad', 'Entregable', 'Responsable', 'Presentado'], pendingOuts(L).filter((x) => x.d?.st === 'rev').map(({ a, d }) => [a.name, d.name, d.by, d.d]))
    add2('Vencen en 14 días', ACT, dueWithin(L, 14).map(actRow))
    add2('Actividades críticas', [...ACT, 'Holgura (días)'], F.filter((a) => isCritical(a, m)).map((a) => [...actRow(a), m.has(a.id) ? Math.max(0, m.get(a.id)) : '']))
  } else if (start) { out.push(...period(L, start)); if (kind !== 'diario') { add2('Vencidas, observadas y en riesgo', ACT, attention(L).map(actRow)); add2(kind === 'semanal' ? 'Vencen en 7 días' : 'Vencen en 30 días', ACT, dueWithin(L, kind === 'semanal' ? 7 : 30).map(actRow)) } }
  else if (kind === 'area' || kind === 'responsable') {
    const G = kind === 'area' ? byArea(L) : byOwner(L)
    add2('Resumen', [kind === 'area' ? 'Área' : 'Responsable', ...GROUP], G.map(groupRow))
    G.forEach((g) => add2(g.k, ACT, g.A.map(actRow)))
  } else if (kind === 'retrasos') {
    add2('Vencidas, observadas y en riesgo', ['Actividad', 'Responsable', 'Estado', 'Vencía o vence', 'Días de retraso', 'Real %', 'Plan %', 'Motivo registrado'], attention(L).map((a) => { const d = why(a); return [a.name, who(a), STATUS[status(a)], a.en, a.en && a.en < S.day ? diff(a.en, S.day) : 0, P(a.prog), P(expected(a)), d ? d.why || d.inc : 'Sin motivo registrado'] }))
    add2('Incidencias y bloqueos abiertos', ['Fecha', 'Actividad', 'Tipo', 'Descripción', 'Reportó'], openIncs(L).map((d) => [d.d, act(d.act).name, d.kind, d.inc, d.by]))
    add2('Ampliaciones de plazo', ['Actividad', 'Pidió', 'De', 'A', 'Motivo', 'Decisión'], S.exts.filter((e) => L.some((a) => a.id === e.act)).map((e) => [act(e.act).name, e.by, e.from, e.en, e.why, { ok: 'Aprobada', no: 'Rechazada' }[e.st] || 'Por decidir']))
  } else if (kind === 'gantt') {
    // Mismas columnas que lee la importación: el archivo puede editarse y volver a cargarse.
    add2('Cronograma', ['Código', 'Actividad', 'Actividad padre', 'Área', 'Responsable', 'Suplente', 'Supervisor', 'Prioridad', 'Inicio', 'Fin', 'Avance %', 'Predecesoras', 'Estado', 'Entregables', 'Confidencial', 'Tramos'],
      L.map((a) => [a.code, a.name, act(a.up)?.name || '', a.sec, a.own.join(', '), a.sub || '', a.sup, PRIO[a.prio], a.st, a.en, P(progress(a)), a.req.map((i) => act(i)?.code).filter(Boolean).join(', '), STATUS[status(a)], kids(a).length ? '' : a.out.map((o) => `${o.name} (${MODES[o.mode]})`).join('; '), a.conf ? 'Sí' : 'No', a.bl.map(([i, f]) => `${i} a ${f}`).join('; ')]))
    out[0].acts = L
  } else {
    const ids = new Set(L.map((a) => a.id))
    add2('Registro por actividad', ['Actividad', 'Responsable', 'Estado', 'Cumplió', 'Días de atraso (+) o adelanto (-)', 'Avance %', 'Alertas enviadas'], F.map((a) => { const n = lag(a); return [a.name, who(a), STATUS[status(a)], a.done ? (n > 0 ? 'Con atraso' : 'A tiempo') : 'No', n ?? '', P(a.prog), a.al || 0] }))
    add2('Historial de cambios', ['Fecha', 'Actividad', 'Usuario', 'Cambio'], S.hist.filter((h) => ids.has(h.act)).map((h) => [h.d, act(h.act).name, h.user, h.txt]))
    add2('Entregables y evidencias', ['Fecha', 'Actividad', 'Entregable', 'Versión', 'Presentó', 'Estado', 'Revisó', 'Recepción física'], L.flatMap((a) => delsOf(a)).sort((a, b) => (a.d < b.d ? 1 : -1)).map((d) => [d.d, act(d.act).name, d.name, d.v, d.by, DSTATUS[d.st], d.j?.by || '', d.phys ? `${d.phys.by}, ${fdy(d.phys.d)}, ${d.phys.ok ? 'conforme' : 'no conforme'}` : '']))
  }
  const span = start ? (start === S.day ? fdy(S.day) : `${fdy(start)} a ${fdy(S.day)}`) : `al ${fdy(S.day)}`
  return { kind, title: `Reporte ${REPORTS[kind][0][0].toLowerCase()}${REPORTS[kind][0].slice(1)}`, scope: S.cur ? project(S.cur).name : 'Todos los proyectos', span, text: brief(L), conf: L.some((a) => a.conf), sections: out }
}
const file = (r, ext) => `${r.title}_${r.scope}_${S.day}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9-]+/g, '_') + `.${ext}`
const log = (r, f) => { audit(`Exportó “${r.title}” a ${f}`); commit() }

export function toExcel(r) {
  const info = { name: 'Resumen', head: ['Dato', 'Valor'], rows: [['Reporte', r.title], ['Proyecto', r.scope], ['Periodo', r.span], ['Resumen', r.text], ['Generado por', me().name], ...(r.conf ? [['Aviso', 'Contiene información confidencial']] : [])], widths: [18, 90] }
  const S1 = r.sections.filter((s) => s.rows.length).map((s) => ({ name: s.title, head: s.head, rows: s.rows }))
  const bytes = writeXlsx(r.kind === 'gantt' ? [...S1, info] : [info, ...S1])
  log(r, 'Excel')
  return [bytes, file(r, 'xlsx')]
}
const RGB = { done: [43, 138, 91], pro: [74, 159, 220], risk: [217, 131, 0], late: [200, 55, 45], rev: [118, 87, 184], obs: [168, 57, 122], pend: [168, 183, 199], nodate: [168, 183, 199] }
const show = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? fdy(v) : String(v ?? ''))
export async function toPdf(r) {
  const [{ jsPDF }, { default: table }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'landscape', format: 'a4' }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight()
  doc.setFillColor(9, 36, 66).rect(0, 0, W, 24, 'F').setTextColor(255).setFont('helvetica', 'bold').setFontSize(16).text(r.title, 14, 11)
  doc.setFont('helvetica', 'normal').setFontSize(10).text(`${r.scope}, ${r.span}. Generado por ${me().name}.${r.conf ? ' Contiene información confidencial.' : ''}`, 14, 18)
  doc.setTextColor(9, 36, 66).setFontSize(10.5)
  const lines = doc.splitTextToSize(r.text, W - 28)
  doc.text(lines, 14, 33)
  let y = 33 + lines.length * 5 + 4
  const style = { styles: { font: 'helvetica', fontSize: 8, cellPadding: { vertical: 1.6, left: 1.6, right: 3 }, textColor: [9, 36, 66], lineColor: [211, 222, 234], lineWidth: { bottom: 0.1 } }, headStyles: { fillColor: [9, 36, 66], textColor: 255 }, theme: 'plain', margin: { left: 14, right: 14, top: 14, bottom: 14 } }
  for (const s of r.sections) {
    if (y > H - 36) { doc.addPage(); y = 16 }
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(9, 36, 66).text(s.title, 14, y)
    if (!s.rows.length) { doc.setFont('helvetica', 'normal').setFontSize(9).text('Sin registros en este periodo.', 14, y + 5); y += 13; continue }
    if (s.acts) {
      const D = s.acts.filter((a) => a.st), from = D.map((a) => a.st).sort()[0] || S.day, days = diff(from, D.map((a) => a.en).sort().at(-1) || S.day) + 1, x0 = 134, w = W - 14 - x0, x = (d) => x0 + (w * diff(from, d)) / days
      const months = Array.from({ length: days }, (_, i) => add(from, i)).filter((d) => d.endsWith('-01'))
      table(doc, { ...style, startY: y + 3, head: [['Actividad', 'Responsable', 'Fechas', '']], body: s.acts.map((a) => [a.up ? `   ${a.name}` : a.name, who(a), a.st ? `${fd(a.st)} a ${fd(a.en)}` : 'Sin fecha', '']), columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: 28 }, 2: { cellWidth: 30 }, 3: { cellWidth: w } }, rowPageBreak: 'avoid',
        didDrawCell: ({ section, column, row, cell }) => {
          if (column.index !== 3) return
          if (section === 'head') { doc.setFontSize(7).setTextColor(255); months.forEach((d) => doc.text(fd(d).split(' ').at(-1), x(d) + 0.5, cell.y + cell.height / 2 + 1)); return }
          const a = s.acts[row.index], c = RGB[status(a)], mid = cell.y + cell.height / 2
          doc.setDrawColor(228, 235, 243).setLineWidth(0.1); months.forEach((d) => doc.line(x(d), cell.y, x(d), cell.y + cell.height))
          let left = (a.bl.reduce((n, [i, e]) => n + diff(i, e) + 1, 0) * progress(a)) / 100
          for (const [i, e] of a.bl) { const n = diff(i, e) + 1, bw = (w * n) / days; doc.setFillColor(...c.map((v) => v + (255 - v) * 0.62)).rect(x(i), mid - 1.3, bw, 2.6, 'F'); const f = Math.max(0, Math.min(n, left)); if (f) doc.setFillColor(...c).rect(x(i), mid - 1.3, (bw * f) / n, 2.6, 'F'); left -= n }
          if (S.day >= from) doc.setDrawColor(9, 36, 66).setLineWidth(0.3).line(x(S.day), cell.y, x(S.day), cell.y + cell.height)
        } })
    } else table(doc, { ...style, startY: y + 3, head: [s.head], body: s.rows.map((row) => row.map(show)), didParseCell: (d) => { if (typeof s.rows[0][d.column.index] === 'number') d.cell.styles.halign = 'right' } })
    y = doc.lastAutoTable.finalY + 10
  }
  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) doc.setPage(i).setFont('helvetica', 'normal').setFontSize(8).setTextColor(74, 96, 122).text(`CCL Smart Events. Página ${i} de ${n}`, W - 14, H - 6, { align: 'right' })
  log(r, 'PDF')
  return [doc.output('blob'), file(r, 'pdf')]
}
