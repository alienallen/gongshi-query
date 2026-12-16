'use strict'
const el = id => document.getElementById(id)
const node = (tag, text, cls) => {
  const item = document.createElement(tag)
  if (text !== undefined) item.textContent = text
  if (cls) item.className = cls
  return item
}
const cnYesterday = () => new Date(Date.now() - 16 * 3600000).toISOString().slice(0, 10)
const stamp = iso => iso.slice(0, 16).replace('T', ' ')
const norm = value => value.toLowerCase().replace(/\s/g, '')
const article = /^https:\/\/www\.nfra\.gov\.cn\/nfra\/#\/cn\/article\/(?:411[345]|4293)\/\d+$/
let data, selected = [], shown = 0, yearMode = false, lastYesterday
el('about').onclick = () => el('info').showModal()
el('close').onclick = () => el('info').close()

function renderCoverage(isDaily) {
  const d = data.daily
  const side = el('coverage')
  const pair = (name, text, cls = '') => {
    const line = node('div', undefined, 'row ' + cls)
    line.append(node(cls ? 'h2' : 'span', name), node('b', text))
    side.append(line)
  }
  side.replaceChildren()
  if (isDaily) {
    pair('栏目核验', d.read + ' / ' + d.total, 'sum')
    d.groups.forEach(g => pair(g.name, g.read + ' / ' + g.total))
    pair('当日公示正文', d.verified + ' / ' + d.documents)
    if (!d.complete || d.missing.length) side.append(node('p', d.missing.join('、') || '有来源待核实', 'alert'))
  } else {
    pair('历史检索', data.feeds + ' 个栏目', 'sum')
    side.append(node('p','在总局和各派出机构官网按公司全称检索，核对公示日期、主体和处罚原文。','sub'))
    if (!data.complete) side.append(node('p','部分来源未能核实','alert'))
  }
  side.append(node('p', (isDaily ? '单日核验' : '原文核验') + ' · ' +
    stamp(isDaily ? d.checkedAt : data.checkedAt) + '（北京时间）','sub'))
}

function card(row) {
  const item = node('article')
  const meta = node('div', undefined, 'row')
  const amounts = row.penalty.match(/罚款([0-9]+(?:\.[0-9]+)?万?元)$/)
  const tag = row.groupFine && row.groupFine.included ? '机构合计 ' + row.groupFine.amount :
    row.kind + (amounts && row.kind.includes('罚款') && !/合计|分别|共计|、|各罚/.test(row.penalty) ? ' ' + amounts[1] : '')
  meta.append(node('small', row.date + ' · ' + row.region), node('span',tag,'tag'))
  const body = node('dl')
  for (const [name,text] of [['处罚机关',row.authority], ['处罚内容',row.penalty], ['违规行为',row.violation]]) {
    body.append(node('dt',name), node('dd',text))
  }
  item.append(meta,node('h3',row.subject),body)
  if (row.groupFine) {
    const group = node('div',undefined,'group')
    group.append(node('strong',row.groupFine.included ? '机构合计，未按单家拆分' : '同篇另列的分支机构合计'),node('p',row.groupFine.text))
    item.append(group)
  }
  const link = node('a','核对官方原文 ↗')
  link.href = row.url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  item.append(link)
  return item
}
function more() {
  const batch = selected.slice(shown,shown+5)
  el('cases').append(...batch.map(card))
  shown += batch.length
  el('more').hidden = shown >= selected.length
  if (shown < selected.length) el('more').textContent = '显示更多（还有 ' + (selected.length-shown) + ' 条）'
}
el('more').onclick = more

