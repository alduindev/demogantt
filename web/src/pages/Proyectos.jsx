import { useState } from 'react'
import { FileDown, FileUp, Plus } from 'lucide-react'
import { S, can, canSee, importActs, project, projects, saveProject, setProject, summary } from '../lib/engine.js'
import { riskLevel } from '../lib/analysis.js'
import { add, fd, fdy, pct, plural } from '../lib/dates.js'
import { readGantt, readXlsx, writeXlsx } from '../lib/xlsx.js'
import { Bar, Chip, Empty, Field, Modal, Page, Panel, Pick, XLSX, download, useUI } from '../ui/kit.jsx'

const template = () => download(writeXlsx([{ name: 'Gantt', head: ['Código', 'Actividad', 'Área', 'Responsable', 'Supervisor', 'Prioridad', 'Inicio', 'Fin', 'Avance %', 'Predecesoras', 'Actividad padre', 'Confidencial'], rows: [
  ['1', 'Reservar el recinto', 'Planeamiento', 'Ibarra', '', 'Alta', S.day, add(S.day, 14), 0, '', '', 'No'], ['2', 'Diseñar el plano', 'Operaciones', 'Turin, Ibarra', '', 'Media', add(S.day, 15), add(S.day, 40), 0, '1', '', 'No'], ['2.1', 'Medir el salón', 'Operaciones', 'Turin', '', 'Media', add(S.day, 15), add(S.day, 20), 0, '', '2', 'No']] }]), 'plantilla_gantt.xlsx', XLSX)

