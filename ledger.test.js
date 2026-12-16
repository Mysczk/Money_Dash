import test from 'node:test'
import assert from 'node:assert/strict'
import {parseAmount, validDate, summarize, money} from './ledger.js'

test('Český zápis a přesnost', () => {
  assert.equal(parseAmount('30 000,1'),'3000010')
  assert.equal(parseAmount('0.01'),'1')
  assert.equal(money(-5n),'−0,05 Kč')
  for (const bad of ['0','-1','1,333','1e9','1 2','']) assert.equal(parseAmount(bad),null)
})

test('Přestupný rok a datum', () => {
  assert.ok(validDate('2024-02-29'))
  for (const bad of ['2025-02-29','2024-04-31','2024-13-01','']) assert.ok(!validDate(bad))
})

test('Hranice roku a součty podle kategorií', () => {
  const rows = ['2025-12-31','2026-01-01','2026-01-31','2026-02-01'].map(date =>
    ({date,kind:'expense',amount:'10',category:'Jídlo'}))
  rows.push({date:'2026-01-31',kind:'income',amount:'30',category:'Mzda'})
  const result = summarize(rows,'2026-01')
  assert.equal(result.categories.get('Jídlo'),20n)
  assert.equal(result.balance,10n)
  assert.equal(summarize(rows,'2026-03').balance,0n)
})
