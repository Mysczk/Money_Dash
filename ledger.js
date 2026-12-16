// Decimal strings keep integer haléře JSON-compatible, even for large totals.
export function parseAmount(input) {
  const match = input.trim().match(/^(\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.](\d{1,2}))?$/)
  if (!match) return null
  const cents = BigInt(match[1].replace(/\s/g, '') + (match[2] || '').padEnd(2, '0'))
  return cents > 0n ? String(cents) : null
}

export function money(value) {
  const cents = BigInt(value)
  const abs = cents < 0n ? -cents : cents
  const fraction = abs % 100n
  return (cents < 0n ? '−' : '') + (abs / 100n).toLocaleString('cs-CZ') +
    (fraction ? ',' + String(fraction).padStart(2, '0') : '') + ' Kč'
}

export function validDate(date) {
  return /^(?!0000)\d{4}-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date)
}

export function summarize(rows, month) {
  const items = rows.filter(row => row.date.startsWith(month + '-'))
    .sort((a,b) => b.date.localeCompare(a.date))
  const categories = new Map()
  let income = 0n, expense = 0n
  for (const {kind, category, amount} of items) {
    const cents = BigInt(amount)
    if (kind === 'income') income += cents
    else {
      expense += cents
      categories.set(category, (categories.get(category) || 0n) + cents)
    }
  }
  return {items, income, expense, balance: income - expense, categories}
}

function aggregate(rows, periods) {
  const buckets = new Map(periods.map(period => [period, {period, income:0n, expense:0n}]))
  for (const row of rows) {
    const bucket = buckets.get(row.date.slice(0, periods[0].length))
    if (bucket) bucket[row.kind] += BigInt(row.amount)
  }
  return [...buckets.values()]
}

export function dailyTotals(rows, month) {
  const last = new Date(month + '-01T00:00Z')
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  return aggregate(rows, Array.from({length:last.getUTCDate()}, (_, i) =>
    month + '-' + String(i + 1).padStart(2,'0')))
}

export function monthlyTotals(rows, currentMonth) {
  const date = new Date(currentMonth + '-01T00:00Z')
  date.setUTCMonth(date.getUTCMonth() - 11)
  return aggregate(rows, Array.from({length:12}, () => {
    const period = date.toISOString().slice(0,7)
    date.setUTCMonth(date.getUTCMonth() + 1)
    return period
  }))
}

export const categoryId = (kind, name) => kind + ':' + name

export function trendData(rows, selected, month, current) {
  const filtered = selected.size
    ? rows.filter(row => selected.has(categoryId(row.kind,row.category)))
    : rows
  return {daily:dailyTotals(filtered, month), annual:monthlyTotals(filtered, current)}
}
