import { useState } from 'react'
import { ExternalLink, Upload } from 'lucide-react'
import { DSTATUS, DTONE, MODES } from '../lib/model.js'
import { S, act, canJudge, canReceive, canReg, comment, delsOf, judge, lastDel, outOk, receive, sampleName, submit } from '../lib/engine.js'
import { fd, fdy } from '../lib/dates.js'
import { Chip, Field, fileInfo, useUI } from './kit.jsx'

/** Presentar una versión: archivo, enlace o material físico. */
export function Submit({ a, o }) {
  const { toast } = useUI(), phys = o.mode === 'fis'
  const [url, setUrl] = useState(''), [name, setName] = useState('')
  const last = lastDel(a, o.id)
  if (!canReg(a) || outOk(a, o)) return null
  if (last?.st === 'rev') return <p className="text-sm text-mute">La versión {last.v} espera revisión.</p>
  const send = (f) => toast(submit(a, o, f))
  return (
    <div className="grid gap-2">
      {!phys && <div className="flex flex-wrap gap-2">
        <label className="btn btn-main cursor-pointer focus-within:outline-2"><Upload size={16} /> {last ? 'Subir nueva versión' : 'Subir archivo'}<input type="file" className="sr-only" onChange={async (e) => { const x = e.target.files[0]; e.target.value = ''; if (x) send({ kind: 'file', ...(await fileInfo(x)) }) }} /></label>
        <button className="btn" onClick={() => send({ kind: 'file', name: sampleName(a, o), size: 120000 })}>Usar archivo de ejemplo</button>
      </div>}
      {!phys && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send({ kind: 'link', name: url, url }); setUrl('') }}><input type="url" className="field min-w-0 flex-1" placeholder="O pega un enlace: https://" aria-label="Enlace del entregable" value={url} onChange={(e) => setUrl(e.target.value)} /><button className="btn" disabled={!url}>Agregar enlace</button></form>}
      {phys && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send({ kind: 'phys', name }); setName('') }}><input className="field min-w-0 flex-1" placeholder="Qué entregas: 500 brochures impresos" aria-label="Material entregado" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn btn-main" disabled={!name.trim()}>Registrar entrega</button></form>}
    </div>
  )
}
/** Recepción de material físico: quién, cuándo, foto y conformidad. */
function Reception({ d, close }) {
  const { toast } = useUI(), me = S.users.find((u) => u.id === S.u)
  const [f, setF] = useState({ by: me.name, d: S.day, ok: true, note: '', img: '' })
  return (
    <form className="mt-2 grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); toast(receive(d, f)); close() }}>
      <Field label="Recibió"><input className="field font-normal" value={f.by} onChange={(e) => setF({ ...f, by: e.target.value })} /></Field>
      <Field label="Fecha de recepción"><input type="date" className="field font-normal" value={f.d} onChange={(e) => setF({ ...f, d: e.target.value })} /></Field>
      <Field label="Foto de evidencia"><input type="file" accept="image/*" className="text-sm font-normal" onChange={async (e) => { const x = e.target.files[0]; if (x) setF({ ...f, img: (await fileInfo(x)).img }) }} /></Field>
      <Field label="Observación"><input className="field font-normal" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-(--color-accent)" checked={f.ok} onChange={(e) => setF({ ...f, ok: e.target.checked })} />Recibido conforme</label>
      <div className="flex gap-2"><button className="btn btn-main">Guardar recepción</button><button type="button" className="btn" onClick={close}>Cancelar</button></div>
    </form>
  )
}
/** Una versión presentada, con su revisión, recepción y comentarios. */
export function Version({ d, head }) {
  const { toast } = useUI(), a = act(d.act), o = a.out.find((x) => x.id === d.out)
  const [mode, setMode] = useState(''), [txt, setTxt] = useState('')
  const physical = ['fis', 'mix'].includes(o?.mode), newest = lastDel(a, d.out) === d
  const send = () => { const m = mode === 'com' ? comment(d, txt) : judge(d, mode, txt); toast(m); if (m && !/^Escribe/.test(m)) { setMode(''); setTxt('') } }
  return (
    <div className="py-3">
      <div className="flex items-start gap-3">
        {d.img && <img src={d.img} alt="" className="size-14 shrink-0 rounded-md object-cover" />}
        <div className="min-w-0 flex-1">
          {head}
          {d.kind === 'link' ? <a href={d.url} target="_blank" rel="noopener noreferrer" className="font-medium break-all text-accent underline-offset-2 hover:underline">{d.name} <ExternalLink size={14} className="inline" /></a> : <p className="font-medium break-words">{d.name}</p>}
          <p className="text-sm text-mute">Versión {d.v}. Presentó {d.by} el {fd(d.d)}{d.j ? `. Revisó ${d.j.by} el ${fd(d.j.d)}` : ''}</p>
          {d.phys && <p className="mt-1 flex items-center gap-2 text-sm">{d.phys.img && <img src={d.phys.img} alt="Evidencia de la recepción" className="size-14 rounded-md object-cover" />}Recibió {d.phys.by} el {fdy(d.phys.d)}, {d.phys.ok ? 'conforme' : 'no conforme'}{d.phys.note && `. ${d.phys.note}`}</p>}
          {d.com.length > 0 && <ul className="mt-2 grid gap-1 border-l-2 border-line pl-3 text-sm">{d.com.map((c, i) => <li key={i}><b className="font-semibold">{c.by}</b>: {c.t} <span className="text-mute">{fd(c.d)}</span></li>)}</ul>}
        </div>
        <Chip s={DTONE[d.st]}>{DSTATUS[d.st]}</Chip>
      </div>
      {newest && <div className="mt-2 flex flex-wrap gap-2">
        {physical && !d.phys?.ok && canReceive(a) && <button className="btn min-h-9" onClick={() => setMode('rec')}>Registrar recepción</button>}
        {d.st === 'rev' && canJudge(a) && <><button className="btn btn-main min-h-9" onClick={() => toast(judge(d, 'ok'))}>Aprobar</button><button className="btn min-h-9" onClick={() => setMode('obs')}>Observar</button><button className="btn min-h-9" onClick={() => setMode('rej')}>Rechazar</button></>}
        {(canReg(a) || canReceive(a)) && <button className="btn min-h-9" onClick={() => setMode('com')}>Comentar</button>}
      </div>}
      {mode === 'rec' && <Reception d={d} close={() => setMode('')} />}
      {mode && mode !== 'rec' && <form className="mt-2 grid gap-2" onSubmit={(e) => { e.preventDefault(); send() }}>
        <textarea rows="2" autoFocus className="field-area" aria-label="Texto" placeholder={{ com: 'Escribe un comentario', obs: 'Qué debe corregirse', rej: 'Por qué se rechaza' }[mode]} value={txt} onChange={(e) => setTxt(e.target.value)} />
        <div className="flex gap-2"><button className="btn btn-main min-h-9">{{ com: 'Comentar', obs: 'Observar entregable', rej: 'Rechazar entregable' }[mode]}</button><button type="button" className="btn min-h-9" onClick={() => setMode('')}>Cancelar</button></div>
      </form>}
    </div>
  )
}
/** Entregables exigidos por la actividad, con todas sus versiones. */
export function Outs({ a }) {
  return a.out.map((o) => {
    const V = delsOf(a, o.id)
    return (
      <section key={o.id} className="border-t border-line pt-4 first:border-0 first:pt-0">
        <div className="mb-2 flex items-start justify-between gap-3"><div><h3 className="font-semibold">{o.name}</h3><p className="text-sm text-mute">{MODES[o.mode]}{o.fmt !== 'Por definir' || o.mode !== 'def' ? `, formato ${o.fmt.toLowerCase() === 'por definir' ? 'por definir' : o.fmt}` : ''}</p></div>{!V.length && <Chip s="pend">Sin presentar</Chip>}</div>
        <Submit key={V[0]?.id || 0} a={a} o={o} />
        <div className="divide-y divide-line">{V.map((d) => <Version key={d.id} d={d} />)}</div>
      </section>
    )
  })
}
