import { pd, diff } from './dates.js'
import D from './data.js'

export const T0 = pd('2026-12-01'), T1 = pd('2027-12-01'), CUT = pd('2027-03-01')
export const FAIRS = {
  tec: { name: 'Tecnosalud', date: pd('2027-11-18'), when: '18 al 20 de noviembre de 2027' },
  exp: { name: 'Expodrinks', date: null, when: 'Fecha por confirmar' },
}
export const AREAS = {
  Planeamiento: ['Planeamiento', 'Funciones Administrativas'],
  Documentaria: ['Documentaria'],
  Comercial: ['Comercial', 'Expositores', 'Ruedas de negocios'],
  Marketing: ['Marketing', 'Visitantes', 'Conferencias y actividades'],
  Operaciones: ['Operaciones', 'Montaje', 'Inauguración', 'Durante la feria', 'Cierre', 'Post feria'],
  Tecnología: ['Tecnología', 'Web y Plataformas'],
}
export const STATUS = {
  late: 'Retrasada', risk: 'En riesgo', apr: 'Por aprobar', rev: 'En revisión',
  pro: 'En proceso', pend: 'Pendiente', nodate: 'Sin fecha', done: 'Completada',
}
export const DOC_STATUS = { ok: 'Conforme', apr: 'Por aprobar', rev: 'En revisión', obs: 'No conforme', ana: 'Analizando' }
/** Token de color de cada estado de documento (ver index.css). */
export const DOC_TONE = { ok: 'done', apr: 'apr', rev: 'rev', obs: 'late', ana: 'rev' }

export const nrm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const EXT = { AutoCAD: 'dwg', Excel: 'xlsx', Canva: 'png', PowerPoint: 'pptx', Word: 'docx', PDF: 'pdf' }

function toolOf(n) {
  if (/plano/.test(n)) return 'AutoCAD'
  if (/presupuest|costo|cotiza|base de datos|lista|indicador|liquidac|pago|factura/.test(n)) return 'Excel'
  if (/brochure|infograf|diseno|arte|banner|pieza|grafic|redes/.test(n)) return 'Canva'
  if (/presentac|congreso|tematica|charla|conferencia/.test(n)) return 'PowerPoint'
  if (/contrato|carta|solicitud|reglamento|manual|brief|ficha|declaracion|cargo/.test(n)) return 'Word'
  return 'PDF'
}
function agentOf(a, n) {
  if (a.area === 'Documentaria') return 'Documentación'
  if (a.area === 'Comercial') return 'Comercial'
  if (a.area === 'Marketing' || a.sec === 'Web y Plataformas') return 'Marketing'
  if (/presupuest|costo|cotiza|pago|factura|liquidac|contab/.test(n)) return 'Finanzas'
  return a.area === 'Planeamiento' ? 'Seguimiento' : 'Operaciones'
}
/** Dependencias propuestas: [actividad previa, actividades que habilita]. */
const DEPS = [
  [/^elaborar plano comercial/, /brochure|infograf|estructura web venta/],
  [/recopilar cotizaciones/, /^elaborar presupuesto/],
  [/^elaborar presupuesto/, /costos comercia|ficha de participac/],
  [/definir fechas y horarios/, /manual del expositor|reglamento del evento/],
  [/^brief de feria/, /formulario de brief/],
  [/^plan comercial/, /material comercial|gestion comercial/],
  [/elaborar cronograma general/, /plan comercial|plan de marketing/],
]

const cap = (s) => s[0].toUpperCase() + s.slice(1)
export const SECS = D.secs
export const ACTS = D.acts.map(([f, s, n, name, own, st, en, av, blocks], id) => {
  const sec = D.secs[s], key = nrm(name)
  const bl = (blocks || []).map((t) => t.map(pd))
  const a = {
    id, f, s, sec, n, name: name.replace(/^-\s*/, ''), key, own, av, bl,
    st: st ? pd(st) : null, en: en ? pd(en) : null,
    dur: bl.reduce((t, [i, e]) => t + diff(i, e) + 1, 0),
    area: Object.keys(AREAS).find((k) => AREAS[k].includes(sec)) || 'Operaciones',
    ow: own.split(/,| y /).map((x) => x.trim()).filter(Boolean).map((x) => (/^equipo/i.test(x) ? 'Equipo Ferias' : cap(x))),
    deps: [], req: [],
  }
  a.tool = toolOf(key)
  a.agent = agentOf(a, key)
  a.apv = a.area === 'Planeamiento' ? 'Dirección de ferias' : 'Coordinación de feria'
  return a
})
for (const a of ACTS) for (const [de, a2] of DEPS) if (de.test(a.key))
  for (const b of ACTS) if (b.f === a.f && b !== a && a2.test(b.key)) { a.deps.push(b.id); b.req.push(a.id) }

