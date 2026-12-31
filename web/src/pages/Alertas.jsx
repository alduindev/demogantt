import { useState } from 'react'
import { Mail } from 'lucide-react'
import { S, act, canSee, me, myAlerts, project, readAlert, readAll } from '../lib/engine.js'
import { advice, attention, kpis, riskLevel } from '../lib/analysis.js'
import { brief } from '../lib/assistant.js'
import { fd, fdl, fdy } from '../lib/dates.js'
import { Chip, Empty, Modal, Page, Panel, Pick, Tabs, useUI } from '../ui/kit.jsx'
import { Kpis } from '../ui/charts.jsx'

const TYPES = { start: 'Empieza hoy', asg: 'Asignación', chg: 'Cambio de fechas', ask: 'Avance solicitado', inc: 'Incidencia', del: 'Entregable presentado', ok: 'Entregable aprobado', obs: 'Entregable observado', done: 'Actividad cumplida', dep: 'Dependencia', com: 'Comentario', ext: 'Ampliación de plazo', soon: 'Por vencer', late: 'Vencida', idle: 'Sin avances', ai: 'Riesgo detectado por el asistente' }
const LEVEL = [['Informativa', 'pend'], ['Atención', 'risk'], ['Importante', 'risk'], ['Crítica', 'late']]

