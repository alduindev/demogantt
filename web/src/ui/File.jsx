import { Download } from 'lucide-react'
import { NOTE, extOf, sampleDoc, sampleFile } from '../lib/sample.js'
import { fdy } from '../lib/dates.js'
import { download, tone } from './kit.jsx'
import logo from '../assets/logo-ccl.webp'

const HUE = { xlsx: 'done', docx: 'accent', pdf: 'late', pptx: 'risk', dwg: 'rev', png: 'obs', jpg: 'obs' }
/** Hoja con la extensión del archivo, del color de su programa. */
export const FileBadge = ({ name }) => { const e = extOf(name); return <span aria-hidden className="grid h-11 w-9 shrink-0 place-items-end rounded-md rounded-tr-xl bg-[color-mix(in_oklab,var(--c)_16%,white)] pb-1" style={tone(HUE[e] || 'pend')}><span className="w-full rounded-xs bg-(--c) text-center text-[10px] leading-4 font-bold text-white uppercase">{e || 'doc'}</span></span> }

const Meta = ({ x }) => <dl className="grid grid-cols-[90px_minmax(0,1fr)] gap-x-3 gap-y-1">{x.meta.map(([k, v]) => <div key={k} className="contents"><dt className="text-mute">{k}</dt><dd>{v}</dd></div>)}</dl>
const Sheet = ({ x }) => {
  const R = [x.head, ...x.rows, ['', '', ''], ...x.meta.slice(0, 4).map(([k, v]) => [k, v, ''])]
  return <div className="overflow-x-auto"><table className="w-full min-w-[420px] border-collapse text-left"><thead><tr className="bg-bg text-center text-mute"><th className="w-8 border border-line" />{['A', 'B', 'C'].map((c) => <th key={c} className="border border-line font-normal">{c}</th>)}</tr></thead><tbody>{R.map((r, i) => <tr key={i} className={i ? '' : 'bg-done font-semibold text-white'}><td className="border border-line bg-bg text-center font-normal text-mute">{i + 1}</td>{r.map((c, j) => <td key={j} className="h-7 border border-line px-2">{c}</td>)}</tr>)}</tbody></table></div>
}
const Paper = ({ x }) => <div className="mx-auto grid max-w-[460px] gap-3 px-5 py-6 sm:px-8"><p className="border-b-2 border-gold pb-2 font-semibold">Cámara de Comercio de Lima</p><p className="text-lg leading-tight font-bold">{x.title}</p><Meta x={x} />{x.text.map((t) => <p key={t}>{t}</p>)}<ol className="grid list-decimal gap-1 pl-5">{x.rows.map((r) => <li key={r[0]}>{r[0]}: {r[2].toLowerCase()}</li>)}</ol></div>
const Slide = ({ x }) => <div className="flex aspect-video flex-col justify-between bg-navy p-5 text-white sm:p-7"><img src={logo} alt="" className="h-6 w-auto self-start sm:h-8" /><div><p className="text-xl leading-tight font-bold text-balance sm:text-2xl">{x.title}</p><p className="mt-2 text-gold">{x.event}</p></div><p className="text-white/80">{x.meta[2][1]}</p></div>
const Poster = ({ x }) => <div className="mx-auto flex aspect-square max-w-[320px] flex-col justify-between bg-accent p-6 text-white"><img src={logo} alt="" className="h-7 w-auto self-start" /><div><p className="text-4xl leading-none font-bold" style={{ fontStretch: '112%' }}>{x.event}</p><p className="mt-3">{x.title}</p></div>{x.day && <p className="self-start rounded-md bg-gold px-2.5 py-1 font-semibold text-navy">{fdy(x.day)}</p>}</div>
/** Plano genérico: no representa el recinto real. */
const Plan = ({ x }) => (
  <svg viewBox="0 0 480 270" className="w-full bg-navy" role="img" aria-label={`Plano de ejemplo: ${x.title}`}>
    <g fill="none" stroke="#fff" strokeOpacity=".9"><rect x="20" y="20" width="440" height="205" strokeWidth="2" />{Array.from({ length: 24 }, (_, i) => <rect key={i} x={40 + (i % 8) * 51} y={[40, 104, 142][Math.floor(i / 8)]} width="42" height="32" stroke={i % 5 ? '#fff' : '#ffc325'} />)}<path d="M210 225v-14h60v14M40 200h110M330 200h110" strokeDasharray="5 4" /></g>
    <g fill="#fff" fontSize="11"><text x="222" y="207">Ingreso</text><text x="20" y="246">{x.title.slice(0, 52)}</text><text x="20" y="261" fillOpacity=".75">Plano de ejemplo, sin escala</text></g>
  </svg>
)
/** Vista previa de un archivo de demostración, dentro de la misma pantalla. */
export default function File({ d }) {
  const x = sampleDoc(d), e = extOf(d.name), Body = { xlsx: Sheet, pptx: Slide, dwg: Plan, png: Poster, jpg: Poster }[e] || Paper
  return (
    <figure className="popup mt-3 overflow-hidden rounded-lg border border-line bg-white text-sm">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-bg px-3 py-2"><span className="font-medium">{NOTE}</span><button type="button" className="btn min-h-9" onClick={async () => download(...(await sampleFile(d)))}><Download size={15} /> {['xlsx', 'docx', 'pdf'].includes(e) ? 'Descargar' : 'Descargar copia en PDF'}</button></figcaption>
      <Body x={x} />
    </figure>
  )
}