function render(showAll = false) {
  const d = data.daily
  const day = el('day').value
  const latest = !yearMode && day === d.date
  const keyword = el('keyword').value.trim()
  const region = el('region').value
  const term = norm(keyword)
  const complete = latest ? d.complete && d.read === d.total && d.documents === d.verified && !d.missing.length : data.complete
  const initial = yearMode && !showAll && !term && !region
  selected = initial ? [] : yearMode ? data.rows.filter(row =>
    (!region || row.region === region) && (!term || [row.subject,row.region,row.date,row.authority,row.kind,row.penalty,row.violation,
      row.groupFine?.text || ''].some(value => norm(value).includes(term)))) :
    latest ? d.rows : data.rows.filter(row => row.date === day)
  shown = 0
  el('cases').replaceChildren()
  const n = new Set(selected.map(r=>r.id)).size
  el('cases').parentElement.classList.toggle('found',n > 0)
  el('heading').textContent = yearMode ? (initial ? '近一年查询' : '') :
    day + ' · ' + (latest && day === cnYesterday() ? '昨日公示' : '公示日')
  const outcome = el('outcome')
  outcome.className = !complete ? 'warn' : !n && !initial ? 'ok' : ''
  let hint = ''
  if (initial) {
    outcome.textContent = '输入关键词或选择地区'
    hint = '也可以直接点“查询”查看全部地区的记录。'
  } else if (n) {
    outcome.textContent = n + ' 篇公示 · ' + selected.length + ' 条主体记录'
  } else if (!complete) {
    outcome.textContent = '仍有来源待核实'
  } else if (yearMode) {
    outcome.textContent = '未找到匹配的公示'
    hint = '请尝试缩短关键词或调整地区。'
  } else {
    outcome.textContent = latest && day === cnYesterday() ? '昨日未检索到相关处罚公示' : '当日未检索到相关处罚公示'
    hint = latest ? (day === cnYesterday() ? '当前未检索到中国人寿保险股份有限公司昨日相关官方处罚公示。' : '') +
      '按公司全称核验总局和派出机构 ' + d.documents + ' 篇公示正文，无站点访问失败。' : '本版历史索引中未找到该日的匹配记录。'
    if (new Date(day+'T00:00:00Z').getUTCDay() === 0) hint += '该日为周日，监管机关一般不发布公示。'
  }
  if (!complete) hint = '检索范围有缺口，结果可能不完整，请核对官方信息。'
  el('hint').textContent = hint
  el('footnote').textContent = latest ? '按官网公示日期核对，处罚决定日期可能与公示日期不同。' :
    '历史检索可能遗漏官网未索引的附件或扫描件，请以最新官方原文为准。'
  more()
  renderCoverage(latest)
}
function updateNotice() {
  lastYesterday = cnYesterday()
  const stale = data.end !== lastYesterday
  el('asOf').textContent = '数据截至 ' + data.end + ' · 手动更新'
  el('notice').hidden = !stale
  el('notice').textContent = stale ? '本页手动更新，尚无 ' + data.end + ' 之后的数据，无法判断昨日是否有处罚。' : ''
  el('latest').textContent = stale ? '最近核验日' : '查看昨日'
}
function mode(year) {
  yearMode = year
  el('dayForm').hidden = year
  el('yearForm').hidden = !year
  el('byDay').setAttribute('aria-pressed',String(!year))
  el('byYear').setAttribute('aria-pressed',String(year))
  el('latest').disabled = el('day').value === data.end
  render()
}
el('byDay').onclick = () => mode(false)
el('byYear').onclick = () => mode(true)
el('dayForm').onsubmit = e => {e.preventDefault();render()}
el('yearForm').onsubmit = e => {e.preventDefault();render(true)}
el('latest').onclick = () => { el('day').value = data.end;mode(false) }
el('day').oninput = () => {
  el('latest').disabled = el('day').value === data.end
  if (el('day').validity.valid) render()
}
el('region').onchange = () => render()
el('keyword').oninput = () => render()
function validate(report) {
  if (report.version !== 1 || !report.start || !report.end || report.daily.date !== report.end ||
      report.start > report.end || !report.feeds || !Array.isArray(report.rows) || !Array.isArray(report.daily.rows) ||
      ![...report.rows, ...report.daily.rows].every(row => row.date >= report.start && row.date <= report.end &&
      row.subject.startsWith('中国人寿保险股份有限公司') && article.test(row.url) && row.url.endsWith('/'+row.id)) ||
      report.daily.rows.some(row => row.date !== report.end)) throw new Error('invalid snapshot')
}
async function load() {
  const controller = new AbortController()
  const timeout = setTimeout(()=>controller.abort(),15000)
  try {
    const response = await fetch('./data.json',{cache:'no-cache',signal:controller.signal})
    if (!response.ok) throw new Error('unavailable')
    const result = await response.json()
    validate(result)
    data = result
    const day = el('day')
    day.min = data.start
    day.max = day.value = data.end
    el('limits').textContent = '可查范围　' + data.start + ' 至 ' + data.end
    const regions = Array.from(new Set(data.rows.map(row => row.region))).sort((a,b)=>a.localeCompare(b,'zh-CN'))
    el('region').append(...regions.map(region=>new Option(region,region)))
    updateNotice()
    mode(false)
    el('load').hidden = true
    el('app').hidden = false
  } catch {
    el('load').replaceChildren(node('h2','暂时无法读取公示数据'),node('p','请检查网络后重试，本次无法判断是否有处罚。'))
    const retry = node('button','重新加载')
    retry.onclick = () => location.reload()
    el('load').append(retry)
  } finally { clearTimeout(timeout) }
}
setInterval(()=>{if(data && lastYesterday !== cnYesterday()){updateNotice();render()}},30000)
load()
