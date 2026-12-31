import { useEffect, useState } from 'react'
import { Download, ExternalLink, Eye, Upload } from 'lucide-react'
import { DSTATUS, DTONE, MODES } from '../lib/model.js'
import { S, act, canJudge, canReceive, canReg, comment, delsOf, judge, lastDel, outOk, receive, sampleName, submit } from '../lib/engine.js'
import { fd, fdy } from '../lib/dates.js'
import { isDemo, sizeOf, uploads } from '../lib/sample.js'
import { addSlot } from '../lib/slots.js'
import { Bar, Chip, Field, download, fileInfo, useUI } from './kit.jsx'
import File, { FileBadge } from './File.jsx'

/** Presentar una versión: archivo, enlace o material físico. */
export function Submit({ a, o }) {
  const { toast } = useUI(), phys = o.mode === 'fis'
  const [url, setUrl] = useState(''), [name, setName] = useState('')
  const [up, setUp] = useState(null), [over, setOver] = useState(false)
  const last = lastDel(a, o.id)
  // La subida avanza a la vista. En esta etapa el archivo no sale del navegador.
  useEffect(() => {
    if (!up) return
    const t = setTimeout(() => { if (up.p >= 100) { setUp(null); toast(submit(a, o, up.f)) } else setUp({ ...up, p: Math.min(100, up.p + 6 + Math.random() * 16) }) }, up.p >= 100 ? 350 : 110)
    return () => clearTimeout(t)
  }, [up])
  const waits = !phys && !up && canReg(a) && !outOk(a, o) && last?.st !== 'rev'
  useEffect(() => { if (waits) return addSlot({ name: o.name, run: () => setUp({ p: 0, f: { kind: 'file', demo: true, name: sampleName(a, o), size: 180000 + ((a.id * 7919) % 2400000) } }) }) }, [waits, a.id, o.id, last?.id])
  if (!canReg(a) || outOk(a, o)) return null
  if (last?.st === 'rev') return <p className="text-sm text-mute">La versión {last.v} espera revisión.</p>
  const send = (f) => toast(submit(a, o, f)), start = (f) => setUp({ f, p: 0 }), take = async (x) => { if (x) start({ kind: 'file', ...(await fileInfo(x)), file: x }) }
  if (up) return <div className="flex items-center gap-3 rounded-lg border border-line p-3" role="status"><FileBadge name={up.f.name} /><div className="min-w-0 flex-1"><p className="truncate font-medium">{up.f.name}</p><p className="mb-1.5 flex justify-between text-sm text-mute"><span>{up.p < 100 ? `Subiendo ${sizeOf((up.f.size * up.p) / 100)} de ${sizeOf(up.f.size)}` : 'Listo, enviando a revisión'}</span><span className="tabular-nums">{Math.round(up.p)}%</span></p><Bar value={up.p} label={`Subida ${Math.round(up.p)}%`} /></div><button className="btn min-h-9" onClick={() => setUp(null)}>Cancelar</button></div>
  return (
    <div className="grid gap-2">
      {!phys && <div className={`flex flex-wrap items-center gap-2 rounded-lg border-2 border-dashed p-3 transition-colors ${over ? 'border-accent bg-accent/10' : 'border-line'}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]) }}>
        <label className="btn btn-main cursor-pointer focus-within:outline-2"><Upload size={16} /> {last ? 'Subir nueva versión' : 'Subir archivo'}<input type="file" className="sr-only" onChange={(e) => { const x = e.target.files[0]; e.target.value = ''; take(x) }} /></label>
        <span className="text-sm text-mute max-sm:hidden">o arrastra uno aquí</span>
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
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="switch" role="switch" checked={f.ok} onChange={(e) => setF({ ...f, ok: e.target.checked })} />Recibido conforme</label>
      <div className="flex gap-2"><button className="btn btn-main">Guardar recepción</button><button type="button" className="btn" onClick={close}>Cancelar</button></div>
    </form>
  )
}
/** Una versión presentada, con su revisión, recepción y comentarios. */
export function Version({ d, head }) {
  const { toast } = useUI(), a = act(d.act), o = a.out.find((x) => x.id === d.out)
  const [mode, setMode] = useState(''), [view, setView] = useState(false), [txt, setTxt] = useState('')
  const physical = ['fis', 'mix'].includes(o?.mode), newest = lastDel(a, d.out) === d
  const send = () => { const m = mode === 'com' ? comment(d, txt) : judge(d, mode, txt); toast(m); if (m && !/^Escribe/.test(m)) { setMode(''); setTxt('') } }
  return (
    <div className="py-3">
      <div className="flex items-start gap-3">
        {d.kind === 'file' && !d.img && <FileBadge name={d.name} />}
        {d.img && <img src={d.img} alt="" className="size-14 shrink-0 rounded-md object-cover" />}
        <div className="min-w-0 flex-1">
          {head}
          {d.kind === 'link' ? <a href={d.url} target="_blank" rel="noopener noreferrer" className="font-medium break-all text-accent underline-offset-2 hover:underline">{d.name} <ExternalLink size={14} className="inline" /></a> : <p className="font-medium break-words">{d.name}</p>}
          <p className="text-sm text-mute">Versión {d.v}{d.size ? `, ${sizeOf(d.size)}` : ''}. Presentó {d.by} el {fd(d.d)}{d.j ? `. Revisó ${d.j.by} el ${fd(d.j.d)}` : ''}</p>
          {d.phys && <p className="mt-1 flex items-center gap-2 text-sm">{d.phys.img && <img src={d.phys.img} alt="Evidencia de la recepción" className="size-14 rounded-md object-cover" />}Recibió {d.phys.by} el {fdy(d.phys.d)}, {d.phys.ok ? 'conforme' : 'no conforme'}{d.phys.note && `. ${d.phys.note}`}</p>}
          {d.com.length > 0 && <ul className="mt-2 grid gap-1 border-l-2 border-line pl-3 text-sm">{d.com.map((c, i) => <li key={i}><b className="font-semibold">{c.by}</b>: {c.t} <span className="text-mute">{fd(c.d)}</span></li>)}</ul>}
        </div>
        <Chip s={DTONE[d.st]}>{DSTATUS[d.st]}</Chip>
      </div>
      {(isDemo(d) || uploads.has(d.id) || newest) && <div className="mt-2 flex flex-wrap gap-2">
        {isDemo(d) && <button className="btn min-h-9" aria-expanded={view} onClick={() => setView(!view)}><Eye size={16} /> {view ? 'Ocultar archivo' : 'Ver archivo'}</button>}
        {uploads.has(d.id) && <button className="btn min-h-9" onClick={() => download(uploads.get(d.id), d.name, uploads.get(d.id).type)}><Download size={16} /> Descargar</button>}
        {newest && <>
        {physical && !d.phys?.ok && canReceive(a) && <button className="btn min-h-9" onClick={() => setMode('rec')}>Registrar recepción</button>}
        {d.st === 'rev' && canJudge(a) && <><button className="btn btn-main min-h-9" onClick={() => toast(judge(d, 'ok'))}>Aprobar</button><button className="btn min-h-9" onClick={() => setMode('obs')}>Observar</button><button className="btn min-h-9" onClick={() => setMode('rej')}>Rechazar</button></>}
        {(canReg(a) || canReceive(a)) && <button className="btn min-h-9" onClick={() => setMode('com')}>Comentar</button>}</>}
      </div>}
      {view && <File d={d} />}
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
