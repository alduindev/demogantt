import { useEffect, useRef, useState } from 'react'
import { SendHorizontal } from 'lucide-react'
import { S, act, askExtension, can, canReg, clearChat, me, say } from '../lib/engine.js'
import { QUESTIONS, answer } from '../lib/assistant.js'
import { fd } from '../lib/dates.js'
import { Page, useUI } from '../ui/kit.jsx'

export default function Asistente() {
  const { open, toast } = useUI(), [q, setQ] = useState(''), end = useRef(null), L = S.chat[S.u] || [], u = me()
  useEffect(() => { if (L.length) end.current.scrollIntoView({ block: 'end' }) }, [L.length])
  const ask = (t) => { if (!t.trim()) return; say({ q: t.trim(), d: S.day, r: answer(t) }); setQ('') }
  const propose = (x) => { const a = act(x.id); toast(a ? askExtension(a, x.to, x.why, `Asistente, a pedido de ${u.name}`) : 'La actividad ya no existe.') }
  return (
    <Page title="Asistente IA" sub="Claude, simulado: responde con reglas sobre los datos que tu perfil puede ver. No cambia fechas, no aprueba ni reasigna." actions={L.length > 0 && <button className="btn" onClick={clearChat}>Borrar conversación</button>}>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="panel grid gap-6">
          {!L.length && <p className="text-lg">Pregunta por el estado del proyecto, los retrasos o el efecto de mover una fecha.</p>}
          <div className="grid gap-6" aria-live="polite">{L.map((m, i) => (
            <div key={i} className="grid gap-3">
              <p className="max-w-[85%] justify-self-end rounded-xl bg-navy px-4 py-2.5 text-white">{m.q}</p>
              <div><p className="max-w-[72ch]">{m.r.p}</p>
                {m.r.items?.length > 0 && <ul className="mt-2 divide-y divide-line border-y border-line">{m.r.items.map((x, j) => <li key={j} className="py-2">{x.id && act(x.id) ? <button className="link" onClick={() => open(x.id)}>{x.t}</button> : <span className="font-medium">{x.t}</span>}{x.s && <span className="block text-sm text-mute">{x.s}</span>}</li>)}</ul>}
                {m.r.fixes && <ul className="mt-2 divide-y divide-line border-y border-line">{m.r.fixes.map((x) => { const a = act(x.id), wait = S.exts.some((e) => e.act === x.id && !e.st); return a && <li key={x.id} className="flex flex-wrap items-center gap-3 py-2.5"><div className="min-w-0 flex-1 basis-60"><button className="link" onClick={() => open(x.id)}>{x.t}</button><p className="text-sm text-mute">Del {fd(x.from)} al {fd(x.to)}. {x.why}</p></div>{wait ? <span className="text-sm text-mute">Por decidir</span> : a.en !== x.from ? <span className="text-sm text-mute">La fecha ya cambió</span> : (can('ask') || canReg(a)) && <button className="btn min-h-9" onClick={() => propose(x)}>Enviar a aprobación</button>}</li> })}</ul>}
                {m.r.tip && <p className="mt-2 text-sm text-mute">{m.r.tip}</p>}</div>
            </div>
          ))}</div>
          <form ref={end} className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(q) }}><input className="field min-w-0 flex-1" aria-label="Tu pregunta" placeholder="Escribe tu pregunta" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn btn-main" aria-label="Preguntar" disabled={!q.trim()}><SendHorizontal size={18} /></button></form>
        </section>
        <section className="panel"><h2 className="mb-2 text-[17px] font-semibold">Preguntas frecuentes</h2><ul className="divide-y divide-line">{QUESTIONS.map((x) => <li key={x}><button className="w-full py-2.5 text-left hover:text-accent" onClick={() => ask(x)}>{x}</button></li>)}</ul></section>
      </div>
    </Page>
  )
}
