import { useState } from 'react'
import { Upload } from 'lucide-react'
import { ACTS, DOC_STATUS, DOC_TONE, PEOPLE } from '../lib/catalog.js'
import { S, acts, canApprove, canEdit, decide, docName, docsOf, me, now, status, upload } from '../lib/engine.js'
import { fd, pd, plural } from '../lib/dates.js'
import { ActList, Chip, Empty, Moves, Page, Panel, Tabs, useUI } from '../ui/kit.jsx'

export function Pendientes() {
  const u = me()
  const [sel, setSel] = useState(PEOPLE[0])
  const who = u.per || sel
  const own = acts().filter((a) => a.ow.includes(who) || (u.area && a.area === u.area)) // un área ve todo lo suyo
  const L = own.filter((a) => !S.a[a.id].v).sort((a, b) => (a.en || Infinity) - (b.en || Infinity))
  const g = (...s) => L.filter((a) => s.includes(status(a)))
  const groups = [['Atender primero', g('late', 'risk')], ['En curso', g('pro')], ['Entregadas, esperan revisión', g('rev', 'apr')], ['Próximas', g('pend')], ['Sin fecha en el Gantt', g('nodate')]]
  return (
    <Page title={u.per ? 'Tus pendientes' : `Pendientes de ${who}`} sub={`${L.length} actividades por cerrar.`}
      actions={!u.per && <label className="text-sm text-mute">Responsable <select className="field ml-2 text-ink" value={sel} onChange={(e) => setSel(e.target.value)}>{PEOPLE.map((p) => <option key={p}>{p}</option>)}</select></label>}>
      {!L.length && <div className="panel"><Empty>No quedan actividades por cerrar.</Empty></div>}
      <Panel title="Últimos movimientos"><Moves items={own} max={4} /></Panel>
      {groups.map(([t, A]) => A.length > 0 && <Group key={who + t} title={t} items={A} />)}
    </Page>
  )
}
function Group({ title, items }) {
  const [all, setAll] = useState(false)
  return <Panel title={title} note={items.length}><ActList items={all ? items : items.slice(0, 6)} />{items.length > 6 && <button className="btn mt-3" onClick={() => setAll(!all)}>{all ? 'Ver menos' : `Ver las ${items.length}`}</button>}</Panel>
}

export function Documentos() {
  const { open, toast } = useUI()
  const [st, setSt] = useState(''), [act, setAct] = useState(''), [over, setOver] = useState(false), [max, setMax] = useState(20)
  const ready = acts().filter((a) => canEdit(a) && !S.a[a.id].v && !S.a[a.id].r && a.st && a.st <= now()).sort((a, b) => a.en - b.en)
  const mine = docsOf(acts()).filter((d) => canApprove() || canEdit(ACTS[d.act])), docs = mine.filter((d) => !st || d.st === st)
  const valid = ready.some((a) => String(a.id) === act)
  const send = (files) => { if (!valid) return toast('Elige primero la actividad.'); toast(upload(+act, files)); setAct('') }
  return (
    <Page title="Documentos" sub="Una actividad se cierra cuando su entregable cumple los requisitos y recibe aprobación.">
      <Panel title="Subir entregable">
        <div className="grid gap-3 lg:grid-cols-2">
          <label className="grid content-start gap-1.5 text-sm font-medium">1. Elige la actividad
            <select className="field w-full font-normal" value={valid ? act : ''} onChange={(e) => setAct(e.target.value)}><option value="">{plural(ready.length, 'actividad abierta', 'actividades abiertas')}</option>{ready.map((a) => <option key={a.id} value={a.id}>{a.name} (vence {fd(a.en)})</option>)}</select>
          </label>
          <div className="grid gap-1.5 text-sm font-medium">2. Agrega el archivo
            <label onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); send([...e.dataTransfer.files]) }}
              className={`flex min-h-20 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 text-center font-normal focus-within:outline-2 ${over ? 'border-accent bg-bg' : 'border-line'}`}>
              <Upload size={18} /> Arrastra el archivo o haz clic para elegirlo
              <input type="file" multiple className="sr-only" onChange={(e) => { send([...e.target.files]); e.target.value = '' }} />
            </label>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button className="btn" disabled={!valid} onClick={() => send([{ name: docName(ACTS[act]), size: 120000 }])}>Entregar un archivo de ejemplo</button>
          <p className="text-sm text-mute">Demostración: se registra el nombre del archivo, pero su contenido no se guarda.</p>
        </div>
      </Panel>
      <Panel title="Entregables">
        <Tabs label="Estado del documento" value={st} onChange={(v) => { setSt(v); setMax(20) }} items={[['', 'Todos', mine.length], ...['apr', 'rev', 'obs', 'ok'].map((s) => [s, DOC_STATUS[s], mine.filter((d) => d.st === s).length])]} />
        {docs.length ? <ul className="mt-3 divide-y divide-line">{docs.slice(0, max).map((d) => {
          const a = ACTS[d.act]
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1 basis-72"><button className="link" onClick={() => open(a.id)}>{a.name}</button><p className="text-sm break-words text-mute">{d.name}</p><p className="text-sm text-mute">{d.by}, {fd(pd(d.date))}{d.st === 'obs' && `. ${d.note}`}</p></div>
              <Chip s={DOC_TONE[d.st]}>{DOC_STATUS[d.st]}</Chip>
              {d.st === 'apr' && canApprove() && <div className="flex gap-2"><button className="btn btn-main min-h-9" onClick={() => toast(decide(d.id, true))}>Aprobar</button><button className="btn min-h-9" onClick={() => toast(decide(d.id, false))}>Pedir corrección</button></div>}
            </li>
          )
        })}</ul> : <Empty>No hay documentos en este estado.</Empty>}
        {docs.length > max && <button className="btn mt-3" onClick={() => setMax(max + 20)}>Ver más</button>}
      </Panel>
    </Page>
  )
}
