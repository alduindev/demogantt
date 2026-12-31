// Catálogos y datos iniciales. Las actividades salen del Gantt de Tecnosalud (data/actividades.json).
import raw from '../../../data/actividades.json' with { type: 'json' }

export const START = '2026-12-01', OPEN = '2027-08-25' // primer día del Gantt y día en que abre la demostración
export const nrm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

export const STATUS = {
  late: 'Vencida', risk: 'En riesgo', obs: 'Observada', rev: 'En revisión',
  pro: 'En curso', pend: 'Pendiente', nodate: 'Sin datos', done: 'Cumplida',
}
export const DSTATUS = { rev: 'En revisión', ok: 'Aprobado', obs: 'Observado', rej: 'Rechazado' }
export const DTONE = { rev: 'rev', ok: 'done', obs: 'obs', rej: 'late' }
export const PRIO = { baja: 'Baja', media: 'Media', alta: 'Alta', critica: 'Crítica' }
export const MODES = { dig: 'Digital', fis: 'Físico o impreso', mix: 'Mixto', def: 'Por definir' }
export const FORMATS = {
  dig: ['Excel', 'Word', 'PowerPoint', 'PDF', 'AutoCAD', 'Canva', 'Imagen o video', 'Enlace externo', 'Otro formato'],
  fis: ['Documento impreso', 'Plano', 'Material publicitario', 'Informe físico', 'Otro material'],
}
export const formatsOf = (mode) => ['Por definir', ...(mode === 'fis' ? FORMATS.fis : mode === 'mix' ? [...FORMATS.dig, ...FORMATS.fis] : FORMATS.dig)]
export const EXT = { Excel: 'xlsx', Word: 'docx', PowerPoint: 'pptx', AutoCAD: 'dwg', Canva: 'png', 'Imagen o video': 'jpg' }

export const ROLES = {
  sup: { l: 'Superadministrador', d: 'Administra usuarios, permisos, proyectos y reglas de seguimiento.' },
  ger: { l: 'Gerencia y jefaturas', d: 'Supervisa el avance y aprueba, observa o rechaza entregables.' },
  coo: { l: 'Coordinador de proyecto', d: 'Gestiona el cronograma, asigna responsables y pide avances.' },
  res: { l: 'Responsable de actividad', d: 'Registra avances, sube entregables y reporta bloqueos.' },
  vis: { l: 'Visualizador', d: 'Consulta información y reportes, sin modificar registros.' },
}
export const PERMS = {
  all: 'Ver todas las actividades', conf: 'Ver información confidencial', projects: 'Crear y editar proyectos', acts: 'Crear y editar actividades', assign: 'Asignar responsables y supervisores',
  own: 'Registrar avances de sus actividades', any: 'Registrar avances de cualquier actividad', approve: 'Aprobar, observar o rechazar entregables', extend: 'Decidir ampliaciones de plazo', ask: 'Solicitar actualizaciones', reports: 'Ver y exportar reportes', admin: 'Administrar la plataforma',
}
const allow = (...k) => Object.fromEntries(Object.keys(PERMS).map((p) => [p, k.includes(p)]))
export const basePerms = () => ({
  sup: allow(...Object.keys(PERMS)), ger: allow('all', 'conf', 'approve', 'extend', 'ask', 'reports'),
  coo: allow('all', 'conf', 'projects', 'acts', 'assign', 'own', 'extend', 'ask', 'reports'), res: allow('own'), vis: allow('all', 'reports'),
})
/** Reglas del plan de trabajo del agente. pre: avisos previos; esc: días de atraso para avisar al encargado y a Gerencia; high: a Gerencia si la prioridad es alta. */
export const baseRules = () => ({ lead: 7, pre: [7, 3, 1], idle: 7, risk: 20, slack: 3, esc: [1, 3], high: 1, email: true, morning: '08:30' })

/** Área a la que pertenece cada frente del Gantt. */
const FRONTS = {
  Planeamiento: ['Planeamiento', 'Funciones Administrativas'], Documentaria: ['Documentaria'], Comercial: ['Comercial', 'Expositores', 'Ruedas de negocios'],
  Marketing: ['Marketing', 'Visitantes', 'Conferencias y actividades'], Operaciones: ['Operaciones', 'Montaje', 'Inauguración', 'Durante la feria', 'Cierre', 'Post feria'], Tecnología: ['Tecnología', 'Web y Plataformas'],
}
export const areaOf = (sec, areas = Object.keys(FRONTS)) => {
  const s = nrm(sec)
  return areas.find((a) => nrm(a) === s) || Object.keys(FRONTS).find((k) => FRONTS[k].some((x) => nrm(x) === s)) || 'Operaciones'
}
const cap = (s) => s[0].toUpperCase() + s.slice(1)
/** "Ibarra , marketing y Plataformas" → ['Ibarra', 'Marketing', 'Plataformas'] */
export const people = (s) => [...new Set(String(s || '').split(/,|;|\/| y /).map((x) => x.trim()).filter((x) => x && !/^sin asignar$/i.test(x)).map((x) => (/^equipo/i.test(x) ? 'Equipo Ferias' : cap(x))))]

