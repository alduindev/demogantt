import { useState } from 'react'
import { Plus } from 'lucide-react'
import { PERMS, ROLES } from '../lib/model.js'
import { S, reset, saveArea, saveUser, setPerm, setRules } from '../lib/engine.js'
import { fdy } from '../lib/dates.js'
import { writeXlsx } from '../lib/xlsx.js'
import { Empty, Field, Modal, Multi, Page, Panel, Pick, Tabs, XLSX, download, useUI } from '../ui/kit.jsx'

const TABS = [['usuarios', 'Usuarios'], ['permisos', 'Permisos'], ['areas', 'Áreas'], ['reglas', 'Reglas de seguimiento'], ['auditoria', 'Auditoría'], ['demo', 'Demostración']]
const saved = (m) => /guardados/.test(m)

export default function Admin({ arg }) {
  const [tab, setTab] = useState(TABS.some(([k]) => k === arg) ? arg : 'usuarios'), View = { usuarios: Users, permisos: Perms, areas: Areas, reglas: Rules, auditoria: Audit, demo: Demo }[tab]
  return <Page title="Administración" sub="Usuarios, permisos, áreas y reglas de la plataforma."><Tabs label="Secciones" value={tab} onChange={setTab} items={TABS} /><View /></Page>
}
function Users() {
  const [form, setForm] = useState(null)
  return (
    <Panel title="Usuarios" action={<button className="btn btn-main" onClick={() => setForm({})}><Plus size={16} /> Nuevo usuario</button>}>
      <div className="overflow-x-auto"><table className="w-full text-left"><thead className="text-sm text-mute"><tr>{['Nombre', 'Perfil', 'Área', 'Proyectos', 'Actividades', ''].map((h) => <th key={h} className="border-b border-line px-2 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{S.users.map((u) => <tr key={u.id} className={`border-b border-line/60 ${u.on ? '' : 'text-mute'}`}><td className="px-2 py-2.5"><b className="font-semibold">{u.name}</b>{!u.on && ' (inactivo)'}<span className="block text-sm text-mute">{u.mail || 'Sin correo'}</span></td><td className="px-2">{ROLES[u.role].l}</td><td className="px-2">{u.area || 'Todas'}</td><td className="px-2">{u.pr === 'all' ? 'Todos' : u.pr.map((i) => S.projects.find((p) => p.id === i)?.name).join(', ') || 'Ninguno'}</td><td className="px-2 tabular-nums">{S.acts.filter((a) => a.own.includes(u.name)).length}</td><td className="px-2 text-right"><button className="btn min-h-9" onClick={() => setForm(u)}>Editar</button></td></tr>)}</tbody></table></div>
      {form && <UserForm u={form} onClose={() => setForm(null)} />}
    </Panel>
  )
}
function UserForm({ u, onClose }) {
  const { toast } = useUI(), [err, setErr] = useState(''), [f, setF] = useState({ name: u.name || '', mail: u.mail || '', role: u.role || 'res', area: u.area || '', on: u.on ?? true, pr: u.pr || 'all' })
  const set = (p) => setF({ ...f, ...p })
  return (
    <Modal title={u.id ? 'Editar usuario' : 'Nuevo usuario'} onClose={onClose}>{(close) => (
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const m = saveUser(u.id, f); if (!saved(m)) return setErr(m); toast(m); close() }}>
        <Field label="Nombre"><input autoFocus className="field font-normal" value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field><Field label="Correo"><input type="email" className="field font-normal" value={f.mail} onChange={(e) => set({ mail: e.target.value })} /></Field>
        <Field label="Perfil" hint={ROLES[f.role].d}><Pick value={f.role} onChange={(e) => set({ role: e.target.value })} items={Object.entries(ROLES).map(([k, r]) => [k, r.l])} /></Field>
        <Field label="Área" hint="Una jefatura con área aprueba solo lo de su área."><Pick value={f.area} onChange={(e) => set({ area: e.target.value })} items={[['', 'Todas'], ...S.areas.map((x) => x.name)]} /></Field>
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" className="switch" role="switch" checked={f.pr === 'all'} onChange={(e) => set({ pr: e.target.checked ? 'all' : [] })} />Puede entrar a todos los proyectos</label>
        {f.pr !== 'all' && <div className="sm:col-span-2"><Multi label="proyectos" value={f.pr} onChange={(pr) => set({ pr })} empty="Elige los proyectos" items={S.projects.map((p) => [p.id, p.name])} /></div>}
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" className="switch" role="switch" checked={f.on} onChange={(e) => set({ on: e.target.checked })} />Usuario activo</label>
        {err && <p role="alert" className="font-medium text-late sm:col-span-2">{err}</p>}
        <div className="flex gap-2 sm:col-span-2"><button className="btn btn-main">{u.id ? 'Guardar cambios' : 'Crear usuario'}</button><button type="button" className="btn" onClick={close}>Cancelar</button></div>
      </form>
    )}</Modal>
  )
}
function Perms() {
  const { toast } = useUI(), R = Object.keys(ROLES)
  return (
    <Panel title="Qué puede hacer cada perfil"><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr><th className="min-w-56 border-b border-line py-2 font-semibold">Permiso</th>{R.map((r) => <th key={r} className="border-b border-line px-2 py-2 text-center text-sm font-semibold">{ROLES[r].l}</th>)}</tr></thead>
      <tbody>{Object.entries(PERMS).map(([p, l]) => <tr key={p} className="border-b border-line/60"><td className="py-2">{l}</td>{R.map((r) => <td key={r} className="text-center"><input type="checkbox" className="switch align-middle" role="switch" aria-label={`${l}, ${ROLES[r].l}`} disabled={r === 'sup'} checked={S.perms[r][p]} onChange={(e) => toast(setPerm(r, p, e.target.checked))} /></td>)}</tr>)}</tbody></table></div>
      <p className="mt-3 text-sm text-mute">Los cambios se aplican al instante. El superadministrador conserva todos los permisos.</p></Panel>
  )
}
function Areas() {
  const { toast } = useUI(), [f, setF] = useState(null), bosses = S.users.filter((u) => u.on && u.role === 'ger').map((u) => u.name)
  return (
    <Panel title="Áreas" action={<button className="btn btn-main" onClick={() => setF({ old: null, name: '', boss: bosses[0] || '' })}><Plus size={16} /> Nueva área</button>}>
      <ul className="divide-y divide-line">{S.areas.map((x) => <li key={x.name} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1"><b className="font-semibold">{x.name}</b><p className="text-sm text-mute">Jefatura: {x.boss || 'por definir'}. {S.acts.filter((a) => a.area === x.name).length} actividades</p></div><button className="btn min-h-9" onClick={() => setF({ old: x.name, ...x })}>Editar</button></li>)}</ul>
      {f && <Modal title={f.old ? 'Editar área' : 'Nueva área'} onClose={() => setF(null)}>{(close) => <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const m = saveArea(f.old, f.name, f.boss); toast(m); if (saved(m)) close() }}><Field label="Nombre"><input autoFocus className="field font-normal" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Jefatura a la que se escala"><Pick value={f.boss} onChange={(e) => setF({ ...f, boss: e.target.value })} items={[['', 'Por definir'], ...bosses]} /></Field><div className="flex gap-2"><button className="btn btn-main">Guardar área</button><button type="button" className="btn" onClick={close}>Cancelar</button></div></form>}</Modal>}
    </Panel>
  )
}
function Rules() {
  const { toast } = useUI(), [f, setF] = useState(() => structuredClone(S.rules)), num = (k, l, h, max = 60) => <Field label={l} hint={h}><input type="number" min="1" max={max} className="field w-28 font-normal" value={f[k]} onChange={(e) => setF({ ...f, [k]: Math.max(1, Math.min(max, +e.target.value || 1)) })} /></Field>
  const list = (k, l, i) => <Field key={l} label={l}><input type="number" min="1" max="90" className="field w-28 font-normal" value={f[k][i]} onChange={(e) => setF({ ...f, [k]: f[k].map((x, j) => (j === i ? Math.max(1, Math.min(90, +e.target.value || 1)) : x)) })} /></Field>
  return (
    <Panel title="Cuándo avisa la plataforma"><form className="grid max-w-[820px] gap-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); toast(setRules(f)) }}>
      {num('lead', 'Días finales sin entregable', 'Si faltan estos días o menos y no se presentó el entregable, pasa a “En riesgo”.')}{num('risk', 'Puntos de desvío para “En riesgo”', 'Diferencia entre el avance esperado y el real.', 100)}
      <fieldset className="grid gap-2 sm:col-span-2"><legend className="mb-1 text-sm font-medium">Avisos al responsable, en días antes del fin</legend><div className="flex flex-wrap gap-4">{['Primer aviso', 'Segundo aviso', 'Último aviso'].map((l, i) => list('pre', l, i))}</div><p className="text-sm text-mute">También se avisa el día de inicio y, junto con el suplente, el día del vencimiento.</p></fieldset>
      <fieldset className="grid gap-2 sm:col-span-2"><legend className="mb-1 text-sm font-medium">Escalamiento, en días de atraso</legend><div className="flex flex-wrap items-end gap-4">{['Encargado de la feria', 'Gerencia'].map((l, i) => list('esc', l, i))}{num('high', 'Gerencia, si la prioridad es alta')}</div></fieldset>
      {num('idle', 'Días sin avances', 'Después se avisa al responsable; si continúa, al supervisor.')}{num('slack', 'Días de holgura para “Crítica”', 'Con esta holgura o menos, un atraso afecta a otras actividades o al evento.')}
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="switch" role="switch" checked={f.email} onChange={(e) => setF({ ...f, email: e.target.checked })} />Un correo diario por persona (simulado)</label>
      <Field label="Hora del correo diario"><input type="time" className="field w-32 font-normal" value={f.morning} onChange={(e) => setF({ ...f, morning: e.target.value })} /></Field>
      <button className="btn btn-main justify-self-start">Guardar reglas</button>
    </form></Panel>
  )
}
function Audit() {
  const [who, setWho] = useState(''), [n, setN] = useState(40), L = S.audit.filter((x) => !who || x.user === who)
  return (
    <Panel title="Registro de acciones" action={<div className="flex flex-wrap gap-2"><Pick aria-label="Usuario" ph="Todos los usuarios" value={who} onChange={(e) => setWho(e.target.value)} items={[['', 'Todos los usuarios'], ...new Set(S.audit.map((x) => x.user))]} /><button className="btn" disabled={!L.length} onClick={() => download(writeXlsx([{ name: 'Auditoría', head: ['Fecha', 'Usuario', 'Acción'], rows: L.map((x) => [x.d, x.user, x.txt]) }]), `Auditoria_${S.day}.xlsx`, XLSX)}>Descargar Excel</button></div>}>
      {L.length ? <ul className="divide-y divide-line">{L.slice(0, n).map((x, i) => <li key={i} className="py-2.5">{x.txt}<span className="block text-sm text-mute">{x.user}, {fdy(x.d)}</span></li>)}</ul> : <Empty>Sin acciones registradas.</Empty>}{L.length > n && <button className="btn mt-2" onClick={() => setN(n + 100)}>Ver más</button>}
    </Panel>
  )
}
function Demo() {
  const { confirm, toast } = useUI()
  return <Panel title="Datos de demostración"><p className="max-w-[70ch]">Todo se guarda solo en este navegador. Al reiniciar se pierde lo que hayas creado, importado o aprobado.</p><div className="mt-4 grid gap-4 sm:grid-cols-2">{[[false, 'Empezar en 0', 'El plan de Tecnosalud cargado y nada hecho. Se llena al simular.', 'La demostración empieza en 0.'], [true, 'Cargar ejemplo avanzado', 'Abre el 25 de agosto de 2027, con trabajo en cada etapa y para cada perfil.', 'Ejemplo avanzado cargado.']].map(([ahead, l, d, ok]) => <div key={l}><button className="btn" onClick={() => confirm('Se borrarán todos tus cambios en este navegador. No se puede deshacer.', l, () => { reset(ahead); toast(ok) })}>{l}</button><p className="mt-2 text-sm text-mute">{d}</p></div>)}</div></Panel>
}
