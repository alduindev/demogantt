import { useState } from 'react'
import { FileDown, FileUp, Plus } from 'lucide-react'
import { S, can, canSee, growNow, importActs, isEmpty, planLeft, project, projects, saveProject, setProject, summary } from '../lib/engine.js'
import { riskLevel } from '../lib/analysis.js'
import { PLANS } from '../lib/plans.js'
import { add, fd, fdy, pct, plural } from '../lib/dates.js'
import { readGantt, readXlsx, writeXlsx } from '../lib/xlsx.js'
import { Bar, Chip, Empty, Field, NumIn, Page, Panel, Pick, XLSX, download, useUI } from '../ui/kit.jsx'
import Steps, { Cards, Toggle } from '../ui/Steps.jsx'

const template = () => download(writeXlsx([{ name: 'Gantt', head: ['Código', 'Actividad', 'Área', 'Responsable', 'Supervisor', 'Prioridad', 'Inicio', 'Fin', 'Avance %', 'Predecesoras', 'Actividad padre', 'Confidencial'], rows: [
  ['1', 'Reservar el recinto', 'Planeamiento', 'Ibarra', '', 'Alta', S.day, add(S.day, 14), 0, '', '', 'No'], ['2', 'Diseñar el plano', 'Operaciones', 'Turin, Ibarra', '', 'Media', add(S.day, 15), add(S.day, 40), 0, '1', '', 'No'], ['2.1', 'Medir el salón', 'Operaciones', 'Turin', '', 'Media', add(S.day, 15), add(S.day, 20), 0, '', '2', 'No']] }]), 'plantilla_gantt.xlsx', XLSX)

