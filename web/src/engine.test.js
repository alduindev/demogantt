import test from 'node:test'
import assert from 'node:assert/strict'
const mem = {}
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v } }
const E = await import('./lib/engine.js'), A = await import('./lib/analysis.js'), B = await import('./lib/assistant.js'), X = await import('./lib/xlsx.js'), R = await import('./lib/export.js')
const { STATUS, OPEN } = await import('./lib/model.js'), { add } = await import('./lib/dates.js')
E.start()
const zero = E.S
const as = (name) => { const u = E.S.users.find((x) => x.name === name); E.login(u.id); return u }
const fresh = (name) => { E.reset(true); return as(name) }
const make = (f = {}) => { const r = E.saveAct(null, { name: 'Prueba', desc: '', area: 'Marketing', sec: 'Marketing', own: ['Marketing'], sup: 'Jefatura de Marketing', prio: 'media', st: OPEN, en: add(OPEN, 10), req: [], out: [{ id: 1, name: 'Informe', mode: 'dig', fmt: 'PDF' }], conf: false, up: null, ...f }); assert.ok(!r.err, r.err); return E.act(r.id) }

test('empieza en 0 y se llena al simular hasta el final', () => {
  assert.ok(zero.zero); assert.equal(zero.cur, null)
  for (const k of ['projects', 'acts']) assert.equal(zero[k].length, 0, k)
  for (const k of ['dels', 'daily', 'alerts', 'hist', 'exts']) assert.equal(zero[k].length, 0, k)
  E.reset(); as('Administrador'); assert.ok(E.atZero()); assert.equal(E.summary(E.visible()).real, 0)
  for (const k of Object.keys(R.REPORTS)) R.build(k, E.visible())
  E.advance(1); assert.equal(E.S.projects.length, 1); const few = E.visible().length; assert.ok(few > 0 && few < 30, 'el plan entra poco a poco'); E.advance(30); assert.equal(E.visible().length, 233)
  const seen = []; for (let i = 0; i < 12; i++) { E.advance(30); const k = E.summary(E.visible()); seen.push(k.c.done); if (process.env.VER) console.log(E.S.day, JSON.stringify(k.c), Math.round(k.real), Math.round(k.plan), E.S.alerts.length) }
  assert.ok(seen.every((n, i) => !i || n >= seen[i - 1])); assert.ok(seen[0] < seen[5] && seen[5] < seen[11])
})
test('cada archivo simulado se puede abrir y dice que es de demostración', async () => {
  const F = await import('./lib/sample.js'); fresh('Administrador')
  const D = E.S.dels.filter(F.isDemo), one = (e) => D.find((d) => F.extOf(d.name) === e); assert.ok(D.length > 50)
  const [x, n] = await F.sampleFile(one('xlsx')); assert.match(n, /xlsx$/); assert.ok(JSON.stringify(X.readXlsx(x)).includes(F.NOTE))
  const [w] = await F.sampleFile(one('docx')); assert.equal(String.fromCharCode(w[0], w[1]), 'PK'); if (process.env.OUT) (await import('node:fs')).writeFileSync(`${process.env.OUT}/demo.docx`, w)
  const [p, pn] = await F.sampleFile(one('dwg')); assert.match(pn, /pdf$/); assert.ok(p.size > 1000)
})
test('abre con las 233 actividades del Gantt y trabajo en curso', () => {
  fresh('Administrador')
  const k = E.summary(E.visible())
  assert.equal(E.S.day, OPEN); assert.equal(k.n, 233)
  for (const s of ['late', 'risk', 'obs', 'rev', 'pro', 'done']) assert.ok(k.c[s] > 0, `sin actividades en ${STATUS[s]}`)
  assert.ok(E.pendingExts().length > 0)
})
test('cada perfil ve y hace solo lo que le corresponde', () => {
  fresh('Directorio')
  assert.ok(E.visible().length > 0 && E.visible().every((a) => !a.conf), 'el visualizador no ve información confidencial')
  const rev = E.S.dels.find((d) => d.st === 'rev')
  assert.match(E.judge(rev, 'ok'), /no puede/); assert.equal(rev.st, 'rev')
  assert.ok(E.saveAct(null, {}).err); assert.match(E.setRules({ lead: 1 }), /Solo quien/)
  as('Marketing'); assert.ok(E.visible().every((a) => E.isMine(a)))
  as('Jefatura de Marketing'); assert.ok(E.S.acts.filter((a) => a.area !== 'Marketing').every((a) => !E.canJudge(a)))
  as('Coordinación de ferias'); assert.match(E.judge(rev, 'ok'), /no puede/)
})
test('llegar a 100% no completa: hace falta aprobar el entregable', () => {
  fresh('Coordinación de ferias')
  const a = make()
  as('Marketing'); E.saveDaily(a, { prog: 100, kind: '', inc: '' })
  assert.equal(a.done, ''); assert.notEqual(E.status(a), 'done')
  E.submit(a, a.out[0], { kind: 'file', name: 'v1.pdf' }); assert.equal(E.status(a), 'rev')
  as('Jefatura de Marketing'); const d = E.lastDel(a)
  assert.match(E.judge(d, 'obs', ''), /Escribe/); E.judge(d, 'obs', 'Falta el anexo'); assert.equal(E.status(a), 'obs')
  as('Marketing'); E.submit(a, a.out[0], { kind: 'file', name: 'v2.pdf' }); assert.equal(E.lastDel(a).v, 2)
  as('Jefatura de Marketing'); E.judge(E.lastDel(a), 'ok'); assert.equal(E.status(a), 'done')
  assert.ok(E.S.hist.filter((h) => h.act === a.id).length >= 6)
})
test('un entregable físico exige recepción conforme', () => {
  fresh('Coordinación de ferias')
  const a = make({ out: [{ id: 1, name: 'Brochures', mode: 'fis', fmt: 'Material publicitario' }] })
  as('Marketing'); E.submit(a, a.out[0], { kind: 'phys', name: '500 brochures' })
  as('Jefatura de Marketing'); const d = E.lastDel(a)
  assert.match(E.judge(d, 'ok'), /recepción/)
  E.receive(d, { by: 'Almacén', d: OPEN, ok: true, note: '', img: '' }); E.judge(d, 'ok'); assert.ok(a.done)
})
test('la ampliación cambia la fecha solo al aprobarse', () => {
  fresh('Coordinación de ferias')
  const a = make(), old = a.en, to = add(old, 5)
  as('Marketing'); E.askExtension(a, to, 'Proveedor'); assert.equal(a.en, old)
  const e = E.pendingExts([a])[0]; assert.match(E.settleExt(e, true, ''), /no puede/); assert.equal(a.en, old)
  as('Coordinación de ferias'); E.settleExt(e, true, ''); assert.equal(a.en, to)
})
test('dependencias: sin ciclos, y un retraso se propaga', () => {
  fresh('Coordinación de ferias')
  const a = make(), b = make({ name: 'Siguiente', st: add(OPEN, 11), en: add(OPEN, 15), req: [a.id] })
  assert.match(E.saveAct(a.id, { ...a, req: [b.id] }).err, /ciclo/)
  assert.deepEqual(A.impact(a, 3).list.map((x) => [x.a.id, x.d]), [[b.id, 3]])
})
test('subactividades: el avance y las fechas suben a la principal', () => {
  fresh('Coordinación de ferias')
  const p = make(); make({ name: 'Sub 1', up: p.id }); const b = make({ name: 'Sub 2', up: p.id, en: add(OPEN, 30) })
  E.logDaily(b, { prog: 50, kind: '' }); assert.equal(E.progress(p), 25); assert.equal(p.en, add(OPEN, 30))
})
test('el asistente responde todas las preguntas sin cambiar datos ni mostrar lo confidencial', () => {
  for (const who of ['Administrador', 'Gerencia General', 'Coordinación de ferias', 'Marketing', 'Directorio']) {
    fresh(who)
    const before = JSON.stringify(E.S), hidden = new Set(E.S.acts.filter((a) => !E.canSee(a)).map((a) => a.id))
    for (const q of [...B.QUESTIONS, '¿Cómo va Marketing?']) { const r = B.answer(q); assert.ok(r.p && !/undefined|NaN|No entendí/.test(JSON.stringify(r)), q); for (const i of [...(r.items || []), ...(r.fixes || [])]) assert.ok(!hidden.has(i.id), q) }
    assert.equal(JSON.stringify(E.S), before)
  }
})
test('los retrasos escalan según las reglas', () => {
  fresh('Coordinación de ferias')
  const a = make({ st: add(OPEN, -5), en: OPEN }), b = make({ name: 'Urgente', prio: 'alta', st: add(OPEN, -5), en: OPEN }); E.advance(7)
  const L = E.S.alerts.filter((n) => n.act === a.id && n.type === 'late')
  const days = (x) => E.S.alerts.filter((n) => n.act === x.id && n.type === 'late').map((n) => [n.d, n.to.includes('Gerencia General')])
  assert.deepEqual(L.map((n) => n.level), [3, 2]); assert.ok(L.every((n) => n.to.includes('Coordinación de ferias')))
  assert.deepEqual(days(a), [[add(OPEN, 3), true], [add(OPEN, 1), false]].map(([d, g]) => [d, g && L[0].to.includes('Gerencia General')]))
  assert.deepEqual(days(b).map(([d]) => d), [add(OPEN, 1)]); assert.ok(L[0].to.includes('Jefatura de Marketing'))
})
test('avisos del plan: inicio, 7, 3 y 1 días antes, y el día del vencimiento con el suplente', () => {
  fresh('Coordinación de ferias')
  const a = make({ st: add(OPEN, 1), en: add(OPEN, 10), sub: 'Teresa' }); E.advance(10)
  const L = E.S.alerts.filter((n) => n.act === a.id && ['start', 'soon'].includes(n.type)).reverse()
  assert.deepEqual(L.map((n) => n.d), [1, 3, 7, 9, 10].map((n) => add(OPEN, n)))
  assert.deepEqual(L.map((n) => n.to.includes('Teresa')), [false, false, false, false, true])
})
test('estados del plan: riesgo por 20 puntos o por 7 días sin entregable, y sin datos', () => {
  fresh('Coordinación de ferias')
  const near = make({ en: add(OPEN, 7) }), far = make({ en: add(OPEN, 8) }), slow = make({ st: add(OPEN, -20), en: add(OPEN, 79) }), alone = make({ own: [], en: add(OPEN, 30) })
  assert.equal(E.status(near), 'risk'); assert.equal(E.status(far), 'pro'); assert.equal(E.status(alone), 'nodate')
  assert.equal(E.expected(slow), 21); assert.equal(E.status(slow), 'risk'); slow.prog = 2; assert.equal(E.status(slow), 'pro')
})
test('KPIs del plan: cuentan la entrega, no la demora de quien aprueba', () => {
  fresh('Coordinación de ferias')
  const a = make({ en: OPEN }), b = make({ en: OPEN, prio: 'alta' }), K = (k) => A.kpis([a, b]).find((x) => x.key === k)
  assert.equal(K('time').ok, null)
  as('Marketing'); E.submit(a, a.out[0], { kind: 'file', name: 'v1.pdf' }); E.S.day = add(OPEN, 4)
  as('Jefatura de Marketing'); E.judge(E.lastDel(a), 'ok')
  assert.equal(E.lag(a), 0); assert.equal(E.lag(b), 4)
  assert.equal(K('time').show, '50%'); assert.equal(K('late').ok, false); assert.equal(K('lag').ok, false); assert.equal(K('proof').show, '100%'); assert.equal(K('data').show, '100%')
})
test('reportes, y el Gantt exportado se puede volver a importar', async () => {
  fresh('Administrador')
  for (const k of Object.keys(R.REPORTS)) { const r = R.build(k, E.visible()); assert.ok(r.sections.length); assert.ok(!/undefined|NaN/.test(JSON.stringify(r)), k) }
  const [bytes] = R.toExcel(R.build('gantt', E.visible())), back = X.readGantt(X.readXlsx(bytes)[0]).items
  assert.equal(back.length, 233)
  E.visible().forEach((a, i) => { assert.equal(back[i].name, a.name); assert.equal(back[i].st, a.st); assert.equal(back[i].en, a.en) })
  if (process.env.OUT) {
    const { writeFileSync } = await import('node:fs')
    for (const k of Object.keys(R.REPORTS)) { const r = R.build(k, E.visible()); writeFileSync(`${process.env.OUT}/${k}.xlsx`, R.toExcel(r)[0]); writeFileSync(`${process.env.OUT}/${k}.pdf`, Buffer.from(await (await R.toPdf(r))[0].arrayBuffer())) }
  }
})
const form = (a) => structuredClone(Object.fromEntries(['name', 'desc', 'area', 'sec', 'own', 'sup', 'prio', 'st', 'en', 'req', 'out', 'conf', 'up'].map((k) => [k, a[k]])))
const approve = (a, o) => { E.submit(a, o, { kind: 'file', name: 'v1.pdf' }); E.judge(E.lastDel(a, o.id), 'ok') }
/** Exporta el Gantt, lo importa en un proyecto nuevo y devuelve [originales, copias]. */
const roundTrip = (edit = (x) => x) => {
  const L = E.visible(), [bytes] = R.toExcel(R.build('gantt', L)), items = X.readGantt(X.readXlsx(bytes)[0]).items.map(edit)
  const { id } = E.saveProject(null, { name: 'Copia', desc: '', st: L[0].st, en: '2027-12-01', event: '', coord: '' })
  E.importActs(id, items)
  return [L, E.S.acts.filter((a) => a.p === id), id]
}
test('reimportar el Gantt conserva lo confidencial', () => {
  fresh('Administrador')
  const x = E.visible().find((a) => !a.conf); E.saveAct(x.id, { ...form(x), conf: true }) // marcada a mano, sin palabra clave
  const [L, C, id] = roundTrip()
  assert.ok(L.some((a) => a.conf)); assert.deepEqual(C.map((a) => a.conf), L.map((a) => a.conf))
  as('Directorio'); E.setProject(id); assert.ok(E.visible().length > 0 && E.visible().every((a) => !a.conf))
  fresh('Administrador')
  const [M, D] = roundTrip((i) => ({ ...i, conf: undefined })) // archivo sin la columna
  assert.deepEqual(D.map((a) => a.conf), M.map((a) => a.conf))
})
test('reimportar el Gantt conserva las pausas y el avance esperado', () => {
  fresh('Administrador')
  const [L, C] = roundTrip()
  assert.ok(L.some((a) => a.bl.length > 1)); assert.deepEqual(C.map((a) => a.bl), L.map((a) => a.bl)); assert.deepEqual(C.map((a) => E.expected(a)), L.map((a) => E.expected(a)))
})
test('quitar lo único pendiente completa la actividad', () => {
  fresh('Administrador')
  const o = (id) => ({ id, name: `Informe ${id}`, mode: 'dig', fmt: 'PDF' }), a = make({ out: [o(1), o(2)] })
  approve(a, a.out[0]); assert.equal(a.done, '')
  E.saveAct(a.id, { ...form(a), out: [o(1)] }); assert.equal(E.status(a), 'done')
  const p = make(), x = make({ up: p.id }), y = make({ up: p.id })
  approve(x, x.out[0]); assert.equal(p.done, '')
  E.removeAct(y.id); assert.equal(E.status(p), 'done')
  const q = make(), z = make({ up: q.id }); E.removeAct(z.id); assert.equal(q.done, '', 'sin subactividades, sigue exigiendo su entregable')
})
test('aprobar una ampliación nunca acorta el plazo', () => {
  fresh('Administrador')
  const a = make(); E.askExtension(a, add(a.en, 5), 'Proveedor')
  const e = E.pendingExts([a])[0], later = add(a.en, 20)
  E.saveAct(a.id, { ...form(a), en: later })
  assert.match(E.settleExt(e, true, ''), /no ampliaría/); assert.equal(a.en, later); assert.equal(e.st, '')
  E.settleExt(e, false, ''); assert.equal(e.st, 'no'); assert.equal(a.en, later)
})
test('el supervisor propuesto sigue al usuario renombrado', () => {
  fresh('Administrador')
  assert.equal(E.defaultSup('Marketing'), 'Jefatura de Marketing'); assert.equal(E.defaultSup('Comercial'), 'Coordinación de ferias')
  for (const [old, name] of [['Jefatura de Marketing', 'Ana'], ['Coordinación de ferias', 'Luis']]) { const u = E.S.users.find((x) => x.name === old); E.saveUser(u.id, { ...u, name }) }
  assert.equal(E.defaultSup('Marketing'), 'Ana'); assert.equal(E.defaultSup('Comercial'), 'Luis')
  const [, C] = roundTrip((i) => ({ ...i, sup: '' })); assert.ok(C.every((a) => E.S.users.some((u) => u.name === a.sup)))
  E.advance(30); assert.ok(E.S.dels.filter((d) => d.j && d.j.d > OPEN).every((d) => E.S.users.some((u) => u.name === d.j.by)))
})
test('seis meses de simulación no rompen nada y caben en el navegador', () => {
  fresh('Administrador'); E.advance(180)
  assert.ok(E.S.acts.every((a) => STATUS[E.status(a)] && a.prog >= 0 && a.prog <= 100)); assert.ok(JSON.stringify(E.S).length < 2e6)
})
test('ningún reporte muestra NaN ni undefined, tampoco con actividades sin fecha', () => {
  fresh('Administrador')
  for (const k of Object.keys(R.REPORTS)) for (const s of R.build(k, E.visible()).sections) for (const r of s.rows) for (const v of r) assert.ok(v !== undefined && !Number.isNaN(v) && !/NaN|undefined/.test(v), `${k}, ${s.title}: ${r[0]}`)
})
test('quien solo tiene un proyecto entra a ese proyecto, no a uno ajeno', () => {
  fresh('Administrador'); const old = E.S.cur
  const p = E.saveProject(null, { name: 'Otra feria', desc: '', st: OPEN, en: add(OPEN, 60), event: '', coord: '' })
  E.saveUser(null, { name: 'Solo Otra', mail: '', role: 'vis', area: '', on: true, pr: [p.id] })
  E.setProject(old); as('Solo Otra'); assert.equal(E.S.cur, p.id)
})
test('una ampliación pendiente deja de contar cuando la actividad ya se cumplió', () => {
  fresh('Administrador'); const a = make({ own: ['Marketing'] })
  E.askExtension(a, add(a.en, 5), 'Falta un dato'); assert.equal(E.pendingExts().filter((e) => e.act === a.id).length, 1)
  E.submit(a, a.out[0], { kind: 'file', name: 'x.pdf' }); assert.equal(a.prog, 100, 'con todo presentado el avance es 100')
  E.judge(E.lastDel(a, 1), 'ok'); assert.ok(a.done); const en = a.en
  assert.equal(E.pendingExts().filter((e) => e.act === a.id).length, 0)
  E.settleExt(E.S.exts.find((e) => e.act === a.id), true, ''); assert.equal(a.en, en)
})
test('reiniciar olvida los archivos subidos, para no mezclarlos con otros', async () => {
  const { uploads } = await import('./lib/sample.js'); fresh('Administrador'); const a = make()
  E.submit(a, a.out[0], { kind: 'file', name: 'x.pdf', file: {} }); assert.equal(uploads.size, 1)
  E.reset(); assert.equal(uploads.size, 0)
})
test('los demás responden a lo que uno ingresa', () => {
  fresh('Administrador')
  const a = make({ own: ['Turin'], area: 'Operaciones', sec: 'Operaciones', sup: 'Coordinación de ferias' }); E.advance(45)
  assert.ok(a.done, 'una actividad creada a mano la trabaja su responsable y la aprueba gerencia'); assert.ok(E.S.hist.some((h) => h.act === a.id && h.user === 'Turin'))
  const b = make({ st: E.S.day, en: add(E.S.day, 60) }); E.askUpdate(b); E.advance(5)
  assert.ok(E.S.alerts.some((n) => n.act === b.id && n.type === 'upd' && n.to.includes('Administrador')), 'responde al pedido de avance')
  as('Marketing'); const c = E.S.acts.find((x) => x.own.includes('Marketing') && !x.done && !E.kids(x).length && x.id === b.id)
  E.saveDaily(c, { prog: 40, done: 'x', todo: '', kind: 'Bloqueo', inc: 'Falta la firma', why: '', next: '', evid: '' }); E.advance(12)
  assert.equal(c.prog, 40, 'lo que lleva la persona conectada no se mueve solo'); assert.ok(!E.blocked(c), 'alguien ayuda a resolver el bloqueo')
  E.submit(c, c.out[0], { kind: 'file', name: 'x.pdf' }); const d = E.lastDel(c, 1); E.comment(d, '¿Está bien así?'); E.advance(15)
  assert.notEqual(d.st, 'rev', 'gerencia revisa lo presentado'); assert.ok(d.com.some((x) => x.by !== 'Marketing'), 'y contesta el comentario')
  as('Gerencia General'); const e = make2(); E.advance(10); assert.equal(e.st, 'rev', 'lo que espera a la persona conectada se queda esperando')
})
const make2 = () => { as('Administrador'); const a = make({ own: ['Turin'], area: 'Operaciones', sec: 'Operaciones', st: E.S.day, en: add(E.S.day, 40) }); const d = (E.submit(a, a.out[0], { kind: 'file', name: 'y.pdf' }), E.lastDel(a, 1)); as('Gerencia General'); return d }
test('cualquier evento: la plantilla se ajusta a sus fechas y se arma al simular', () => {
  E.reset(); as('Administrador'); const st = E.S.day
  assert.ok(E.saveAct(null, { name: 'x' }).err, 'sin proyecto no se crean actividades')
  assert.ok(E.saveProject(null, { name: 'Mal', desc: '', st, en: add(st, 9), event: add(st, 20), coord: '' }).err)
  for (const [plan, n] of [['feria', 233], ['congreso', 23], ['corto', 12]]) for (const days of [20, 200, 600]) {
    const f = { name: `${plan} ${days}`, desc: '', st, en: add(st, days + 10), event: add(st, days), coord: 'Coordinación de ferias', plan }, p = E.project(E.saveProject(null, f).id)
    assert.equal(E.planLeft(p).n, n); assert.ok(E.isEmpty(p)); E.growNow(p); assert.equal(E.planLeft(p), null)
    const A = E.S.acts.filter((a) => a.p === p.id); assert.equal(A.length, n)
    for (const a of A) { assert.ok(a.sup && (plan === 'feria' || a.own.length), a.name); if (a.st) assert.ok(a.st >= p.st && a.en <= p.en && a.st <= a.en && a.bl[0][0] === a.st && a.bl.at(-1)[1] === a.en, a.name); assert.ok(a.req.every((r) => E.act(r).p === p.id) && !E.makesCycle(a.id, a.req)) }
    assert.ok(A.some((a) => a.req.length))
  }
})
test('con las fechas originales, la plantilla de feria es igual al Gantt', () => {
  fresh('Administrador'); const L = E.S.acts.filter((a) => a.p === 1), src = E.project(1)
  const id = E.saveProject(null, { name: 'Copia', desc: '', st: src.st, en: src.en, event: src.event, coord: src.coord, plan: 'feria' }).id; E.growNow(E.project(id))
  const by = Object.fromEntries(E.S.acts.filter((a) => a.p === id).map((a) => [a.code + a.name, a])); for (const a of L.filter((x) => !E.S.exts.some((e) => e.act === x.id))) assert.deepEqual(by[a.code + a.name].bl, a.bl)
})
test('copiar el plan de otro proyecto trae subactividades y dependencias, sin avances', () => {
  E.reset(); as('Administrador'); const st = E.S.day, one = E.saveProject(null, { name: 'A', desc: '', st, en: add(st, 60), event: '', coord: '' }).id; E.setProject(one)
  const f = { sup: 'Coordinación de ferias', st, en: add(st, 9) }, a = make(f), b = make({ ...f, req: [a.id] }), c = make({ ...f, up: b.id }); E.saveDaily(a, { prog: 50, done: 'x' })
  const two = E.saveProject(null, { name: 'B', desc: '', st: add(st, 100), en: add(st, 160), event: '', coord: '', plan: String(one) }).id; E.advance(5)
  const B = E.S.acts.filter((x) => x.p === two); assert.equal(B.length, 3); assert.equal(B.filter((x) => x.up).length, 1); assert.equal(B.filter((x) => x.req.length).length, 1); assert.ok(B.every((x) => !x.prog)); assert.ok(B.some((x) => x.st === add(st, 100)))
})
test('sin ningún proyecto, todos los perfiles y reportes funcionan', () => {
  for (const n of ['Administrador', 'Gerencia General', 'Coordinación de ferias', 'Directorio', 'Ibarra']) { E.reset(); as(n); for (const k of Object.keys(R.REPORTS)) R.build(k, E.visible()); B.answer('¿Cómo va el proyecto?'); E.advance(3); assert.equal(E.projects().length, 1); assert.equal(E.S.cur, E.projects()[0].id) }
})
test('la plataforma no habla de simulación: eso va solo en la ventana flotante', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), dir = new URL('.', import.meta.url)
  for (const f of readdirSync(dir, { recursive: true }).map((x) => String(x).replaceAll('\\', '/')).filter((x) => /\.jsx?$/.test(x) && !/Simulator|slots|test/.test(x)))
    readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((l, i) => { const t = l.replace(/\/\*.*?\*\/|\/\*.*|(^|\s)\/\/.*|^\s*\*.*|^import .*|<Simulator.*?\/>/g, ''); assert.ok(!/simul|archivo de ejemplo|demostraci(ó|o)n(?!, sin valor)/i.test(t) || /name: 'Demostración'/.test(t), `${f}:${i + 1} ${t.trim().slice(0, 120)}`) })
})