export default function Alertas() {
  const { open, go } = useUI(), u = me(), L = myAlerts(), isNew = (n) => !n.read.includes(u.id)
  const [tab, setTab] = useState(L.some(isNew) ? 'new' : 'all'), [type, setType] = useState(''), [n, setN] = useState(25), [mail, setMail] = useState(false)
  const F = L.filter((x) => (tab === 'all' || (tab === 'new' ? isNew(x) : x.level >= 2)) && (!type || x.type === type)), days = [...new Set(F.slice(0, n).map((x) => x.d))]
  return (
    <Page title="Alertas" sub={u.role === 'sup' ? 'Todas las alertas que genera la plataforma.' : 'Avisos de tus actividades y de las que supervisas.'} actions={<>{S.rules.email && <button className="btn" onClick={() => setMail(true)}><Mail size={16} /> Ver correo del día</button>}{u.role === 'sup' && <button className="btn" onClick={() => go('admin?reglas')}>Cambiar reglas</button>}<button className="btn" disabled={!L.some(isNew)} onClick={readAll}>Marcar todas como leídas</button></>}>
      <div className="flex flex-wrap gap-2"><Tabs label="Filtro" value={tab} onChange={setTab} items={[['new', 'Sin leer', L.filter(isNew).length], ['imp', 'Importantes', L.filter((x) => x.level >= 2).length], ['all', 'Todas', L.length]]} /><Pick aria-label="Tipo de alerta" ph="Tipo de alerta" value={type} onChange={(e) => setType(e.target.value)} items={[['', 'Todos los tipos'], ...Object.entries(TYPES).filter(([k]) => L.some((x) => x.type === k))]} /></div>
      <Panel>{F.length ? days.map((d) => (
        <section key={d} className="mb-4"><h2 className="border-b border-line pb-1.5 text-sm font-semibold text-mute">{d === S.day ? 'Hoy' : fdy(d)}</h2>
          <ul className="divide-y divide-line">{F.slice(0, n).filter((x) => x.d === d).map((x) => {
            const a = act(x.act)
            return (
              <li key={x.id} className="flex items-start gap-2 py-3">
                <button className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1 rounded-md text-left wrap-anywhere hover:bg-bg sm:px-2" onClick={() => { readAlert(x); open(a.id) }}>
                  <span className="flex flex-wrap items-center gap-2"><Chip s={x.type === 'ok' || x.type === 'done' ? 'done' : LEVEL[x.level][1]}>{TYPES[x.type]}</Chip>{x.level === 3 && <Chip s="late">Crítica</Chip>}{isNew(x) && <span className="text-sm font-semibold text-accent">Sin leer</span>}</span>
                  <span className={isNew(x) ? 'font-semibold' : 'font-medium'}>{a.name}</span><span>{x.why}</span>
                  <span className="text-sm text-mute">{project(a.p).name}. {a.own.join(', ') || 'Sin asignar'}, avance {x.prog}%{a.en ? `, vence el ${fd(a.en)}` : ''}</span>
                </button>
              </li>
            )
          })}</ul></section>
      )) : <Empty>{tab === 'new' ? 'No tienes alertas sin leer.' : 'No hay alertas con este filtro.'}</Empty>}
        {F.length > n && <button className="btn" onClick={() => setN(n + 50)}>Ver más</button>}
      </Panel>
      {mail && <Email onClose={() => setMail(false)} />}
    </Page>
  )
}
/** Un solo correo por persona con todas sus alertas del día. Los lunes, el resumen ejecutivo para quienes dirigen. */
function Email({ onClose }) {
  const { open } = useUI(), u = me(), all = S.users.filter((x) => x.on && x.role !== 'sup'), [name, setName] = useState(u.role === 'sup' ? all.find((x) => S.alerts.some((n) => n.d === S.day && n.to.includes(x.name)))?.name || all[0].name : u.name)
  const to = S.users.find((x) => x.name === name), lead = to.role !== 'res', [kind, setKind] = useState('day'), week = kind === 'week' && lead
  const mine = S.acts.filter((a) => canSee(a, to) && (S.cur ? a.p === S.cur : !project(a.p).off)), L = S.alerts.filter((n) => n.d === S.day && n.to.includes(name) && mine.some((a) => a.id === n.act)).sort((a, b) => b.level - a.level)
  const Li = ({ id, children }) => <li className="py-2.5"><button className="link" onClick={() => open(id)}>{act(id).name}</button><span className="block text-sm wrap-anywhere">{children}</span></li>
  return (
    <Modal wide title="Correo simulado" onClose={onClose}>
      <div className="grid gap-4"><p className="text-sm text-mute">Así se vería a las {S.rules.morning}. En esta etapa no se envía ningún correo.</p>
        <div className="flex flex-wrap items-center gap-2">{u.role === 'sup' && <Pick aria-label="Destinatario" value={name} onChange={(e) => setName(e.target.value)} items={all.map((x) => x.name)} />}{lead && <Tabs label="Tipo de correo" value={kind} onChange={setKind} items={[['day', 'Diario'], ['week', 'Resumen de los lunes']]} />}</div>
        <dl className="grid grid-cols-[70px_minmax(0,1fr)] gap-x-3 gap-y-1 border-b border-line pb-3 text-sm"><dt className="text-mute">Para</dt><dd className="break-words">{name}{to.mail ? ` <${to.mail}>` : ''}</dd><dt className="text-mute">Asunto</dt><dd className="font-semibold">{week ? `Resumen ejecutivo, ${fdy(S.day)}` : `Tus alertas del ${fdl(S.day)}`}</dd></dl>
        {week ? <Weekly L={mine} Li={Li} /> : L.length ? <ul className="divide-y divide-line">{L.map((n) => <Li key={n.id} id={n.act}><b className="font-semibold">{TYPES[n.type]}.</b> {n.why}</Li>)}</ul> : <Empty>Hoy no tiene alertas, así que no recibiría correo.</Empty>}
      </div>
    </Modal>
  )
}
function Weekly({ L, Li }) {
  if (!L.length) return <Empty>No hay actividades que resumir.</Empty>
  const r = riskLevel(L), top = attention(L).slice(0, 3), tip = advice(L)[0]
  return (
    <>
      <p className="flex flex-wrap items-center gap-2">Semáforo general <Chip s={r.s}>{{ done: 'Verde', risk: 'Ámbar', late: 'Rojo' }[r.s]}</Chip></p>
      <p>{brief(L)}</p>
      <Kpis rows={kpis(L)} />
      {top.length > 0 && <div><h3 className="font-semibold">Puntos críticos</h3><ul className="divide-y divide-line">{top.map((a) => <Li key={a.id} id={a.id}>{a.own.join(', ') || 'Sin asignar'}, {a.en < S.day ? 'venció' : 'vence'} el {fd(a.en)}</Li>)}</ul></div>}
      {tip && <p><b className="font-semibold">Acción sugerida:</b> {tip.t}</p>}
    </>
  )
}
