import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ACTS, DOC_STATUS, DOC_TONE, FAIRS } from '../lib/catalog.js'
import { S, canApprove, canEdit, criterion, decide, expected, now, paused, saveProgress, status, upload } from '../lib/engine.js'
import { fd, pct, pd } from '../lib/dates.js'
import { Bar, Chip, useUI } from './kit.jsx'

function situation(a, s, x, docs) {
  if (s === 'done') return `Cerrada el ${fd(pd(x.d))}.`
  if (s === 'apr') return `El entregable cumple los requisitos. Falta la aprobación de ${a.apv}.`
  if (s === 'rev') return 'El entregable está en revisión de requisitos.'
  if (docs[0]?.st === 'obs') return `Hay que corregir el entregable: ${docs[0].note}`
  if (s === 'nodate') return 'El Gantt no tiene fechas para esta actividad.'
  if (s === 'pend') return `Empieza el ${fd(a.st)}.`
  if (s === 'late') return `Venció el ${fd(a.en)} sin entregable aprobado.`
  if (paused(a)) return `En pausa según el Gantt. Se retoma el ${fd(a.bl.find(([i]) => i > now())[0])}.`
  return s === 'risk' ? 'Va por debajo de lo previsto para esta fecha.' : 'Va según lo previsto.'
}

export default function Detail({ id, onClose }) {
  const { toast, open } = useUI()
  const ref = useRef(null)
  const a = ACTS[id], x = S.a[id], s = status(a), docs = S.docs.filter((d) => d.act === id)
  const [p, setP] = useState(Math.round(x.p / 5) * 5)
  useEffect(() => { ref.current.showModal() }, [])
  const pending = docs.find((d) => d.st === 'apr'), editable = canEdit(a) && !x.v && !x.r
  const links = [...a.req.map((i) => [i, 'Se necesita antes']), ...a.deps.map((i) => [i, 'Se habilita después'])]
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-labelledby="det"
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-[520px] bg-surface text-ink backdrop:bg-black/40">
      <div className="grid gap-5 p-5 sm:p-7">
        <div>
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-mute">{FAIRS[a.f].name}, {a.sec}</p>
            <button onClick={() => ref.current.close()} aria-label="Cerrar" className="-mt-2 -mr-2 grid size-10 place-items-center rounded-lg hover:bg-bg"><X size={20} /></button>
          </div>
          <h2 id="det" className="mb-3 text-xl font-bold text-balance">{a.name}</h2>
          <Chip s={s} />
          <p className="mt-3">{situation(a, s, x, docs)}</p>
        </div>

        <div>
          <div className="mb-2 flex justify-between text-sm"><span>Avance <b className="tabular-nums">{pct(x.p)}</b></span>{a.st && <span className="text-mute">Esperado hoy {pct(expected(a))}</span>}</div>
          <Bar value={x.p} mark={a.st ? expected(a) : null} s={s} />
        </div>

        {pending && canApprove() && (
          <div className="rounded-lg bg-bg p-4">
            <p className="mb-3 font-medium break-words">{pending.name}</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-main" onClick={() => toast(decide(pending.id, true))}>Aprobar y cerrar</button>
              <button className="btn" onClick={() => toast(decide(pending.id, false))}>Pedir corrección</button>
            </div>
          </div>
        )}
        {editable && (
          <div className="grid gap-4 rounded-lg bg-bg p-4">
            <div>
              <label htmlFor="avance" className="font-medium">Registrar avance: <span className="tabular-nums">{p}%</span></label>
              <div className="mt-2 flex items-center gap-3">
                <input id="avance" type="range" min="0" max="100" step="5" value={p} onChange={(e) => setP(+e.target.value)} className="flex-1 accent-(--color-accent)" />
                <button className="btn" onClick={() => toast(saveProgress(id, p))}>Guardar</button>
              </div>
            </div>
            <label className="btn btn-main cursor-pointer focus-within:outline-2">
              Subir entregable
              <input type="file" multiple className="sr-only" onChange={(e) => { toast(upload(id, [...e.target.files])); e.target.value = '' }} />
            </label>
            <p className="text-sm text-mute">Se cierra con: {criterion(a)}</p>
          </div>
        )}
        {!editable && !x.v && !x.r && <p className="text-sm text-mute">Solo {a.own} o Coordinación pueden actualizar esta actividad.</p>}

        <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 border-t border-line pt-5">
          <dt className="text-mute">Responsable</dt><dd>{a.own}</dd>
          <dt className="text-mute">Fechas</dt><dd>{a.bl.length ? a.bl.map(([i, f]) => <div key={+i}>{fd(i)} a {fd(f)}</div>) : 'Sin fecha en el Gantt'}</dd>
          <dt className="text-mute">Aprueba</dt><dd>{a.apv}</dd>
          <dt className="text-mute">Entregable</dt><dd>Archivo de {a.tool}</dd>
        </dl>

        {docs.length > 0 && (
          <div><h3 className="mb-1 font-semibold">Entregables</h3>
            <ul className="divide-y divide-line">{docs.map((d) => (
              <li key={d.id} className="flex items-start justify-between gap-3 py-2.5"><span className="min-w-0"><span className="block break-words">{d.name}</span><span className="text-sm text-mute">{fd(pd(d.date))}. {d.note}</span></span><Chip s={DOC_TONE[d.st]}>{DOC_STATUS[d.st]}</Chip></li>
            ))}</ul></div>
        )}
        {links.length > 0 && (
          <div><h3 className="mb-1 font-semibold">Actividades relacionadas</h3>
            <ul className="divide-y divide-line">{links.map(([i, l]) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5"><span><button className="link" onClick={() => open(i)}>{ACTS[i].name}</button><span className="block text-sm text-mute">{l}</span></span><Chip s={status(ACTS[i])} /></li>
            ))}</ul></div>
        )}
      </div>
    </dialog>
  )
}
