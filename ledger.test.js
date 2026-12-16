import test from 'node:test'
import assert from 'node:assert/strict'
import {categoryId, trendData, dailyTotals, monthlyTotals, parseAmount, validDate, summarize, money} from './ledger.js'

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

test('Denní součty, prázdné dny a různé délky měsíců', () => {
  const rows = ['10','20'].map(amount => ({date:'2024-02-29',kind:'income',amount}))
  rows.push({date:'2024-02-29',kind:'expense',amount:'15'},
    {date:'2024-03-01',kind:'income',amount:'100'})
  const days = dailyTotals(rows,'2024-02')
  assert.equal(days.length,29)
  assert.deepEqual(days[0],{period:'2024-02-01',income:0n,expense:0n})
  assert.deepEqual(days.at(-1),{period:'2024-02-29',income:30n,expense:15n})
  for (const [month,count] of [['2025-02',28],['2025-04',30],['2025-12',31]]) {
    assert.equal(dailyTotals([],month).length,count)
  }
})

test('Dvanáct měsíců přes nový rok včetně krajních dat', () => {
  const rows = ['2024-01-31','2024-02-01','2024-02-29','2025-01-31','2025-02-01']
    .map(date => ({date,kind:'expense',amount:'125'}))
  rows.push({date:'2024-12-31',kind:'income',amount:'999'})
  const months = monthlyTotals(rows,'2025-01')
  assert.equal(months.length,12)
  assert.deepEqual(months[0],{period:'2024-02',income:0n,expense:250n})
  assert.deepEqual(months[11],{period:'2025-01',income:0n,expense:125n})
  assert.equal(months[10].income,999n)
  assert.equal(months.reduce((sum,m) => sum + m.expense,0n),375n)
})

test('Filtr rozliší druh, více kategorií a změnu záznamu v obou grafech', () => {
  const rows = [
    {date:'2025-01-01',category:'Ostatní',kind:'income',amount:'100'},
    {date:'2025-01-01',category:'Ostatní',kind:'expense',amount:'30'},
    {date:'2025-02-03',category:'Pes',kind:'expense',amount:'10'}
  ]
  const selected = new Set([categoryId('expense','Ostatní'),categoryId('expense','Pes')])
  const result = () => trendData(rows,selected,'2025-01','2025-02')
  assert.deepEqual(result().daily[0],{period:'2025-01-01',income:0n,expense:30n})
  assert.equal(result().annual[10].income,0n)
  assert.equal(result().annual[11].expense,10n)
  rows[1].category = 'Jídlo'
  assert.equal(result().daily[0].expense,0n)
  assert.equal(result().annual[10].expense,0n)
  selected.clear()
  assert.equal(result().annual[10].income,100n)
  assert.equal(result().daily[0].expense,30n)
  assert.deepEqual([...summarize(rows,'2025-01').categories],[['Jídlo',30n]])
  assert.deepEqual([...summarize(rows,'2025-02').categories],[['Pes',10n]])
})