export default function Proyectos({ arg }) {
  const { go } = useUI(), [form, setForm] = useState(() => (!can('projects') ? null : arg === 'nuevo' ? {} : projects().find((p) => p.id === +arg) || null)), [imp, setImp] = useState(null)
  const L = projects(), edit = can('projects')
  return (
    <Page title="Proyectos" sub="Cada evento es un proyecto, con su cronograma, sus responsables y sus entregables."
      actions={edit && <><button className="btn" onClick={template}><FileDown size={16} /> Descargar plantilla</button>{can('acts') && <button className="btn" onClick={() => setImp({})}><FileUp size={16} /> Importar Excel</button>}<button className="btn btn-main" onClick={() => setForm({})}><Plus size={16} /> Nuevo proyecto</button></>}>
      <div className="grid gap-4 lg:grid-cols-2">{L.map((p) => {
        const A = S.acts.filter((a) => a.p === p.id && canSee(a)), k = summary(A), r = riskLevel(A)
        return (
          <Panel key={p.id} title={p.name} action={<Chip s={p.off ? 'pend' : r.s}>{p.off ? 'Archivado' : `Riesgo ${r.l.toLowerCase()}`}</Chip>}>
            {p.desc && <p className="mb-2">{p.desc}</p>}
            <p className="text-sm text-mute">{fdy(p.st)} a {fdy(p.en)}{p.event ? `. Evento: ${fdy(p.event)}` : ''}. Coordina {p.coord || 'por definir'}.</p>
            {k.n ? <><div className="mt-4 mb-2 flex justify-between text-sm"><span>Avance real <b>{pct(k.real)}</b></span><span className="text-mute">Planificado {pct(k.plan)}</span></div><Bar value={k.real} mark={k.plan} /><p className="mt-3">{k.c.done} de {plural(k.n, 'actividad cumplida', 'actividades cumplidas')}, {k.c.late} vencidas y {k.c.risk} en riesgo.</p></> : !p.plan && <Empty>Aún no tiene actividades.</Empty>}
            <Building p={p} />
            <div className="mt-4 flex flex-wrap gap-2"><button className="btn btn-main" onClick={() => { setProject(p.id); go('gantt') }}>Abrir cronograma</button>{edit && <button className="btn" onClick={() => setForm(p)}>Editar</button>}{edit && can('acts') && <button className="btn" onClick={() => setImp({ pid: p.id })}>Importar actividades</button>}</div>
          </Panel>
        )
      })}</div>
      {!L.length && <Panel><Empty>{S.projects.length ? 'No tienes proyectos asignados.' : 'Todavía no hay proyectos. ' + (edit ? 'Crea uno con “Nuevo proyecto” o importa tu Excel.' : 'Aparecerán aquí cuando se creen.')}</Empty></Panel>}
      {form && <Form p={form} onClose={() => { setForm(null); if (location.hash.startsWith('#proyectos?')) go('proyectos') }} />}
      {imp && <Import pid={imp.pid} onClose={() => setImp(null)} />}
    </Page>
  )
}
/** El plan que se está armando: cuánto falta y cómo agregarlo de una vez. */
export function Building({ p }) {
  const { toast } = useUI(), b = planLeft(p)
  if (!b) return null
  return <div className="mt-4 rounded-lg bg-accent/10 p-3.5"><p className="mb-2"><b className="font-semibold">{b.got ? `El equipo está armando el plan: ${b.got} de ${b.n} actividades.` : `El plan tiene ${plural(b.n, 'actividad', 'actividades')} por agregar.`}</b>{b.got ? '' : ' El equipo las registra día a día.'}</p><Bar value={(100 * b.got) / b.n} />{can('acts') && <button className="link mt-2.5 text-accent" onClick={() => toast(growNow(p))}>{b.got ? 'Agregar ahora las que faltan' : 'Agregarlas todas ahora'}</button>}</div>
}
function Form({ p, onClose }) {
  const { toast, go } = useUI()
  const [f, setF] = useState({ name: p.name || '', desc: p.desc || '', st: p.st || S.day, en: p.en || add(S.day, 180), event: p.event || '', coord: p.coord || S.users.find((u) => u.role === 'coo' && u.on)?.name || '', off: p.off || false, ...(p.id && !isEmpty(p) ? {} : { plan: String(p.plan?.k || (p.id ? '' : 'feria')) }) })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const steps = [
    { t: 'El proyecto', q: '¿Qué evento van a organizar?', check: () => (f.name.trim() ? '' : 'Escribe el nombre del proyecto.'), sum: [['Nombre', f.name], ['Descripción', f.desc], ['Coordinador', f.coord]], body: <>
      <Field label="Nombre"><input className="field font-normal" placeholder="Por ejemplo: Feria de Alimentos" value={f.name} onChange={set('name')} /></Field>
      <Field label="Descripción" hint="Opcional"><textarea rows="3" className="field-area font-normal" value={f.desc} onChange={set('desc')} /></Field>
      <Field label="Coordinador" hint="Gestiona el cronograma y pide avances."><Pick value={f.coord} onChange={set('coord')} items={[['', 'Por definir'], ...S.users.filter((u) => u.on && u.role === 'coo').map((u) => u.name)]} /></Field>
      {p.id && <Toggle label="Archivar proyecto" hint="Deja de generar alertas y no suma en “Todos los proyectos”." checked={f.off} onChange={(off) => setF({ ...f, off })} />}
    </> },
    { t: 'Las fechas', q: '¿Cuándo empieza y cuándo termina?', d: 'Incluye la preparación, no solo los días del evento.', check: () => (!f.st || !f.en || f.st > f.en ? 'Revisa las fechas del proyecto.' : f.event && (f.event < f.st || f.event > f.en) ? 'La fecha del evento debe estar entre el inicio y el fin.' : ''), sum: [['Inicio', f.st && fdy(f.st)], ['Fin', f.en && fdy(f.en)], ['Evento', f.event && fdy(f.event)]], body: <>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Inicio"><input type="date" className="field font-normal" value={f.st} onChange={set('st')} /></Field><Field label="Fin"><input type="date" className="field font-normal" value={f.en} onChange={set('en')} /></Field></div>
      <Field label="Fecha del evento" hint="Opcional. La pantalla de inicio cuenta los días que faltan."><input type="date" className="field font-normal" value={f.event} onChange={set('event')} /></Field>
    </> },
    ...(f.plan === undefined ? [] : [{ t: 'El plan', q: '¿Con qué actividades empieza?', d: 'Las fechas se ajustan a las de tu evento y luego puedes cambiar todo.', sum: [['Plantilla', f.plan ? PLANS[f.plan]?.[0] || `Copia de ${project(+f.plan)?.name}` : 'Sin actividades']], body: <>
      <Cards label="Plantilla" value={f.plan} onChange={(plan) => setF({ ...f, plan })} items={[...Object.entries(PLANS).map(([k, [l, d]]) => [k, l, d]), ['', 'Empezar sin actividades', 'Las creas tú o las importas desde Excel.'], ...projects().filter((x) => x.id !== p.id && !isEmpty(x)).map((x) => [String(x.id), `Copiar ${x.name}`, 'Sus mismas actividades, sin los avances.'])]} />
      {f.plan && <p className="text-sm text-mute">El equipo las irá registrando día a día. También podrás agregarlas todas de una vez.</p>}
    </> }]),
  ]
  const save = () => { const r = saveProject(p.id, f); if (r.err) return r.err; toast(p.id ? 'Cambios guardados.' : f.plan ? 'Proyecto creado. El equipo irá registrando su plan.' : 'Proyecto creado. Agrega actividades o impórtalas desde Excel.'); onClose(); if (!p.id) { setProject(r.id); go(f.plan ? 'inicio' : 'proyectos') } }
  return <Steps title={p.id ? 'Editar proyecto' : 'Nuevo proyecto'} onClose={onClose} steps={steps} save={save} saveText={p.id ? 'Guardar cambios' : 'Crear proyecto'} anytime={!!p.id} />
}
function Import({ pid, onClose }) {
  const { toast, go } = useUI(), [book, setBook] = useState(null), [i, setI] = useState(0), [to, setTo] = useState(pid || 'new'), [name, setName] = useState(''), [year, setYear] = useState(+S.day.slice(0, 4)), [err, setErr] = useState(''), [file, setFile] = useState(''), [over, setOver] = useState(false)
  const load = async (file) => {
    if (!file) return
    setErr(''); setBook(null); setFile(file.name)
    try {
      const sheets = readXlsx(new Uint8Array(await file.arrayBuffer())), best = sheets.map((s) => readGantt(s, year).items.length), n = best.indexOf(Math.max(...best))
      setBook(sheets); setI(n); setName(sheets[n].name)
    } catch (e) { setErr(e.message.startsWith('El archivo') ? e.message : 'No se pudo leer el archivo. Comprueba que sea un Excel .xlsx.') }
  }
  let g = null
  try { g = book && readGantt(book[i], year) } catch { g = { kind: '', items: [] } }
  const dated = g?.items.filter((x) => x.st) || []
  const found = g?.items.length || 0, dest = to === 'new' ? name : project(+to)?.name
  const save = () => {
    let id = to === 'new' ? null : +to
    if (!id) { const D = dated.flatMap((x) => [x.st, x.en]).sort(), r = saveProject(null, { name, desc: '', st: D[0] || S.day, en: D.at(-1) || add(S.day, 180), event: '', coord: S.users.find((u) => u.role === 'coo' && u.on)?.name || '' }); if (r.err) return r.err; id = r.id }
    const n = importActs(id, g.items); setProject(id); onClose(); go('gantt'); toast(`Se importaron ${n} actividades en “${project(id).name}”.`)
  }
  const steps = [
    { t: 'El archivo', q: '¿Qué Excel quieres importar?', d: 'Sirve el Gantt de la CCL, con fechas pintadas en celdas, y también una tabla con Actividad, Inicio y Fin.', check: () => (!book ? 'Elige un archivo .xlsx para continuar.' : found ? '' : 'No encontré actividades en esta hoja. Elige otra o usa la plantilla.'), sum: [['Archivo', file], ['Hoja', book?.[i].name], ['Actividades', String(found)]], body: <>
      <label className={`grid cursor-pointer justify-items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:outline-2 focus-within:outline-accent hover:border-accent ${over ? 'border-accent bg-accent/10' : 'border-line'}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); load(e.dataTransfer.files[0]) }}>
        <FileUp size={30} className="text-accent" aria-hidden /><b className="font-semibold">{book ? file : 'Arrastra tu Excel aquí o haz clic para elegirlo'}</b><span className="text-sm text-mute">{book ? 'Haz clic para cambiarlo' : 'Se lee en tu navegador y no se envía a ningún sitio.'}</span><input type="file" accept=".xlsx" className="sr-only" onChange={(e) => load(e.target.files[0])} />
      </label>
      {err && <p role="alert" className="font-medium text-late">{err}</p>}
      {book && <div className="grid gap-5 sm:grid-cols-2"><Field label="Hoja" hint={plural(found, 'actividad encontrada', 'actividades encontradas')}><Pick value={i} onChange={(e) => { setI(+e.target.value); if (to === 'new') setName(book[+e.target.value].name) }} items={book.map((s, n) => [n, s.name])} /></Field>
        {g?.kind === 'pintado' && <Field label="Año del primer diciembre" hint="El Gantt pintado no indica el año."><NumIn min={2020} max={2050} value={year} onChange={setYear} /></Field>}</div>}
    </> },
    { t: 'El destino', q: '¿Dónde las guardamos?', check: () => (to === 'new' && !name.trim() ? 'Escribe el nombre del proyecto.' : ''), sum: [['Proyecto', dest], ['Tipo', to === 'new' ? 'Proyecto nuevo' : 'Se agregan a las que ya tiene'], ['Sin fecha', String(found - dated.length)]], body: <>
      <Cards label="Destino" value={String(to)} onChange={setTo} items={[['new', 'Proyecto nuevo', 'Se crea con las fechas del Excel.'], ...projects().map((p) => [String(p.id), p.name, 'Se agregan a las que ya tiene; no reemplazan ninguna.'])]} />
      {to === 'new' && <Field label="Nombre del proyecto"><input className="field font-normal" value={name} onChange={(e) => setName(e.target.value)} /></Field>}
      {found > 0 && <div className="max-h-56 overflow-auto rounded-lg border border-line"><table className="w-full text-sm"><thead className="sticky top-0 bg-bg text-left"><tr>{['Actividad', 'Área', 'Responsable', 'Fechas'].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead><tbody>{g.items.slice(0, 40).map((x, n) => <tr key={n} className="border-t border-line"><td className="px-3 py-1.5">{x.name}</td><td className="px-3">{x.sec}</td><td className="px-3">{x.own || 'Sin asignar'}</td><td className="px-3 whitespace-nowrap">{x.st ? `${fd(x.st)} a ${fd(x.en)}` : 'Sin fecha'}</td></tr>)}</tbody></table></div>}
    </> },
  ]
  return <Steps title="Importar cronograma" onClose={onClose} steps={steps} save={save} saveText={`Importar ${plural(found, 'actividad', 'actividades')}`} />
}