export default function Proyectos({ arg }) {
  const { go } = useUI(), [form, setForm] = useState(() => (arg === 'nuevo' && can('projects') ? {} : null)), [imp, setImp] = useState(null)
  const L = projects(), edit = can('projects')
  return (
    <Page title="Proyectos" sub="Cada proyecto tiene su cronograma, sus responsables y sus entregables."
      actions={edit && <><button className="btn" onClick={template}><FileDown size={16} /> Descargar plantilla</button>{can('acts') && <button className="btn" onClick={() => setImp({})}><FileUp size={16} /> Importar Excel</button>}<button className="btn btn-main" onClick={() => setForm({})}><Plus size={16} /> Nuevo proyecto</button></>}>
      <div className="grid gap-4 lg:grid-cols-2">{L.map((p) => {
        const A = S.acts.filter((a) => a.p === p.id && canSee(a)), k = summary(A), r = riskLevel(A)
        return (
          <Panel key={p.id} title={p.name} action={<Chip s={p.off ? 'pend' : r.s}>{p.off ? 'Archivado' : `Riesgo ${r.l.toLowerCase()}`}</Chip>}>
            {p.desc && <p className="mb-2">{p.desc}</p>}
            <p className="text-sm text-mute">{fdy(p.st)} a {fdy(p.en)}{p.event ? `. Evento: ${fdy(p.event)}` : ''}. Coordina {p.coord || 'por definir'}.</p>
            {k.n ? <><div className="mt-4 mb-2 flex justify-between text-sm"><span>Avance real <b>{pct(k.real)}</b></span><span className="text-mute">Planificado {pct(k.plan)}</span></div><Bar value={k.real} mark={k.plan} /><p className="mt-3">{k.c.done} de {plural(k.n, 'actividad cumplida', 'actividades cumplidas')}, {k.c.late} vencidas y {k.c.risk} en riesgo.</p></> : <Empty>Aún no tiene actividades.</Empty>}
            <div className="mt-4 flex flex-wrap gap-2"><button className="btn btn-main" onClick={() => { setProject(p.id); go('gantt') }}>Abrir cronograma</button>{edit && <button className="btn" onClick={() => setForm(p)}>Editar</button>}{edit && can('acts') && <button className="btn" onClick={() => setImp({ pid: p.id })}>Importar actividades</button>}</div>
          </Panel>
        )
      })}</div>
      {!L.length && <Panel><Empty>No tienes proyectos asignados.</Empty></Panel>}
      {form && <Form p={form} onClose={() => { setForm(null); if (location.hash === '#proyectos?nuevo') go('proyectos') }} />}
      {imp && <Import pid={imp.pid} onClose={() => setImp(null)} />}
    </Page>
  )
}
function Form({ p, onClose }) {
  const { toast, go } = useUI(), [err, setErr] = useState('')
  const [f, setF] = useState({ name: p.name || '', desc: p.desc || '', st: p.st || S.day, en: p.en || add(S.day, 180), event: p.event || '', coord: p.coord || S.users.find((u) => u.role === 'coo' && u.on)?.name || '', off: p.off || false })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title={p.id ? 'Editar proyecto' : 'Nuevo proyecto'} onClose={onClose}>{(close) => (
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const r = saveProject(p.id, f); if (r.err) return setErr(r.err); toast(p.id ? 'Cambios guardados.' : 'Proyecto creado. Agrega actividades o impórtalas desde Excel.'); close(); if (!p.id) { setProject(r.id); go('proyectos') } }}>
        <Field label="Nombre" className="sm:col-span-2"><input autoFocus className="field font-normal" value={f.name} onChange={set('name')} /></Field>
        <Field label="Descripción" className="sm:col-span-2"><textarea rows="2" className="field-area font-normal" value={f.desc} onChange={set('desc')} /></Field>
        <Field label="Inicio"><input type="date" className="field font-normal" value={f.st} onChange={set('st')} /></Field><Field label="Fin"><input type="date" className="field font-normal" value={f.en} onChange={set('en')} /></Field>
        <Field label="Fecha del evento" hint="Opcional"><input type="date" className="field font-normal" value={f.event} onChange={set('event')} /></Field>
        <Field label="Coordinador"><Pick value={f.coord} onChange={set('coord')} items={[['', 'Por definir'], ...S.users.filter((u) => u.on && u.role === 'coo').map((u) => u.name)]} /></Field>
        {p.id && <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" className="switch" role="switch" checked={f.off} onChange={(e) => setF({ ...f, off: e.target.checked })} />Archivar: deja de generar alertas y no suma en “Todos los proyectos”</label>}
        {err && <p role="alert" className="font-medium text-late sm:col-span-2">{err}</p>}
        <div className="flex gap-2 sm:col-span-2"><button className="btn btn-main">{p.id ? 'Guardar cambios' : 'Crear proyecto'}</button><button type="button" className="btn" onClick={close}>Cancelar</button></div>
      </form>
    )}</Modal>
  )
}
function Import({ pid, onClose }) {
  const { toast, go } = useUI(), [book, setBook] = useState(null), [i, setI] = useState(0), [to, setTo] = useState(pid || 'new'), [name, setName] = useState(''), [year, setYear] = useState(2026), [err, setErr] = useState('')
  const load = async (file) => {
    setErr(''); setBook(null)
    if (!file) return
    try {
      const sheets = readXlsx(new Uint8Array(await file.arrayBuffer())), best = sheets.map((s) => readGantt(s, 2026).items.length), n = best.indexOf(Math.max(...best))
      setBook(sheets); setI(n); setName(sheets[n].name)
    } catch (e) { setErr(e.message.startsWith('El archivo') ? e.message : 'No se pudo leer el archivo. Comprueba que sea un Excel .xlsx.') }
  }
  let g = null
  try { g = book && readGantt(book[i], year) } catch { g = { kind: '', items: [] } }
  const dated = g?.items.filter((x) => x.st) || []
  return (
    <Modal wide title="Importar cronograma desde Excel" onClose={onClose}>{(close) => (
      <form className="grid gap-4" onSubmit={(e) => {
        e.preventDefault()
        let id = to === 'new' ? null : +to
        if (!id) { const D = dated.flatMap((x) => [x.st, x.en]).sort(), r = saveProject(null, { name, desc: '', st: D[0] || S.day, en: D.at(-1) || add(S.day, 180), event: '', coord: S.users.find((u) => u.role === 'coo' && u.on)?.name || '' }); if (r.err) return setErr(r.err); id = r.id }
        const n = importActs(id, g.items); setProject(id); close(); go('gantt'); toast(`Se importaron ${n} actividades en “${project(id).name}”.`)
      }}>
        <p>Acepta el Gantt de la CCL, con fechas pintadas en celdas, y tablas con las columnas Actividad, Inicio y Fin. El archivo se lee en tu navegador y no se envía a ningún sitio.</p>
        <Field label="Archivo .xlsx"><input type="file" accept=".xlsx" className="text-sm font-normal" onChange={(e) => load(e.target.files[0])} /></Field>
        {g && <>
          <div className="grid gap-4 sm:grid-cols-3"><Field label="Hoja"><Pick value={i} onChange={(e) => { setI(+e.target.value); if (to === 'new') setName(book[+e.target.value].name) }} items={book.map((s, n) => [n, s.name])} /></Field>
            <Field label="Destino"><Pick value={to} onChange={(e) => setTo(e.target.value)} items={[['new', 'Proyecto nuevo'], ...projects().map((p) => [p.id, p.name])]} /></Field>
            {to === 'new' && <Field label="Nombre del proyecto"><input className="field font-normal" value={name} onChange={(e) => setName(e.target.value)} /></Field>}
            {g.kind === 'pintado' && <Field label="Año del primer diciembre"><input type="number" min="2020" max="2050" className="field font-normal" value={year} onChange={(e) => setYear(+e.target.value || 2026)} /></Field>}</div>
          {g.items.length ? <><p className="font-medium">{plural(g.items.length, 'actividad encontrada', 'actividades encontradas')}, {g.items.length - dated.length} sin fecha.</p>
            {to !== 'new' && <p className="text-sm text-mute">Se agregan a las que ya tiene el proyecto; no reemplazan ninguna.</p>}
            <div className="max-h-56 overflow-auto rounded-lg border border-line"><table className="w-full text-sm"><thead className="sticky top-0 bg-bg text-left"><tr>{['Actividad', 'Área', 'Responsable', 'Fechas'].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead><tbody>{g.items.slice(0, 40).map((x, n) => <tr key={n} className="border-t border-line"><td className="px-3 py-1.5">{x.name}</td><td className="px-3">{x.sec}</td><td className="px-3">{x.own || 'Sin asignar'}</td><td className="px-3 whitespace-nowrap">{x.st ? `${fd(x.st)} a ${fd(x.en)}` : 'Sin fecha'}</td></tr>)}</tbody></table></div></> : <p className="font-medium text-late">No encontré actividades en esta hoja. Elige otra o usa la plantilla.</p>}
        </>}
        {err && <p role="alert" className="font-medium text-late">{err}</p>}
        <div className="flex gap-2"><button className="btn btn-main" disabled={!g?.items.length}>Importar{g?.items.length ? ` ${g.items.length} actividades` : ''}</button><button type="button" className="btn" onClick={close}>Cancelar</button></div>
      </form>
    )}</Modal>
  )
}
