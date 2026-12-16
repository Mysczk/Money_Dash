import {money, parseAmount, summarize, validDate} from './ledger.js'

const $ = selector => document.querySelector(selector)
const dialog = $('dialog')
const form = $('form')
const category = $('#category')
const key = 'money-dash.v1'
const defaults = {
  expense: ['Jídlo', 'Doprava', 'Bydlení', 'Nákupy', 'Zdraví', 'Volný čas', 'Ostatní'],
  income: ['Mzda', 'Podnikání', 'Dar', 'Ostatní']
}
function today() {
  const now = new Date()
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0,10)
}
const cursor = new Date(today().slice(0,7) + '-01T12:00Z')
const month = () => cursor.toISOString().slice(0,7)
let data, snapshot, editing

function element(tag, text, className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = className
  return node
}

function render() {
  const label = cursor.toLocaleString('cs-CZ', {month:'long',year:'numeric',timeZone:'UTC'})
  $('h1').textContent = label[0].toUpperCase() + label.slice(1)
  $('#prev').disabled = month() === '0001-01'
  $('#next').disabled = month() === '9999-12'
  const result = summarize(data.rows, month())
  for (const id of ['balance','income','expense']) $('#' + id).textContent = money(result[id])
  const chart = $('#chart')
  chart.replaceChildren()
  if (!result.expense) chart.append(element('p','Tento měsíc zatím nemáte žádné výdaje.'))
  const sorted = [...result.categories].sort((a,b) => Number(b[1] - a[1]))
  for (const [name, total] of sorted) {
    const row = element('div','','group')
    const bar = element('progress','')
    bar.setAttribute('aria-label', 'Podíl výdajů – ' + name)
    bar.value = Number(total) / Number(result.expense)
    row.append(element('span', name), element('b', money(total)), bar)
    chart.append(row)
  }
  $('#count').textContent = result.items.length
  const list = $('#list')
  list.replaceChildren()
  if (!result.items.length) list.append(element('p','Za tento měsíc tu nic není. Začněte tlačítkem „Přidat transakci“.'))
  for (const item of result.items) {
    const row = element('button','','row')
    const income = item.kind === 'income'
    const [,m,d] = item.date.split('-')
    const info = element('span',item.category)
    info.append(element('small',Number(d) + '. ' + Number(m) + '.' + (item.note ? ' · ' + item.note : '')))
    row.append(info, element('b',(income ? '+' : '−') + money(item.amount),item.kind),element('span','›'))
    row.title = 'Upravit transakci'
    row.onclick = () => openEditor(item)
    list.append(row)
  }
}

function toggleCustom() {
  $('#customLabel').hidden = category.value !== ''
  $('#custom').required = !category.value
}

function options() {
  const kind = form.elements.kind.value
  category.replaceChildren(...[...defaults[kind], ...data[kind]].map(name => new Option(name,name)),
    new Option('＋ Vlastní kategorie',''))
  toggleCustom()
}

function openEditor(item) {
  editing = item
  form.reset()
  $('#warning').textContent = ''
  $('#title').textContent = item ? 'Upravit transakci' : 'Nová transakce'
  $('#remove').hidden = !item
  form.elements.kind.value = item?.kind ?? 'expense'
  options()
  if (item) {
    category.value = item.category
    $('#amount').value = money(item.amount).slice(0,-3)
    $('#note').value = item.note
  }
  $('#date').value = item?.date ?? (today().startsWith(month()) ? today() : month() + '-01')
  dialog.showModal()
  $('#amount').focus()
}

function save(next, date) {
  try {
    if (localStorage.getItem(key) !== snapshot) {
      $('#warning').textContent = 'Data se změnila v jiném okně. Obnovte stránku.'
      return
    }
    const encoded = JSON.stringify(next)
    localStorage.setItem(key,encoded)
    snapshot = encoded
  } catch {
    $('#warning').textContent = 'Uložení selhalo. Zkontrolujte volné místo a oprávnění prohlížeče.'
    return
  }
  data = next
  if (date) cursor.setTime(Date.parse(date.slice(0,7) + '-01T12:00Z'))
  dialog.close()
  render()
}

form.onsubmit = event => {
  event.preventDefault()
  const amount = parseAmount($('#amount').value)
  const date = $('#date').value
  const kind = form.elements.kind.value
  let name = category.value || $('#custom').value.trim()
  const warning = $('#warning')
  if (!amount) {
    warning.textContent = 'Zadejte kladnou částku s nejvýše dvěma desetinnými místy.'
    $('#amount').focus()
    return
  }
  if (!name || !validDate(date)) {
    warning.textContent = 'Vyplňte platné datum a název kategorie.'
    return
  }
  const next = {...data}
  const known = [...defaults[kind],...data[kind]].find(value =>
    value.toLocaleLowerCase('cs') === name.toLocaleLowerCase('cs'))
  if (known) name = known
  else next[kind] = [...data[kind], name]
  const row = {kind,amount,date,category:name,note:$('#note').value.trim()}
  next.rows = editing ? data.rows.map(item => item === editing ? row : item) : [row,...data.rows]
  save(next,date)
}

$('#remove').onclick = () => {
  if (confirm('Opravdu odstranit tuto transakci?')) save({...data,rows:data.rows.filter(item => item !== editing)})
}
$('#close').onclick = () => dialog.close()
category.onchange = toggleCustom
for (const radio of form.elements.kind) radio.onchange = options
$('#add').onclick = () => openEditor(null)
for (const [id,delta] of [['#prev',-1],['#next',1]]) {
  $(id).onclick = () => {
    cursor.setUTCMonth(cursor.getUTCMonth() + delta)
    render()
  }
}
try {
  snapshot = localStorage.getItem(key)
  data = snapshot === null ? {rows:[],income:[],expense:[]} : JSON.parse(snapshot)
  render()
} catch {
  $('#error').textContent = 'Data nelze načíst. Zkontrolujte místní úložiště prohlížeče.'
  for (const button of document.querySelectorAll('main button')) button.disabled = true
}
