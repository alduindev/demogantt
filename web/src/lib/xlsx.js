// Lectura y escritura de Excel (.xlsx) sin servidor.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { add, dn, fitBlocks, valid } from './dates.js'

/* ---------- lectura ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const un = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m))
const attr = (s, n) => s.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`))?.[1]
const texts = (s) => un([...s.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''))
export const colIndex = (ref) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0)
export const colName = (n) => (n > 26 ? colName(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26))

/** Devuelve las hojas como { name, rows }, donde rows[fila][columna] = { v, fill } (índices desde 1). */
export function readXlsx(bytes) {
  let zip
  try { zip = unzipSync(bytes) } catch { throw new Error('El archivo no es un Excel .xlsx válido.') }
  const text = (p) => (zip[p] ? strFromU8(zip[p]) : '')
  const book = text('xl/workbook.xml')
  if (!book) throw new Error('El archivo no es un Excel .xlsx válido.')
  const rels = Object.fromEntries([...text('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\s([^>]*)>/g)].map((m) => [attr(m[1], 'Id'), attr(m[1], 'Target')]))
  const shared = [...text('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]))
  const styles = text('xl/styles.xml')
  const fills = [...(styles.match(/<fills[\s\S]*?<\/fills>/)?.[0] || '').matchAll(/<fill>([\s\S]*?)<\/fill>/g)].map((m) => (/patternType="solid"/.test(m[1]) ? m[1].match(/<fgColor[^>]*rgb="([^"]*)"/)?.[1] || 'tema' : null))
  const xfs = [...(styles.match(/<cellXfs[\s\S]*?<\/cellXfs>/)?.[0] || '').matchAll(/<xf\s([^>]*)>/g)].map((m) => fills[+attr(m[1], 'fillId')] ?? null)
  return [...book.matchAll(/<sheet\s([^>]*)>/g)].map((m) => {
    const target = rels[attr(m[1], 'r:id')] || '', rows = []
    const xml = text(target.startsWith('/') ? target.slice(1) : `xl/${target}`)
    for (const [, at, body = ''] of xml.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attr(at, 'r'), t = attr(at, 't'), raw = body.match(/<v>([\s\S]*?)<\/v>/)?.[1]
      const v = t === 's' ? shared[+raw] : t === 'inlineStr' ? texts(body) : raw == null ? null : t === 'str' ? un(raw) : t === 'e' ? null : Number(raw)
      const r = +ref.replace(/\D/g, '')
      ;(rows[r] ||= [])[colIndex(ref)] = { v: v === '' ? null : v, fill: xfs[+(attr(at, 's') || 0)] ?? null }
    }
    return { name: un(attr(m[1], 'name')), rows }
  })
}

const nrm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
const HEADS = {
  sub: /^suplente$/, out: /^entregable$/,
  code: /^(id unico|codigo|cod\.?|n\.?[°º]?|nro\.?|item|id|wbs|edt)$/, name: /^(actividad(es)?|tarea|nombre|nombre de (la )?(tarea|actividad))$/, parent: /^(actividad padre|padre|subactividad de)$/,
  area: /^(bloque|area|frente|seccion)$/, own: /^responsables?$/, sup: /^supervisor(es)?$/, prio: /^prioridad$/, st: /^(inicio|comienzo|fecha (de )?inicio)$/,
  en: /^(fin|termino|fecha (de )?(fin|finalizacion|termino)|vencimiento)$/, prog: /^(avance|% ?avance|avance %|% completado)$/, req: /^(predecesoras?|dependencias?|depende de)$/,
  conf: /^confidencial$/, bl: /^tramos( de trabajo)?$/,
}
function toDate(v) {
  if (typeof v === 'number') return v > 20000 && v < 80000 ? add('1899-12-30', Math.floor(v)) : ''
  const s = String(v ?? '').trim(), m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  const d = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s.slice(0, 10)
  return valid(d) ? d : ''
}
/** "2027-01-01 a 2027-01-07; 2027-02-01 a 2027-02-07" → [[inicio, fin], …] en orden. */
const toBlocks = (s) => s.split(';').map((x) => x.trim().split(/\s+a\s+/).map(toDate)).filter(([i, f]) => i && f && i <= f).sort(([a], [b]) => (a < b ? -1 : 1))
/** Hoja con encabezados: una fila por actividad. */
function readTable({ rows }) {
  for (let r = 1; r < Math.min(rows.length, 15); r++) {
    const col = {}
    ;(rows[r] || []).forEach((c, i) => { for (const k in HEADS) if (col[k] == null && HEADS[k].test(nrm(c?.v))) { col[k] = i; break } })
    if (col.name == null || col.st == null || col.en == null) continue
    return rows.slice(r + 1).filter((x) => x?.[col.name]?.v != null).map((x) => {
      const g = (k) => x[col[k]]?.v ?? '', t = (k) => String(g(k)).trim(), p = g('prog')
      let st = toDate(g('st')), en = toDate(g('en'))
      if (st && en && en < st) [st, en] = [en, st]
      st ||= en; en ||= st
      return { code: t('code'), name: t('name'), parent: t('parent'), sec: t('area'), own: t('own'), sup: t('sup'), sub: t('sub'), out: t('out'), prio: t('prio'), st, en, bl: fitBlocks(toBlocks(t('bl')), st, en), conf: t('conf') ? /^(si|s|x|1|true|verdadero)$/.test(nrm(t('conf'))) : undefined, prog: typeof p === 'number' ? Math.round(p <= 1 && !/%/.test(rows[r][col.prog].v) ? p * 100 : p) : parseInt(p) || 0, req: t('req').split(/[;,]/).map((q) => q.trim()).filter(Boolean) }
    })
  }
  return null
}

const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const day = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const FR = [53, 65] // BA y BM: franjas celestes que cruzan toda la hoja; son marcas, no trabajo
/**
 * Formato del Gantt de la CCL: las fechas son celdas pintadas desde diciembre.
 * Hoja semanal: cinco columnas por mes desde H. Hoja mensual: una columna por mes desde E.
 */
function readPainted({ rows }, year) {
  const painted = (r, a, b) => { const o = []; for (let i = a; i <= b; i++) if (rows[r]?.[i]?.fill) o.push(i); return o }
  const weekly = rows.some((_, r) => r > 2 && painted(r, 20, 67).length)
  const [from, to] = weekly ? [8, 67] : [5, 17]
  const out = [], count = {}
  let sec = ''
  for (let r = weekly ? 3 : 2; r < rows.length; r++) {
    const [n, name, obj, own] = [1, 2, 3, 4].map((i) => rows[r]?.[i]?.v ?? null)
    if (name == null) continue
    let t = String(name).trim()
    if (Number.isInteger(n)) { sec = t; continue }
    if (n == null && !own && !t.startsWith('-')) continue // títulos
    let cols = painted(r, from, to)
    if (weekly) { const work = new Set(cols.filter((i) => !(FR.includes(i) && rows[r][i].fill === 'FF00B0F0'))); cols = cols.filter((i) => work.has(i) || (work.has(i - 1) && work.has(i + 1))) }
    const bl = []
    for (const i of cols) {
      const k = i - from, mi = 11 + (weekly ? Math.floor(k / 5) : k), y = year + Math.floor(mi / 12), m = (mi % 12) + 1, end = lastDay(y, m), w = k % 5
      const [a, b] = weekly ? [day(y, m, Math.min(1 + 7 * w, end)), day(y, m, w === 4 ? end : Math.min(7 + 7 * w, end))] : [day(y, m, 1), day(y, m, end)]
      const last = bl.at(-1)
      if (last && dn(a) <= dn(last[1]) + 1) { if (b > last[1]) last[1] = b } else bl.push([a, b])
    }
    if (obj && nrm(t) === nrm(sec)) t = `Coordinación general de ${sec.toLowerCase()}`
    count[sec] = (count[sec] || 0) + 1
    const av = weekly ? rows[r][68]?.v : null
    out.push({ code: `${Object.keys(count).indexOf(sec) + 1}.${count[sec]}`, name: t.replace(/\.+$/, '').trim(), parent: '', sec, own: String(own ?? '').trim(), sup: '', prio: '', st: bl[0]?.[0] || '', en: bl.at(-1)?.[1] || '', bl, prog: typeof av === 'number' ? Math.round(av * 100) : 0, req: [] })
  }
  return out
}
/** Actividades de una hoja, sea una tabla con encabezados o el Gantt pintado de la CCL. */
export function readGantt(sheet, year = 2026) {
  const table = readTable(sheet)
  return table ? { kind: 'tabla', items: table } : { kind: 'pintado', items: readPainted(sheet, year) }
}

/* ---------- escritura ---------- */
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** sheets: [{ name, head: [], rows: [[]], widths: [] }]. Las fechas ISO se escriben como fechas de Excel. */
export function writeXlsx(sheets) {
  const used = new Set(), names = sheets.map((s) => { const b = s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28); let n = b, i = 2; while (used.has(n.toLowerCase())) n = `${b} ${i++}`; used.add(n.toLowerCase()); return n })
  const cell = (v, r, c, s) => {
    const ref = `${colName(c + 1)}${r}`
    if (v == null || v === '') return ''
    if (typeof v === 'number') return `<c r="${ref}" s="${s}"><v>${v}</v></c>`
    if (valid(v)) return `<c r="${ref}" s="2"><v>${dn(v) - dn('1899-12-30')}</v></c>`
    return `<c r="${ref}" s="${s || 3}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
  }
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006'
  const files = {
    '[Content_Types].xml': `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${H}<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${H}<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF092442"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`,
  }
  sheets.forEach(({ head, rows, widths = [] }, i) => {
    const w = head.map((h, c) => widths[c] || Math.min(60, Math.max(12, String(h).length + 4, ...rows.slice(0, 200).map((r) => Math.min(60, String(r[c] ?? '').length + 2)))))
    files[`xl/worksheets/sheet${i + 1}.xml`] = `${H}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x, c) => `<col min="${c + 1}" max="${c + 1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${head.map((h, c) => cell(h, 1, c, 1)).join('')}</row>${rows.map((r, n) => `<row r="${n + 2}">${r.map((v, c) => cell(v, n + 2, c, 0)).join('')}</row>`).join('')}</sheetData></worksheet>`
  })
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))
}
