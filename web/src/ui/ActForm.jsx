import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { MODES, PRIO, formatsOf, suggestReq } from '../lib/model.js'
import { S, act, can, defaultSup, delsOf, kids, makesCycle, removeAct, saveAct, saveArea, saveUser } from '../lib/engine.js'
import { add, fdy } from '../lib/dates.js'
import { Choice, Field, Multi, Pick, useUI } from './kit.jsx'
import Steps, { Toggle } from './Steps.jsx'

/** Alta y edición de actividades y subactividades. */
export default function ActForm({ id, preset, onClose }) {
  const { toast, open, confirm } = useUI()
  const a = id && act(id), up = act(a?.up ?? preset?.up), first = S.areas[0].name
  const [f, setF] = useState(() => (a ? { ...Object.fromEntries(['name', 'desc', 'area', 'sec', 'own', 'sub', 'sup', 'prio', 'st', 'en', 'req', 'out', 'conf', 'up'].map((k) => [k, structuredClone(a[k])])) }
    : { name: '', desc: '', area: up?.area || first, sec: up?.sec || first, own: up?.own || [], sub: up?.sub || '', sup: up?.sup || defaultSup(first), prio: 'media', st: up?.st || '', en: up?.en || '', req: [], out: [{ ...suggestReq(''), id: 1 }], conf: up?.conf || false, up: up?.id || null, ...preset }))
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const setOut = (i, p) => set({ out: f.out.map((o, j) => (j === i ? { ...o, ...p } : o)) })
  const made = (m, v) => { toast(/guardados/.test(m) ? `Se creó “${v}”.` : m); return /guardados/.test(m) ? v : null }
  const newUser = (name) => made(saveUser(null, { name, mail: '', role: 'res', area: '', on: true, pr: 'all' }), name), newArea = (name) => made(saveArea(null, name, S.users.find((u) => u.on && u.role === 'ger' && !u.area)?.name || ''), name)
  const parent = a && kids(a).length > 0
  const others = S.acts.filter((x) => x.p === (a?.p ?? S.cur) && x.id !== id && x.id !== f.up && x.up !== id && (f.req.includes(x.id) || !makesCycle(id, [x.id]))).map((x) => [x.id, `${x.code} ${x.name}`])
  const secs = [...new Set(S.acts.filter((x) => x.area === f.area).map((x) => x.sec))]
  const nm = (L) => L.join(', '), plan = (d) => set({ st: f.st || S.day, en: add(f.st || S.day, d - 1) })
  const steps = [
    { t: 'La actividad', q: '¿Qué hay que hacer?', d: up ? `Será parte de “${up.name}”.` : 'Ponle un nombre que cualquiera del equipo entienda.', check: () => (f.name.trim() ? '' : 'Escribe el nombre de la actividad.'),
      sum: [['Nombre', f.name], ['Descripción', f.desc], ['Área', f.sec && f.sec !== f.area ? `${f.area}, ${f.sec}` : f.area], ['Confidencial', f.conf ? 'Sí' : 'No']], body: <>
        <Field label="Nombre"><input className="field font-normal" placeholder="Por ejemplo: Diseñar el plano de la feria" value={f.name} onChange={(e) => set({ name: e.target.value, ...(!a && f.out.length === 1 ? { out: [suggestReq(e.target.value)] } : {}) })} /></Field>
        <Field label="Descripción" hint="Opcional"><textarea rows="3" className="field-area font-normal" value={f.desc} onChange={(e) => set({ desc: e.target.value })} /></Field>
        <div className="grid gap-5 sm:grid-cols-2"><Field label="Área"><Pick create={can('admin') ? newArea : null} value={f.area} disabled={!!up} onChange={(e) => set({ area: e.target.value, sec: e.target.value, ...(a ? {} : { sup: defaultSup(e.target.value) }) })} items={S.areas.map((x) => x.name)} /></Field>
          <Field label="Frente" hint="Grupo de trabajo dentro del área"><input className="field font-normal" list="secs" value={f.sec} disabled={!!up} onChange={(e) => set({ sec: e.target.value })} /><datalist id="secs">{secs.map((s) => <option key={s} value={s} />)}</datalist></Field></div>
        <Toggle label="Información confidencial" hint="Solo la ven las personas autorizadas." checked={f.conf} onChange={(conf) => set({ conf })} />
      </> },
    { t: 'El equipo', q: '¿Quién se encarga?', d: can('assign') ? 'Puedes dejarlo sin asignar y completarlo después.' : 'Tu perfil puede ver al equipo, pero no cambiarlo.', sum: [['Responsables', nm(f.own)], ['Suplente', f.sub], ['Supervisor', f.sup]], body: <>
        <div className="grid content-start gap-1.5 text-sm font-medium">Responsables<Multi disabled={!can('assign')} label="Responsables" create={can('admin') ? newUser : null} value={f.own} onChange={(own) => set({ own })} empty="Sin asignar" items={S.users.filter((u) => u.on && u.role === 'res').map((u) => u.name)} /></div>
        <Field label="Suplente" hint="Recibe el aviso el día del vencimiento."><Pick create={can('admin') ? newUser : null} value={f.sub || ''} disabled={!can('assign')} onChange={(e) => set({ sub: e.target.value })} items={[['', 'Sin suplente'], ...S.users.filter((u) => u.on && u.role === 'res' && !f.own.includes(u.name)).map((u) => u.name)]} /></Field>
        <Field label="Supervisor" hint="Recibe las alertas si hay retraso."><Pick value={f.sup} disabled={!can('assign')} onChange={(e) => set({ sup: e.target.value })} items={[['', 'Sin supervisor'], ...S.users.filter((u) => u.on && ['ger', 'coo'].includes(u.role)).map((u) => u.name)]} /></Field>
      </> },
    { t: 'Las fechas', q: '¿Cuándo se hace?', d: parent ? 'Las fechas se calculan con sus subactividades.' : 'Si aún no las sabes, déjalas vacías.', check: () => (!!f.st !== !!f.en ? 'Completa las dos fechas o deja ambas vacías.' : f.st > f.en ? 'La fecha de fin no puede ser anterior al inicio.' : ''),
      sum: [['Fechas', f.st && f.en ? `${fdy(f.st)} a ${fdy(f.en)}` : ''], ['Prioridad', PRIO[f.prio]], ['Depende de', nm(f.req.map((r) => act(r)?.name))]], body: <>
        <div className="grid gap-5 sm:grid-cols-2"><Field label="Inicio"><input type="date" className="field font-normal" disabled={parent} value={f.st} onChange={(e) => set({ st: e.target.value })} /></Field><Field label="Fin"><input type="date" className="field font-normal" disabled={parent} value={f.en} onChange={(e) => set({ en: e.target.value })} /></Field></div>
        {!parent && <div className="-mt-2 flex flex-wrap items-center gap-1.5 text-sm"><span className="mr-1 text-mute">Duración rápida</span>{[['1 semana', 7], ['2 semanas', 14], ['1 mes', 30]].map(([l, d]) => <button key={d} type="button" className="btn min-h-9" onClick={() => plan(d)}>{l}</button>)}{f.st && <button type="button" className="link ml-1 text-accent" onClick={() => set({ st: '', en: '' })}>Quitar fechas</button>}</div>}
        <Choice label="Prioridad" value={f.prio} onChange={(prio) => set({ prio })} items={Object.entries(PRIO)} />
        <div className="grid gap-1.5 text-sm font-medium">Depende de<Multi label="actividades" value={f.req} onChange={(req) => set({ req })} empty="Ninguna actividad" items={others} /><span className="font-normal text-mute">Elige lo que debe terminar antes de empezar esta.</span></div>
      </> },
    ...(parent ? [] : [{ t: 'Los entregables', q: '¿Qué se debe presentar?', d: 'La actividad se completa cuando todos estos entregables estén aprobados.', check: () => (f.out.some((o) => !o.name.trim()) ? 'Cada entregable necesita un nombre.' : ''),
      sum: f.out.map((o, i) => [`Entregable ${i + 1}`, `${o.name} (${MODES[o.mode].toLowerCase()}${o.fmt !== 'Por definir' ? `, ${o.fmt}` : ''})`]), body: <>
        {f.out.map((o, i) => (
          <div key={o.id} className="popup grid gap-3 rounded-lg border border-line p-4">
            <div className="flex items-end gap-2"><Field label={`Entregable ${i + 1}`} className="flex-1"><input className="field font-normal" value={o.name} onChange={(e) => setOut(i, { name: e.target.value })} /></Field>
              {f.out.length > 1 && <button type="button" aria-label={`Quitar ${o.name}`} disabled={!!a && delsOf(a, o.id).length > 0} title={a && delsOf(a, o.id).length ? 'Ya tiene versiones presentadas' : ''} onClick={() => set({ out: f.out.filter((_, j) => j !== i) })} className="grid size-12 place-items-center rounded-lg hover:bg-bg disabled:opacity-30"><Trash2 size={18} /></button>}</div>
            <Choice label="¿Cómo se entrega?" value={o.mode} onChange={(mode) => setOut(i, { mode, fmt: 'Por definir' })} items={Object.entries(MODES)} />
            {o.mode !== 'def' && <Field label="Formato"><Pick value={o.fmt} onChange={(e) => setOut(i, { fmt: e.target.value })} items={formatsOf(o.mode)} /></Field>}
          </div>
        ))}
        <button type="button" className="btn justify-self-start" onClick={() => set({ out: [...f.out, { id: Math.max(0, ...f.out.map((o) => o.id)) + 1, name: '', mode: 'def', fmt: 'Por definir' }] })}><Plus size={16} /> Agregar entregable</button>
      </> }]),
  ]
  const save = () => { const r = saveAct(id, f); if (r.err) return r.err; onClose(); toast(a ? 'Cambios guardados.' : 'Actividad creada.'); open(r.id) }
  return <Steps title={a ? 'Editar actividad' : up ? 'Nueva subactividad' : 'Nueva actividad'} onClose={onClose} steps={steps} save={save} saveText={a ? 'Guardar cambios' : 'Crear actividad'} anytime={!!a}
    extra={a && <button type="button" className="btn text-late" onClick={() => confirm(`Se eliminará “${a.name}”${kids(a).length ? ', sus subactividades' : ''} y todos sus registros. No se puede deshacer.`, 'Eliminar actividad', () => { open(null); onClose(); toast(removeAct(id)) })}><Trash2 size={16} /> Eliminar</button>} />
}
