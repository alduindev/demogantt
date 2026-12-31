import { useState } from 'react'
import { Mail } from 'lucide-react'
import { S, act, me, myAlerts, project, readAlert, readAll } from '../lib/engine.js'
import { fd, fdy } from '../lib/dates.js'
import { Chip, Empty, Modal, Page, Panel, Pick, Tabs, useUI } from '../ui/kit.jsx'

const TYPES = { asg: 'Asignación', chg: 'Cambio de fechas', ask: 'Avance solicitado', inc: 'Incidencia', del: 'Entregable presentado', ok: 'Entregable aprobado', obs: 'Entregable observado', done: 'Actividad completada', dep: 'Dependencia', com: 'Comentario', ext: 'Ampliación de plazo', soon: 'Próximo a vencer', late: 'Vencida', idle: 'Sin avances', ai: 'Riesgo detectado por el asistente' }
const LEVEL = [['Informativa', 'pend'], ['Atención', 'risk'], ['Importante', 'risk'], ['Crítica', 'late']]

export default function Alertas() {
  const { open, go } = useUI(), u = me(), L = myAlerts(), isNew = (n) => !n.read.includes(u.id)
  const [tab, setTab] = useState(L.some(isNew) ? 'new' : 'all'), [type, setType] = useState(''), [n, setN] = useState(25), [mail, setMail] = useState(null)
  const F = L.filter((x) => (tab === 'all' || (tab === 'new' ? isNew(x) : x.level >= 2)) && (!type || x.type === type)), days = [...new Set(F.slice(0, n).map((x) => x.d))]
  return (
    <Page title="Alertas" sub={u.role === 'sup' ? 'Todas las alertas que genera la plataforma.' : 'Avisos de tus actividades y de las que supervisas.'} actions={<>{u.role === 'sup' && <button className="btn" onClick={() => go('admin?reglas')}>Cambiar reglas</button>}<button className="btn" disabled={!L.some(isNew)} onClick={readAll}>Marcar todas como leídas</button></>}>
      <div className="flex flex-wrap gap-2"><Tabs label="Filtro" value={tab} onChange={setTab} items={[['new', 'Sin leer', L.filter(isNew).length], ['imp', 'Importantes', L.filter((x) => x.level >= 2).length], ['all', 'Todas', L.length]]} /><Pick aria-label="Tipo de alerta" value={type} onChange={(e) => setType(e.target.value)} items={[['', 'Todos los tipos'], ...Object.entries(TYPES).filter(([k]) => L.some((x) => x.type === k))]} /></div>
      <Panel>{F.length ? days.map((d) => (
        <section key={d} className="mb-4"><h2 className="border-b border-line pb-1.5 text-sm font-semibold text-mute">{d === S.day ? 'Hoy' : fdy(d)}</h2>
          <ul className="divide-y divide-line">{F.slice(0, n).filter((x) => x.d === d).map((x) => {
            const a = act(x.act)
            return (
              <li key={x.id} className="flex items-start gap-2 py-3">
                <button className="grid min-w-0 flex-1 gap-1 rounded-md text-left hover:bg-bg sm:px-2" onClick={() => { readAlert(x); open(a.id) }}>
                  <span className="flex flex-wrap items-center gap-2"><Chip s={x.type === 'ok' || x.type === 'done' ? 'done' : LEVEL[x.level][1]}>{TYPES[x.type]}</Chip>{x.level === 3 && <Chip s="late">Crítica</Chip>}{isNew(x) && <span className="text-sm font-semibold text-accent">Sin leer</span>}</span>
                  <span className={isNew(x) ? 'font-semibold' : 'font-medium'}>{a.name}</span><span>{x.why}</span>
                  <span className="text-sm text-mute">{project(a.p).name}. {a.own.join(', ') || 'Sin asignar'}, avance {x.prog}%{a.en ? `, vence el ${fd(a.en)}` : ''}</span>
                </button>
                {S.rules.email && x.level > 0 && <button className="btn min-h-9 px-2.5" aria-label="Ver correo simulado" title="Ver correo simulado" onClick={() => setMail(x)}><Mail size={16} /></button>}
              </li>
            )
          })}</ul></section>
      )) : <Empty>{tab === 'new' ? 'No tienes alertas sin leer.' : 'No hay alertas con este filtro.'}</Empty>}
        {F.length > n && <button className="btn" onClick={() => setN(n + 50)}>Ver más</button>}
      </Panel>
      {mail && <Email x={mail} onClose={() => setMail(null)} />}
    </Page>
  )
}
function Email({ x, onClose }) {
  const { open } = useUI(), a = act(x.act), to = x.to.map((n) => { const u = S.users.find((v) => v.name === n); return u?.mail ? `${n} <${u.mail}>` : n }).join(', ')
  const link = `${location.origin === 'null' ? '' : location.origin}${location.pathname}#act?${a.id}`
  return (
    <Modal title="Correo simulado" onClose={onClose}>{(close) => (
      <div className="grid gap-4"><p className="text-sm text-mute">Así se vería el aviso. En esta etapa no se envía ningún correo.</p>
        <dl className="grid grid-cols-[70px_minmax(0,1fr)] gap-x-3 gap-y-1 border-b border-line pb-3 text-sm"><dt className="text-mute">Para</dt><dd>{to}</dd><dt className="text-mute">Asunto</dt><dd className="font-semibold">{TYPES[x.type]}: {a.name}</dd></dl>
        <p>{x.why}</p>
        <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-1">{[['Proyecto', project(a.p).name], ['Actividad', a.name], ['Responsable', a.own.join(', ') || 'Sin asignar'], ['Avance', `${x.prog}%`], ['Vence', fdy(a.en)]].map(([l, v]) => <div key={l} className="contents"><dt className="text-mute">{l}</dt><dd>{v}</dd></div>)}</dl>
        <p className="text-sm break-all"><button className="font-medium text-accent underline underline-offset-2" onClick={() => { close(); open(a.id) }}>{link}</button></p>
      </div>
    )}</Modal>
  )
}
