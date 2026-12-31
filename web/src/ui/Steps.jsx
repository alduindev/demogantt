import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CircleAlert } from 'lucide-react'
import { View } from './kit.jsx'

/** Formulario por pasos, dentro de la pantalla.
 *  steps: [{ t: nombre corto, q: pregunta, d: ayuda, check: () => error, sum: [[dato, valor]], body }].
 *  anytime: se puede guardar desde cualquier paso (al editar). save() devuelve un error o nada. */
export default function Steps({ title, onClose, steps, save, saveText, anytime, extra, inline }) {
  const [i, setI] = useState(0), [seen, setSeen] = useState(anytime ? steps.length : 0), [err, setErr] = useState(''), box = useRef(null), first = useRef(true)
  const review = !anytime && steps.length > 1, all = review ? [...steps, { t: 'Revisar', q: 'Revisa antes de guardar', d: 'Si algo no está bien, puedes volver a ese paso.' }] : steps
  const n = Math.min(i, all.length - 1), cur = all[n], last = n === all.length - 1
  const go = (k) => { setErr(''); setI(k); setSeen((s) => Math.max(s, k)) }
  // Al cambiar de paso el cursor queda listo para escribir.
  useEffect(() => {
    if (first.current && inline) { first.current = false; return }
    first.current = false
    const e = box.current?.querySelector('input:not([type=file], [type=checkbox], [type=radio], [type=date], [type=range]), textarea') || box.current?.querySelector('h2')
    e?.focus({ preventScroll: true }); if (!inline) scrollTo({ top: 0 })
  }, [n])
  const bad = (to) => { for (let k = 0; k < to; k++) { const m = steps[k]?.check?.(); if (m) { setI(k); setErr(m); return true } } return false }
  const finish = () => { if (bad(steps.length)) return; const m = save(); if (m) setErr(m) }
  const next = () => { if (!bad(n + 1)) go(n + 1) }
  const jump = (k) => { if (k <= n || !bad(k)) go(k) }
  const form = (
    <form noValidate onChange={() => err && setErr('')} className={inline ? 'grid gap-4 rounded-xl bg-bg p-4' : 'grid items-start gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8'} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); last ? finish() : next() }}>
      {all.length > 1 && <nav aria-label="Pasos" className={inline ? '' : 'lg:sticky lg:top-20'}>
        <p className={`mb-2 text-sm font-medium text-mute ${inline ? '' : 'lg:hidden'}`}>Paso {n + 1} de {all.length}: <b className="font-semibold text-ink">{cur.t}</b></p>
        <ol className={inline ? 'flex gap-1.5' : 'flex gap-1.5 lg:grid lg:gap-1'}>{all.map((s, k) => {
          const done = k !== n && k <= seen && k < steps.length
          return (
            <li key={s.t} className="min-w-0 flex-1">
              <button type="button" disabled={k > seen} aria-current={k === n ? 'step' : undefined} aria-label={`Paso ${k + 1}: ${s.t}`} onClick={() => jump(k)} className={`group w-full text-left ${inline ? '' : 'lg:flex lg:min-h-12 lg:items-center lg:gap-3 lg:rounded-lg lg:px-2 lg:enabled:hover:bg-surface'}`}>
                <span className={`block h-2 rounded-full transition-colors duration-500 ${k <= n ? 'bg-accent' : done ? 'bg-accent/45' : 'bg-line'} ${inline ? '' : 'lg:hidden'}`} />
                {!inline && <><span key={`${done}${k === n}`} className={`popin hidden size-8 shrink-0 place-items-center rounded-full text-sm font-semibold lg:grid ${k === n ? 'bg-accent text-white' : done ? 'bg-done text-white' : 'border border-line bg-surface text-mute'}`}>{done ? <Check size={16} aria-hidden /> : k + 1}</span><span className={`hidden lg:block ${k === n ? 'font-semibold' : done ? '' : 'text-mute'}`}>{s.t}</span></>}
              </button>
            </li>
          )
        })}</ol>
      </nav>}
      <div className={inline ? 'grid gap-4' : 'panel max-w-[720px] sm:p-7'} ref={box}>
        <div key={n} className="step">
          <h2 tabIndex={-1} className={`font-bold text-balance outline-none ${inline ? 'text-[17px]' : 'text-xl sm:text-[22px]'}`}>{cur.q}</h2>
          {cur.d && <p className="mt-1 text-mute">{cur.d}</p>}
          {err && <p key={err} role="alert" className="popup mt-4 flex items-start gap-2 rounded-lg bg-late/10 px-3 py-2.5 font-medium text-late"><CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />{err}</p>}
          <div className={`grid gap-5 ${inline ? 'mt-3' : 'big mt-6'}`}>{review && last ? steps.map((s, k) => (
            <section key={s.t} className="rounded-lg border border-line p-4"><div className="mb-2 flex items-center justify-between gap-3"><h3 className="font-semibold">{s.t}</h3><button type="button" className="link text-accent" onClick={() => go(k)}>Cambiar</button></div>
              <dl className="grid grid-cols-[minmax(90px,130px)_minmax(0,1fr)] gap-x-4 gap-y-1.5">{s.sum.map(([l, v]) => <div key={l} className="contents"><dt className="text-mute">{l}</dt><dd className="font-medium wrap-anywhere">{v || <span className="font-normal text-mute">Sin definir</span>}</dd></div>)}</dl></section>
          )) : cur.body}</div>
        </div>
        <div className={`flex flex-wrap items-center gap-2 ${inline ? '' : 'mt-7 border-t border-line pt-5'}`}>
          {n > 0 && <button type="button" className="btn" onClick={() => go(n - 1)}><ArrowLeft size={16} aria-hidden /> Atrás</button>}
          {!last && <button className={`btn ${anytime ? '' : 'btn-main'}`}>Siguiente <ArrowRight size={16} aria-hidden /></button>}
          {(last || anytime) && <button type={last ? 'submit' : 'button'} onClick={last ? undefined : finish} className="btn btn-main"><Check size={16} aria-hidden /> {saveText}</button>}
          {onClose && <button type="button" className="btn border-transparent bg-transparent" onClick={onClose}>Cancelar</button>}
          {extra && <span className="ml-auto">{extra}</span>}
        </div>
      </div>
    </form>
  )
  return inline ? form : <View bare title={title} onClose={onClose}>{form}</View>
}
/** Opciones grandes con su explicación, para elegir una sin abrir una lista. */
export const Cards = ({ label, value, onChange, items }) => (
  <fieldset className="min-w-0"><legend className="mb-1.5 text-sm font-medium">{label}</legend>
    <div className="grid gap-2 sm:grid-cols-2">{items.map(([k, t, d]) => (
      <label key={k} className="relative cursor-pointer rounded-lg border border-line bg-surface p-3.5 pr-10 transition-[border-color,background-color,scale] duration-300 hover:border-accent active:scale-98 has-checked:border-accent has-checked:bg-accent/8 has-focus-visible:outline-2 has-focus-visible:outline-accent">
        <input type="radio" name={label} className="sr-only" checked={value === k} onChange={() => onChange(k)} />
        <b className="block font-semibold">{t}</b>{d && <span className="block text-sm text-mute">{d}</span>}
        {value === k && <span className="popin absolute top-3 right-3 grid size-5 place-items-center rounded-full bg-accent text-white"><Check size={13} aria-hidden /></span>}
      </label>
    ))}</div>
  </fieldset>
)
/** Interruptor con su explicación. */
export const Toggle = ({ label, hint, checked, onChange }) => <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-line p-3.5"><span><b className="block font-medium">{label}</b>{hint && <span className="block text-sm text-mute">{hint}</span>}</span><input type="checkbox" role="switch" className="switch mt-0.5" checked={checked} onChange={(e) => onChange(e.target.checked)} /></label>
