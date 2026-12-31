import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { MODES, PRIO, formatsOf, suggestReq } from '../lib/model.js'
import { S, act, can, checkAct, defaultSup, delsOf, kids, makesCycle, removeAct, saveAct, saveArea, saveUser } from '../lib/engine.js'
import { Choice, Field, Modal, Multi, Pick, useUI } from './kit.jsx'

/** Alta y edición de actividades y subactividades. */
export default function ActForm({ id, preset, onClose }) {
  const { toast, open, confirm } = useUI()
  const a = id && act(id), up = act(a?.up ?? preset?.up), first = S.areas[0].name
  const [f, setF] = useState(() => (a ? { ...Object.fromEntries(['name', 'desc', 'area', 'sec', 'own', 'sub', 'sup', 'prio', 'st', 'en', 'req', 'out', 'conf', 'up'].map((k) => [k, structuredClone(a[k])])) }
    : { name: '', desc: '', area: up?.area || first, sec: up?.sec || first, own: up?.own || [], sub: up?.sub || '', sup: up?.sup || defaultSup(first), prio: 'media', st: up?.st || '', en: up?.en || '', req: [], out: [{ ...suggestReq(''), id: 1 }], conf: up?.conf || false, up: up?.id || null, ...preset }))
  const [err, setErr] = useState('')
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const setOut = (i, p) => set({ out: f.out.map((o, j) => (j === i ? { ...o, ...p } : o)) })
  const made = (m, v) => { toast(/guardados/.test(m) ? `Se creó “${v}”.` : m); return /guardados/.test(m) ? v : null }
  const newUser = (name) => made(saveUser(null, { name, mail: '', role: 'res', area: '', on: true, pr: 'all' }), name), newArea = (name) => made(saveArea(null, name, S.users.find((u) => u.on && u.role === 'ger' && !u.area)?.name || ''), name)
  const parent = a && kids(a).length > 0
  const others = S.acts.filter((x) => x.p === (a?.p ?? S.cur) && x.id !== id && x.id !== f.up && x.up !== id && (f.req.includes(x.id) || !makesCycle(id, [x.id]))).map((x) => [x.id, `${x.code} ${x.name}`])
  const secs = [...new Set(S.acts.filter((x) => x.area === f.area).map((x) => x.sec))]
  return (
    <Modal wide title={a ? 'Editar actividad' : up ? `Nueva subactividad de “${up.name}”` : 'Nueva actividad'} onClose={onClose}>{(close) => (
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const bad = checkAct(f, id); if (bad) return setErr(bad); const r = saveAct(id, f); if (r.err) return setErr(r.err); close(); toast(a ? 'Cambios guardados.' : 'Actividad creada.'); open(r.id) }}>
        <Field label="Nombre" className="sm:col-span-2"><input className="field font-normal" value={f.name} autoFocus onChange={(e) => set({ name: e.target.value, ...(!a && f.out.length === 1 ? { out: [suggestReq(e.target.value)] } : {}) })} /></Field>
        <Field label="Descripción" className="sm:col-span-2"><textarea rows="2" className="field-area font-normal" value={f.desc} onChange={(e) => set({ desc: e.target.value })} /></Field>
        <Field label="Área"><Pick create={can('admin') ? newArea : null} value={f.area} disabled={!!up} onChange={(e) => set({ area: e.target.value, sec: e.target.value, ...(a ? {} : { sup: defaultSup(e.target.value) }) })} items={S.areas.map((x) => x.name)} /></Field>
        <Field label="Frente"><input className="field font-normal" list="secs" value={f.sec} disabled={!!up} onChange={(e) => set({ sec: e.target.value })} /><datalist id="secs">{secs.map((s) => <option key={s} value={s} />)}</datalist></Field>
        <div className="grid content-start gap-1.5 text-sm font-medium">Responsables<fieldset className="min-w-0" disabled={!can('assign')}><Multi label="Responsables" create={can('admin') ? newUser : null} value={f.own} onChange={(own) => set({ own })} empty="Sin asignar" items={S.users.filter((u) => u.on && u.role === 'res').map((u) => u.name)} /></fieldset></div>
        <Field label="Suplente" hint="Recibe el aviso el día del vencimiento."><Pick create={can('admin') ? newUser : null} value={f.sub || ''} disabled={!can('assign')} onChange={(e) => set({ sub: e.target.value })} items={[['', 'Sin suplente'], ...S.users.filter((u) => u.on && u.role === 'res' && !f.own.includes(u.name)).map((u) => u.name)]} /></Field>
        <Field label="Supervisor"><Pick value={f.sup} disabled={!can('assign')} onChange={(e) => set({ sup: e.target.value })} items={[['', 'Sin supervisor'], ...S.users.filter((u) => u.on && ['ger', 'coo'].includes(u.role)).map((u) => u.name)]} /></Field>
        <Field label="Inicio" hint={parent ? 'Se calcula con las subactividades.' : ''}><input type="date" className="field font-normal" disabled={parent} value={f.st} onChange={(e) => set({ st: e.target.value })} /></Field>
        <Field label="Fin"><input type="date" className="field font-normal" disabled={parent} value={f.en} onChange={(e) => set({ en: e.target.value })} /></Field>
        <Choice label="Prioridad" value={f.prio} onChange={(prio) => set({ prio })} items={Object.entries(PRIO)} />
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium"><input type="checkbox" className="switch" role="switch" checked={f.conf} onChange={(e) => set({ conf: e.target.checked })} />Información confidencial</label>
        <div className="grid gap-1.5 text-sm font-medium sm:col-span-2">Depende de<Multi label="actividades" value={f.req} onChange={(req) => set({ req })} empty="Ninguna actividad" items={others} /></div>
        {!parent && <fieldset className="grid gap-2 sm:col-span-2"><legend className="mb-1 text-sm font-medium">Entregables que se exigen para completarla</legend>
          {f.out.map((o, i) => (
            <div key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-lg bg-bg p-2 sm:grid-cols-[minmax(0,1fr)_170px_190px_auto]">
              <input className="field" aria-label="Nombre del entregable" value={o.name} onChange={(e) => setOut(i, { name: e.target.value })} />
              <button type="button" aria-label={`Quitar ${o.name}`} disabled={f.out.length === 1 || (a && delsOf(a, o.id).length > 0)} title={a && delsOf(a, o.id).length ? 'Ya tiene versiones presentadas' : ''} onClick={() => set({ out: f.out.filter((_, j) => j !== i) })} className="grid size-10 place-items-center rounded-lg hover:bg-surface disabled:opacity-30 sm:order-last"><Trash2 size={17} /></button>
              <Pick aria-label="Modalidad" value={o.mode} onChange={(e) => setOut(i, { mode: e.target.value, fmt: 'Por definir' })} items={Object.entries(MODES)} />
              <Pick aria-label="Formato" value={o.fmt} onChange={(e) => setOut(i, { fmt: e.target.value })} items={formatsOf(o.mode)} />
            </div>
          ))}
          <button type="button" className="btn justify-self-start" onClick={() => set({ out: [...f.out, { id: Math.max(0, ...f.out.map((o) => o.id)) + 1, name: 'Otro entregable', mode: 'def', fmt: 'Por definir' }] })}><Plus size={16} /> Agregar entregable</button>
        </fieldset>}
        {err && <p role="alert" className="font-medium text-late sm:col-span-2">{err}</p>}
        <div className="flex flex-wrap gap-2 sm:col-span-2"><button className="btn btn-main">{a ? 'Guardar cambios' : 'Crear actividad'}</button><button type="button" className="btn" onClick={close}>Cancelar</button>
          {a && <button type="button" className="btn ml-auto" onClick={() => confirm(`Se eliminará “${a.name}”${kids(a).length ? ', sus subactividades' : ''} y todos sus registros. No se puede deshacer.`, 'Eliminar actividad', () => { open(null); close(); toast(removeAct(id)) })}><Trash2 size={16} /> Eliminar</button>}</div>
      </form>
    )}</Modal>
  )
}
