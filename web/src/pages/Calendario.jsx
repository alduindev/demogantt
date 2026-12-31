import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { S, isMine, leaves, me, project, projects, status, visible } from '../lib/engine.js'
import { add, dow, fdl, pd } from '../lib/dates.js'
import { ActList, Filters, Page, Panel, Tabs, applyFilters, tone, useFilters, useUI } from '../ui/kit.jsx'

export default function Calendario() {
  const { open } = useUI(), u = me(), [f, set] = useFilters(), [month, setM] = useState(''), [picked, setSel] = useState(''), m = month || S.day.slice(0, 7), sel = picked || S.day, [own, setOwn] = useState(u.role === 'res')
  const all = leaves(visible()).filter((a) => a.en), L = applyFilters(all, f).filter((a) => !own || isMine(a, u))
  const by = {}, start = {}
  L.forEach((a) => { (by[a.en] ||= []).push(a); (start[a.st] ||= []).push(a) })
  const first = `${m}-01`, from = add(first, -((dow(first) + 6) % 7)), days = Array.from({ length: 42 }, (_, i) => add(from, i)), last = days[35].slice(0, 7) !== m ? days.slice(0, 35) : days
  const go = (n) => { const d = pd(first); setM(`${new Date(d.getFullYear(), d.getMonth() + n, 1).getFullYear()}-${String(new Date(d.getFullYear(), d.getMonth() + n, 1).getMonth() + 1).padStart(2, '0')}`) }
  const events = Object.fromEntries((S.cur ? [project(S.cur)] : projects()).filter((p) => p.event).map((p) => [p.event, p.name])), name = pd(first).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
  return (
    <Page title="Calendario" sub="Vencimientos por día. Toca un día para ver qué vence y qué empieza.">
      <Filters f={f} set={set} L={all} extra={u.role !== 'vis' && <Tabs label="Alcance" value={own ? 'm' : 't'} onChange={(k) => setOwn(k === 'm')} items={[['t', 'Todas'], ['m', 'Mías']]} />} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <Panel>
          <div className="mb-3 flex items-center gap-2"><h2 className="mr-auto text-lg font-semibold first-letter:uppercase">{name}</h2><button className="btn" onClick={() => { setM(''); setSel('') }}>Hoy</button><button className="btn px-2.5" aria-label="Mes anterior" onClick={() => go(-1)}><ChevronLeft size={18} /></button><button className="btn px-2.5" aria-label="Mes siguiente" onClick={() => go(1)}><ChevronRight size={18} /></button></div>
          <div className="grid grid-cols-7 text-sm text-mute">{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => <span key={d} className="pb-1.5 pl-1.5">{d}</span>)}</div>
          <div className="grid grid-cols-7 border-t border-l border-line">{last.map((d) => {
            const A = by[d] || [], out = d.slice(0, 7) !== m
            return (
              <div key={d} className={`min-h-16 min-w-0 border-r border-b border-line sm:min-h-26 ${sel === d ? 'bg-bg' : ''}`}>
                <button onClick={() => setSel(d)} aria-pressed={sel === d} aria-label={`${fdl(d)}, ${A.length} vencimientos`} className="flex w-full items-center gap-1 p-1 text-left text-sm hover:bg-bg"><span className={`grid size-6 place-items-center rounded-full tabular-nums ${d === S.day ? 'bg-ink font-semibold text-bg' : out ? 'text-mute/60' : ''}`}>{+d.slice(8)}</span>{A.length > 0 && <span className="chip px-1.5 sm:hidden" style={tone(status(A[0]))}>{A.length}</span>}</button>
                {events[d] && <p className="mx-1 mb-1 truncate rounded bg-gold px-1.5 text-[13px] font-semibold text-navy" title={events[d]}>{events[d]}</p>}
                <div className="hidden gap-1 px-1 pb-1 sm:grid">{A.slice(0, 2).map((a) => <button key={a.id} onClick={() => open(a.id)} title={a.name} className="chip block w-full truncate px-1.5 text-left" style={tone(status(a))}>{a.name}</button>)}{A.length > 2 && <button className="px-1.5 text-left text-[13px] text-mute hover:underline" onClick={() => setSel(d)}>{A.length - 2} más</button>}</div>
              </div>
            )
          })}</div>
        </Panel>
        <Panel title={fdl(sel)} className="[&_h2]:first-letter:uppercase"><h3 className="font-semibold">Vencen</h3><ActList key={sel} items={by[sel] || []} empty="Nada vence este día." /><h3 className="mt-4 font-semibold">Empiezan</h3><ActList key={`i${sel}`} items={start[sel] || []} empty="Nada empieza este día." /></Panel>
      </div>
    </Page>
  )
}
