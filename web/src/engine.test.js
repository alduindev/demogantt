import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ACTS, T0 } from './lib/catalog.js'
import * as E from './lib/engine.js'
import { add, pd } from './lib/dates.js'
import { answer, QUESTIONS } from './lib/answers.js'

globalThis.localStorage = { getItem: () => null, setItem() {} }
E.start()

test('el avance esperado nunca baja y llega a 100', () => {
  for (const a of ACTS.filter((a) => a.st)) {
    let p = 0
    for (let i = -1; i < 372; i += 2) { const e = E.expected(a, add(T0, i)); assert.ok(e >= p - 1e-9 && e <= 100); p = e }
    assert.equal(E.expected(a, a.en), 100)
  }
})
test('una pausa no suma avance esperado', () => {
  const a = ACTS.find((a) => a.f === 'tec' && /Mincetur$/.test(a.name) && a.bl.length > 1)
  assert.ok(E.paused(a, pd('2027-05-01')))
  assert.equal(E.expected(a, pd('2027-04-01')), E.expected(a, pd('2027-07-01')))
})
test('todos los equipos abren la demostración con trabajo en marcha', () => {
  const open = (a) => ['pro', 'risk', 'late'].includes(E.status(a))
  for (const who of ['Ibarra', 'Turin', 'Teresa']) assert.ok(ACTS.some((a) => a.ow.includes(who) && open(a)), who)
  for (const area of ['Marketing', 'Comercial', 'Operaciones']) assert.ok(ACTS.some((a) => a.area === area && open(a)), area)
  for (const s of ['apr', 'rev', 'obs']) assert.ok(E.S.docs.some((d) => d.st === s), s)
})
test('entregar y aprobar cierra la actividad; gerencia no puede', () => {
  E.login('coo')
  const a = ACTS.find((a) => ['pro', 'risk'].includes(E.status(a)))
  E.upload(a.id, [{ name: 'borrador.pdf', size: 10 }])
  assert.equal(E.S.docs[0].st, 'obs')
  E.upload(a.id, [{ name: 'final.pdf', size: 10 }])
  assert.equal(E.status(a), 'apr')
  E.login('ger')
  assert.equal(E.decide(E.S.docs[0].id, true), '')
  E.login('coo')
  E.decide(E.S.docs[0].id, true)
  assert.equal(E.status(a), 'done')
})
test('el año completo se simula y el asistente responde', () => {
  E.advance(270)
  for (const q of QUESTIONS) assert.doesNotMatch(JSON.stringify(answer(q)), /undefined|NaN/)
  assert.ok(E.summary(ACTS).c.done > 100)
})
