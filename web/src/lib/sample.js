// Archivos de demostración: se arman al vuelo con los datos de la actividad y siempre dicen que lo son.
import { strToU8, zipSync } from 'fflate'
import { act, project } from './engine.js'
import { fdy } from './dates.js'
import { writeXlsx } from './xlsx.js'

export const NOTE = 'Archivo de demostración, sin valor oficial'
export const extOf = (name) => (/\.([a-z0-9]{2,5})$/i.exec(name || '')?.[1] || '').toLowerCase()
export const sizeOf = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('es-PE', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1000))} KB`)
/** Lo simulado se puede abrir; de lo que sube una persona solo se guardan los datos. */
export const isDemo = (d) => d.kind === 'file' && (d.demo || !d.man)

export function sampleDoc(d) {
  const a = act(d.act), p = project(a.p), who = a.own.join(', ') || 'Por asignar'
  return {
    title: a.name, event: p.name, day: p.event,
    meta: [['Evento', p.name], ['Área', a.area], ['Responsable', who], ['Supervisa', a.sup || 'Por asignar'], ['Plazo', a.st ? `${fdy(a.st)} a ${fdy(a.en)}` : 'Sin fecha'], ['Versión', `${d.v}, presentada el ${fdy(d.d)}`]],
    text: [`Este documento corresponde a la actividad “${a.name}” de ${p.name}.`, a.desc || `Reúne lo trabajado por ${who} para el área de ${a.area} y se presenta para revisión.`],
    head: ['Paso', 'A cargo', 'Situación'],
    rows: [['Reunir la información necesaria', who, 'Listo'], ['Preparar la propuesta', who, 'Listo'], ['Revisar con el área', a.sup || a.area, 'Listo'], ['Presentar para aprobación', who, d.st === 'ok' ? 'Aprobado' : 'En revisión']],
  }
}
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c])
function docx(x) {
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', P = 'http://schemas.openxmlformats.org/package/2006', W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
  const p = (t, sz = 22, b = false) => `<w:p><w:pPr><w:spacing w:after="140"/></w:pPr><w:r><w:rPr>${b ? '<w:b/>' : ''}<w:color w:val="092442"/><w:sz w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p>`
  return zipSync(Object.fromEntries(Object.entries({
    '[Content_Types].xml': `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    '_rels/.rels': `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/document.xml': `${H}<w:document xmlns:w="${W}"><w:body>${p(NOTE, 18)}${p(x.title, 36, true)}${x.meta.map(([k, v]) => p(`${k}: ${v}`)).join('')}${x.text.map((t) => p(t)).join('')}${x.rows.map(([a, b, c]) => p(`${a}. ${b}. ${c}.`)).join('')}</w:body></w:document>`,
  }).map(([k, v]) => [k, strToU8(v)])))
}
async function pdf(x) {
  const { jsPDF } = await import('jspdf'), doc = new jsPDF(), line = (t, y, size = 11, bold) => { doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size); const L = doc.splitTextToSize(t, 174); doc.text(L, 18, y); return y + L.length * size * 0.45 + 3 }
  doc.setFillColor(9, 36, 66).rect(0, 0, 210, 16, 'F').setTextColor(255).setFontSize(10).text(NOTE, 18, 10).setTextColor(9, 36, 66)
  let y = line(x.title, 32, 18, true) + 3
  for (const [k, v] of x.meta) y = line(`${k}: ${v}`, y)
  y += 4; for (const t of x.text) y = line(t, y)
  y += 4; for (const r of x.rows) y = line(`${r[0]}. ${r[1]}. ${r[2]}.`, y)
  return doc.output('blob')
}
/** [contenido, nombre, tipo]. Excel, Word y PDF salen en su formato; lo demás, como copia en PDF. */
export async function sampleFile(d) {
  const x = sampleDoc(d), e = extOf(d.name)
  if (e === 'xlsx') return [writeXlsx([{ name: 'Demostración', head: x.head, rows: [...x.rows, ['', '', ''], ...x.meta.map(([k, v]) => [k, v, '']), [NOTE, '', '']] }]), d.name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
  if (e === 'docx') return [docx(x), d.name, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
  return [await pdf(x), d.name.replace(/\.[a-z0-9]+$/i, '') + '.pdf', 'application/pdf']
}
/** Lo que sube una persona se puede volver a abrir mientras no cierre la página. */
export const uploads = new Map()