const load = {}
ACTS.forEach((a) => a.ow.forEach((p) => (load[p] = (load[p] || 0) + 1)))
export const PEOPLE = Object.keys(load).filter((p) => p !== 'Sin asignar').sort((a, b) => load[b] - load[a])

export const SCHED = [
  ['08:00', 'Revisión de actividades y documentos'], ['08:30', 'Detección de retrasos y riesgos'],
  ['09:00', 'Alertas a responsables'], ['12:00', 'Verificación de entregables nuevos'],
  ['17:00', 'Consolidación de indicadores'], ['18:00', 'Reporte diario'],
]
export const AGENTS = [
  ['seg', 'Seguimiento', 'Controla inicios y vencimientos, y pide avances.', 'Diaria'],
  ['doc', 'Documentación', 'Revisa los requisitos de cada entregable.', 'Al recibir documentos'],
  ['cmu', 'Comunicaciones', 'Envía recordatorios, solicitudes y escalamientos.', 'Diaria'],
  ['com', 'Comercial', 'Sigue la venta de stands y las metas.', 'Diaria'],
  ['mkt', 'Marketing', 'Sigue campañas y registro de visitantes.', 'Diaria'],
  ['fin', 'Finanzas', 'Compara lo aprobado, comprometido y ejecutado.', 'Semanal'],
  ['ope', 'Operaciones', 'Sigue planos, montaje y logística.', 'Semanal'],
  ['cal', 'Calidad', 'Verifica criterios antes de cada cierre.', 'Al recibir documentos'],
  ['ana', 'Analítica', 'Consolida indicadores y desviaciones.', 'Diaria y semanal'],
]
const ALL = ['monitor', 'cronograma', 'seguimiento', 'notificaciones', 'pendientes', 'documentos', 'marketing', 'comercial', 'presupuestos', 'indicadores', 'reportes', 'asistente', 'agentes', 'configuracion']
export const ROLES = {
  ger: { l: 'Gerencia', home: 'monitor', nav: ALL.filter((k) => !['pendientes', 'documentos', 'configuracion'].includes(k)), d: 'Ve el estado de ambas ferias, los indicadores y los informes. Solo consulta.' },
  coo: { l: 'Coordinación', home: 'monitor', nav: ALL.filter((k) => k !== 'configuracion'), d: 'Sigue ambas ferias, registra avances y aprueba entregables.' },
  res: { l: 'Responsable', home: 'pendientes', nav: ['cronograma', 'notificaciones', 'pendientes', 'documentos', 'asistente'], d: 'Ve sus actividades, registra avances y sube entregables.' },
  are: { l: 'Área', home: 'marketing', nav: ['cronograma', 'notificaciones', 'pendientes', 'documentos', 'marketing', 'indicadores', 'reportes', 'asistente'], d: 'Sigue y actualiza las actividades de su área.' },
  adm: { l: 'Administración', home: 'monitor', nav: ALL, d: 'Acceso completo, con usuarios, horarios y auditoría.' },
}
export const USERS = [
  { id: 'ger', name: 'Gerencia General', role: 'ger' },
  { id: 'coo', name: 'Coordinación de ferias', role: 'coo' },
  { id: 'iba', name: 'Ibarra', role: 'res', per: 'Ibarra' },
  { id: 'tur', name: 'Turin', role: 'res', per: 'Turin' },
  { id: 'ter', name: 'Teresa', role: 'res', per: 'Teresa' },
  { id: 'mkt', name: 'Marketing', role: 'are', per: 'Marketing', area: 'Marketing' },
  { id: 'adm', name: 'Administrador', role: 'adm' },
]