/** Entregable sugerido por el nombre de la actividad; se confirma o cambia en la plataforma. */
export function suggestReq(name) {
  const n = nrm(name)
  const [mode, fmt] = /plano|distribucion/.test(n) ? ['dig', 'AutoCAD'] : /presupuest|costo|cotiza|base de datos|lista|indicador|liquidac|pago|factura/.test(n) ? ['dig', 'Excel']
    : /impres|senaletica|credencial|material (comercial|publicitario)|banner/.test(n) ? ['mix', 'Material publicitario'] : /brochure|infograf|diseno|arte|pieza|grafic|redes/.test(n) ? ['dig', 'Canva']
      : /presentac|congreso|tematica|charla|conferencia/.test(n) ? ['dig', 'PowerPoint'] : /contrato|carta|solicitud|reglamento|manual|brief|ficha|declaracion|cargo/.test(n) ? ['dig', 'Word'] : ['def', 'Por definir']
  return { id: 1, name: fmt === 'Por definir' ? 'Entregable de la actividad' : `Entregable en ${fmt}`, mode, fmt }
}
/** Trata montos y costos: se propone como confidencial. */
export const suggestConf = (name) => /presupuest|costo|liquidac/.test(nrm(name))
/** Dependencias propuestas: el Excel no las trae. [actividad previa, actividades que habilita] */
const DEPS = [
  [/^elaborar plano comercial/, /brochure|infograf|estructura web venta/], [/recopilar cotizaciones/, /^elaborar presupuesto/], [/^elaborar presupuesto/, /costos comercia|ficha de participac/],
  [/definir fechas y horarios/, /manual del expositor|reglamento del evento/], [/^brief de feria/, /formulario de brief/], [/^plan comercial/, /material comercial|gestion comercial/], [/elaborar cronograma general/, /plan comercial|plan de marketing/],
  [/^enviar estructura de congreso/, /^confirmar ponentes/], [/^confirmar ponentes/, /^recepcion de materiales de ponentes/], [/^preparar lista de invitados/, /^envio de cartas/], [/^envio de cartas/, /^confirmacion$/],
  [/^confirmacion$/, /^coordinar inauguracion/], [/^elaborar plano del evento|^disenar distribucion del recinto|^permisos de licencias/, /^instalar estructuras/], [/^instalar estructuras/, /^instalar equipos audiovisuales|^instalar senaletica/],
  [/^instalar equipos audiovisuales|^verificar (iluminacion|internet)/, /^realizar inspeccion final/], [/^solicitud de inspeccion tecnica/, /^certificado de itse/], [/^requerimiento de stand/, /^confirmar montaje/], [/^registrar indicadores|^cierre con proveedores/, /^elaborar informe de resultados/],
]
export const PROJECT = { id: 1, name: 'Tecnosalud 2027', desc: 'Feria de salud de la Cámara de Comercio de Lima, del 18 al 20 de noviembre de 2027.', st: START, en: '2027-12-01', event: '2027-11-18', coord: 'Coordinación de ferias', off: false }
/** Supervisor de los datos iniciales. Para actividades nuevas, defaultSup en engine.js. */
const supervisorOf = (area) => (area === 'Marketing' ? 'Jefatura de Marketing' : 'Coordinación de ferias')

export function baseActs() {
  const A = raw.acts.filter((a) => a[0] === 'tec').map(([, s, code, name, own, st, en, av, bl], i) => {
    const sec = raw.secs[s], area = areaOf(sec), n = nrm(name)
    return {
      id: i + 1, p: 1, up: null, code, sec, area, name: name.replace(/^-\s*/, ''), desc: '', own: people(own), sub: '', sup: supervisorOf(area), prio: /contrato|recinto|permiso|licencia|defensa civil|presupuesto$/.test(n) ? 'alta' : 'media',
      st, en, bl, prog: Math.round((av || 0) * 100), req: [], out: [suggestReq(name)], conf: suggestConf(name), done: '', upd: '',
    }
  })
  for (const [a, b] of DEPS) for (const x of A) if (a.test(nrm(x.name))) for (const y of A) if (y !== x && b.test(nrm(y.name)) && !x.req.includes(y.id)) y.req.push(x.id)
  return A
}
export function baseUsers(acts) {
  const mail = (n) => `${nrm(n).replace(/[^a-z0-9]+/g, '.').replace(/\.$/, '')}@ejemplo.com`
  const U = [['Administrador', 'sup'], ['Gerencia General', 'ger'], ['Jefatura de Marketing', 'ger', 'Marketing'], ['Coordinación de ferias', 'coo'], ['Directorio', 'vis']]
  const load = {}
  acts.forEach((a) => a.own.forEach((o) => (load[o] = (load[o] || 0) + 1)))
  Object.keys(load).sort((a, b) => load[b] - load[a]).forEach((n) => U.push([n, 'res']))
  return U.map(([name, role, area = ''], i) => ({ id: i + 1, name, role, area, mail: mail(name), on: true, pr: 'all' }))
}
export const baseAreas = () => Object.keys(FRONTS).map((name) => ({ name, boss: name === 'Marketing' ? 'Jefatura de Marketing' : 'Gerencia General' }))
/** Tipos de alerta y el color de cada una. */
export const ALERTS = { start: 'Empieza hoy', asg: 'Asignación', chg: 'Cambio de fechas', ask: 'Avance solicitado', inc: 'Incidencia', del: 'Entregable presentado', ok: 'Entregable aprobado', obs: 'Entregable observado', done: 'Actividad cumplida', dep: 'Dependencia', com: 'Comentario', ext: 'Ampliación de plazo', soon: 'Por vencer', late: 'Vencida', idle: 'Sin avances', upd: 'Avance recibido', fix: 'Incidencia resuelta', ai: 'Riesgo detectado por el asistente' }
export const alertTone = (n) => ({ ok: 'done', fix: 'done', done: 'done', del: 'rev', late: 'late', obs: 'obs', inc: 'late', idle: 'risk', ai: 'risk', soon: 'risk', ext: 'risk', dep: 'risk' })[n.type] || 'accent'
