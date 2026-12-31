// Plantillas de plan: sirven para cualquier evento. Las fechas son días desde el inicio y se ajustan a las del proyecto.
import { add, diff } from './dates.js'
import { PROJECT, START, baseActs, nrm, suggestConf, suggestReq } from './model.js'

export const PLANS = {
  feria: ['Feria completa', '233 actividades, según el Gantt real de una feria de la CCL.'],
  congreso: ['Congreso o conferencia', '23 actividades: sede, ponentes, auspicios, inscripciones y cierre.'],
  corto: ['Evento corto', '12 actividades para un desayuno, taller o lanzamiento.'],
}
// Área | actividad | empieza y termina, en días antes del evento (negativo: después) | depende de la fila
const ROWS = {
  congreso: `Planeamiento|Definir objetivos, sede y fechas|120|110
Planeamiento|Elaborar presupuesto del evento|112|100|1
Planeamiento|Elaborar cronograma general|110|102|1
Documentaria|Firmar contrato del recinto|105|90|1
Documentaria|Tramitar permisos y licencias|85|40|4
Comercial|Preparar propuesta para auspiciadores|100|88|2
Comercial|Cerrar auspicios|86|35|6
Marketing|Diseñar la identidad gráfica|98|84|1
Marketing|Preparar plan de difusión en redes|84|70|8
Marketing|Publicar campaña de inscripciones|68|7|9
Planeamiento|Definir programa y temática|100|80|1
Planeamiento|Confirmar ponentes|80|45|11
Planeamiento|Recibir presentaciones de ponentes|40|10|12
Tecnología|Publicar la web del evento|82|66|8
Tecnología|Habilitar formulario de inscripción|70|60|14
Operaciones|Cotizar proveedores de audio y video|75|55|2
Operaciones|Contratar catering|60|35|2
Operaciones|Elaborar plano de la sala|50|35|4
Marketing|Imprimir credenciales y material|20|5|8
Operaciones|Montar la sala|2|1|18
Operaciones|Realizar el evento|0|-1|20
Documentaria|Liquidar pagos a proveedores|-2|-10|21
Planeamiento|Elaborar informe de resultados|-3|-14|21`,
  corto: `Planeamiento|Definir objetivo, público y fecha|45|40
Planeamiento|Elaborar presupuesto del evento|41|36|1
Documentaria|Reservar el local|38|30|1
Marketing|Diseñar la invitación|34|28|1
Marketing|Preparar lista de invitados|34|26|1
Marketing|Enviar invitaciones|25|12|4,5
Comercial|Confirmar auspiciador|32|15|2
Operaciones|Contratar catering y equipos|28|14|2
Tecnología|Habilitar registro de asistentes|26|20|4
Operaciones|Montar el local|1|0|3,8
Operaciones|Realizar el evento|0|0|10
Planeamiento|Elaborar informe de resultados|-1|-7|11`,
}
const cache = {}
/** { items, event, end }: actividades con fechas en días desde el inicio. */
export function template(k) {
  if (cache[k]) return cache[k]
  if (k === 'feria') return (cache[k] = relative(baseActs(), PROJECT))
  const R = ROWS[k].split('\n').map((r) => r.split('|')), top = Math.max(...R.map((r) => +r[2]))
  const items = R.map(([area, name, a, b, req], i) => ({ key: i + 1, up: null, code: String(i + 1), sec: area, area, name, desc: '', own: null, sub: '', prio: /contrato|permiso|presupuesto/.test(nrm(name)) ? 'alta' : 'media', bl: [[top - a, top - b]], req: req ? req.split(',').map(Number) : [], out: [suggestReq(name)], conf: suggestConf(name) }))
  return (cache[k] = { items, event: top, end: Math.max(...items.map((x) => x.bl[0][1])) })
}
/** Convierte las actividades de un proyecto en plantilla. */
export function relative(acts, p) {
  const from = p.st || START, items = acts.map(({ id, up, code, sec, area, name, desc, own, sub, sup, prio, bl, req, out, conf }) => ({ key: id, up, code, sec, area, name, desc, own, sub, sup, prio, bl: bl.map(([i, f]) => [diff(from, i), diff(from, f)]), req, out: structuredClone(out), conf }))
  return { items, event: p.event ? diff(from, p.event) : null, end: Math.max(1, diff(from, p.en), ...items.flatMap((x) => x.bl.map((b) => b[1]))) }
}
/** Pone la plantilla en las fechas de un proyecto: lo previo cabe antes del evento y el cierre, después. */
export function fit(t, p) {
  const len = diff(p.st, p.en), ev = p.event && t.event ? diff(p.st, p.event) : null
  const at = (d) => add(p.st, Math.max(0, Math.round(ev == null ? (d * len) / t.end : d <= t.event ? (d * ev) / t.event : ev + (d - t.event) * Math.min(1, (len - ev) / (t.end - t.event)))))
  return t.items.map((x) => {
    const bl = []
    for (const [i, f] of x.bl) { const a = at(i), b = at(f), last = bl.at(-1); if (last && a <= last[1]) last[1] = b > last[1] ? b : last[1]; else bl.push([a, b]) }
    return { ...x, bl, st: bl[0]?.[0] || '', en: bl.at(-1)?.[1] || '' }
  }).sort((a, b) => { const x = a.st || '9', y = b.st || '9'; return x < y ? -1 : x > y ? 1 : (a.up ? 1 : 0) - (b.up ? 1 : 0) })
}
