import {categoryId, trendData, money, parseAmount, summarize, validDate} from './ledger.js'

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

const selected = new Set()

function drawLines() {
  $('#selection').textContent = selected.size ? 'Vybrané kategorie (' + selected.size + ')' : 'Všechny kategorie'
  const series = trendData(data.rows, selected, month(), today().slice(0,7))
  drawTrend($('#daily'), 'Po dnech', series.daily, $('h1').textContent)
  drawTrend($('#annual'), 'Posledních 12 měsíců', series.annual)
}

function buildFilters() {
  const choices = $('#choices')
  choices.replaceChildren()
  for (const kind of ['income','expense']) {
    const group = element('div','')
    group.append(element('strong', kind === 'income' ? 'Příjmy' : 'Výdaje'))
    for (const name of [...defaults[kind], ...data[kind]]) {
      const id = categoryId(kind,name)
      const label = element('label','')
      const box = element('input','')
      box.type = 'checkbox'
      box.checked = selected.has(id)
      box.setAttribute('aria-label',(kind === 'income' ? 'Příjem – ' : 'Výdaj – ') + name)
      box.onchange = () => {
        if (box.checked) selected.add(id)
        else selected.delete(id)
        drawLines()
      }
      label.append(box,name)
      group.append(label)
    }
    choices.append(group)
  }
}

$('#reset').onclick = () => {
  selected.clear()
  buildFilters()
  drawLines()
}

function render() {
  const label = cursor.toLocaleString('cs-CZ', {month:'long',year:'numeric',timeZone:'UTC'})
  $('h1').textContent = label[0].toUpperCase() + label.slice(1)
  $('#prev').disabled = month() === '0001-01'
  $('#next').disabled = month() === '9999-12'
  const result = summarize(data.rows, month())
  buildFilters()
  drawLines()
  for (const id of ['balance','income','expense']) $('#' + id).textContent = money(result[id])
  const chart = $('#chart')
  chart.replaceChildren()
  if (!result.expense) chart.append(element('p','Tento měsíc zatím nemáte žádné výdaje.'))
  const sorted = [...result.categories].sort((a,b) => Number(b[1] - a[1]))
  if (sorted.length) {
    const pie = svgNode('svg',{viewBox:'0 0 100 100',class:'pie','aria-hidden':'true'})
    chart.append(pie)
    let offset = 0
    sorted.forEach(([name,total],index) => {
      const share = Number(total) / Number(result.expense) * 100
      const color = 'hsl(' + (162 + index * 137.5) % 360 + ' 53% 41%)'
      pie.append(svgNode('circle',{cx:50,cy:50,r:25,fill:'none',stroke:color,
        'stroke-width':50,pathLength:100,'stroke-dasharray':index === 0 ? 'none' : share + ' 100',
        'stroke-dashoffset':-offset,transform:'rotate(-90 50 50)'}))
      offset += share
      const row = element('div','','group')
      const dot = svgNode('svg',{width:12,height:12,'aria-hidden':'true'})
      dot.append(svgNode('circle',{cx:6,cy:6,r:6,fill:color}))
      const info = element('span',name)
      info.append(element('small',share < 0.05 ? '< 0,1 %' : share.toLocaleString('cs-CZ',{maximumFractionDigits:1}) + ' %'))
      row.append(dot,info,element('b',money(total)))
      chart.append(row)
    })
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

function svgNode(tag, attributes, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag)
  for (const [name,value] of Object.entries(attributes)) node.setAttribute(name,value)
  node.textContent = text
  return node
}

function monthLabel(period) {
  return new Date(period + '-01T00:00Z').toLocaleString('cs-CZ',
    {month:'short',year:'numeric',timeZone:'UTC'})
}

function drawTrend(container, title, points, selectedMonth) {
  const last = points.length - 1
  const range = selectedMonth || monthLabel(points[0].period) + ' – ' + monthLabel(points[last].period)
  container.replaceChildren(element('h2',title), element('small',range))
  const peak = Math.max(...points.flatMap(p => [Number(p.income), Number(p.expense)]))
  if (!peak) {
    container.append(element('p','V tomto období nejsou žádné transakce.'))
    return
  }

  const legend = element('div','','legend')
  legend.append(element('span','Příjmy','income'),element('span','Výdaje','expense'))
  const plot = svgNode('svg',{viewBox:'0 0 320 174',role:'img','aria-label':
    title + ', ' + range + '. Příjmy plnou čarou, výdaje přerušovaně. Hodnoty najdete v tabulce.'})
  const x = i => 67 + 239 * i / last
  const step = Math.ceil(peak / 4)
  const y = cents => 144 - Number(cents) / (4 * step) * 126
  const scale = new Intl.NumberFormat('cs-CZ',{notation:'compact',maximumFractionDigits:2})
  for (let i = 0; i <= 4; i++) {
    const level = y(i * step)
    plot.append(svgNode('line',{x1:67,x2:306,y1:level,y2:level,stroke:'#dce6e0'}),
      svgNode('text',{x:60,y:level+4,'text-anchor':'end'},scale.format(i * step / 100)))
  }
  plot.append(svgNode('text',{x:5,y:11},'Kč'))
  const details = element('details','')
  const table = element('table','')
  const header = table.insertRow()
  for (const name of [selectedMonth ? 'Den' : 'Měsíc','Příjmy','Výdaje']) header.append(element('th',name))
  points.forEach((point,i) => {
    const label = selectedMonth ? (i + 1) + '.' : monthLabel(point.period)
    if (i === last || (i % (selectedMonth ? 5 : 2) === 0 && last-i > 1)) {
      plot.append(svgNode('text',{x:x(i),y:166,'text-anchor':'middle'},
        selectedMonth ? label : ['led','úno','bře','dub','kvě','čvn','čvc','srp','zář','říj','lis','pro'][Number(point.period.slice(-2)) - 1]))
    }
    const row = table.insertRow()
    row.append(element('th',label),element('td',money(point.income)),element('td',money(point.expense)))
  })
  for (const kind of ['income','expense']) {
    plot.append(svgNode('polyline',{class:kind,points:points.map((p,i) => x(i) + ',' + y(p[kind])).join(' ')}))
  }
  details.append(element('summary','Přesné částky'),table)
  container.append(legend,plot,details)
}
