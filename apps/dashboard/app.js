// The dashboard. All state is in the artifact's database, see Docs/Dashboard.md:
// tasks, agents, runs, reviews, decisions, merges, models, notes, events, system.
// Text from the database is only ever set as text, never as markup.
import { createStage } from './viewer.js'
import { flow } from './flow.js'

const $ = (id) => document.getElementById(id)
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'class') e.className = v
    else if (k === 'style') e.style.cssText = v
    else e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...kids.flat().filter((k) => k != null && k !== false))
  return e
}
const svg = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('width', 12); s.setAttribute('height', 12); s.setAttribute('viewBox', '0 0 12 12'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'currentColor'); s.append(p); return s }
const PLAY = 'M2 1l9 5-9 5z', PAUSE = 'M2 1h3v10H2zM7 1h3v10H7z'
const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }
const num = (n) => (n == null ? '' : Number(n).toLocaleString('en-US'))
const mb = (n) => (n == null ? '' : (n / 1e6).toFixed(1) + ' MB')
const short = (c) => String(c || '').slice(0, 7)
const safe = (u) => (/^https:\/\//.test(u || '') ? u : null)
const store = { get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch { /* private mode */ } } }
let toastTimer
function toast(text) { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 5200) }

const REMOTE = 'Claude Code Remote', QUIET = 30 * 60000
const D = { tasks: new Map(), agents: new Map(), runs: new Map(), reviews: new Map(), decisions: new Map(), merges: new Map(), models: new Map(), notes: new Map(), events: new Map(), system: new Map() }
const rows = (k) => [...D[k].values()]
const state = () => flow({ reviews: rows('reviews'), decisions: rows('decisions'), merges: rows('merges'), tasks: rows('tasks') })
const seen = new Set()
let db = null, mcp = null, embed, screen = 'main'

// ---------------------------------------------------------------- tasks
const doneNo = (no) => D.tasks.get(String(no))?.state === 'done'
function status(t) {
  if (['done', 'blocked', 'review', 'running', 'started'].includes(t.state)) return t.state
  if ((t.waits || []).some((n) => !doneNo(n))) return 'waiting'
  return t.who === 'You' ? 'you' : 'ready'
}
// Two running tasks that write the same files.
function clash(t) {
  const st = status(t)
  if (!(t.writes || []).length || (st !== 'running' && st !== 'review')) return null
  return rows('tasks').find((o) => o.id !== t.id && ['running', 'review'].includes(status(o)) && (o.writes || []).some((a) => t.writes.some((b) => a.startsWith(b) || b.startsWith(a))))
}
function why(t) {
  const s = status(t), c = clash(t)
  if (c) return [`Writes the same files as ${c.no || c.title}`, 'warn']
  if (s === 'waiting') return ['Waits for ' + t.waits.filter((n) => !doneNo(n)).join(', ')]
  if (s === 'blocked') return [t.note || 'Blocked', 'warn']
  if (s === 'started') return [t.note || t.stage || '']
  if (s === 'running') {
    const quiet = Date.now() - t.seen > QUIET
    return [`${t.note ? t.note + '. ' : ''}${quiet ? 'No sign of life since ' + ago(t.seen) : 'Reported ' + ago(t.seen)}`, quiet ? 'warn' : 'live']
  }
  if (s === 'review') return [t.note || 'Finished, waits for your review']
  return [t.stage || '']
}
const LISTS = [['you', 'Needs you', true], ['running', 'Running now', true], ['review', 'In review', true], ['blocked', 'Blocked', true], ['started', 'Started, no chat reports on it', true], ['ready', 'Ready to start', true], ['waiting', 'Waiting', false], ['done', 'Done', false]]
const rank = { 'First story': 0, 'Living ship': 1, Extra: 2 }
const lists = {}
for (const [k, name, open] of LISTS) {
  const d = h('details', { class: k, open }, h('summary', {}, name, h('i')), h('div'))
  lists[k] = d
  $('lists').append(d)
}
function row(t, k = status(t)) {
  const [text, tone] = why(t)
  return h('button', { class: 'task ' + k, type: 'button', onclick: () => openTask(t.id) }, h('span', { class: 'no' }, t.no ? String(t.no) : t.round || ''), h('span', {}, (t.next ? 'Next: ' : '') + t.title), t.progress != null && k === 'running' ? h('span', { class: 'meter' }, h('i', { style: `width:${Math.min(100, Math.max(0, +t.progress || 0))}%` })) : null, text ? h('span', { class: 'why ' + (tone || '') }, text) : null)
}
function drawTasks() {
  const topics = $('by').value === 'topics' && D.agents.size > 0
  $('lists').hidden = topics
  $('topics').hidden = !topics
  if (topics) drawTopics(); else drawStates()
}
function drawStates() {
  const q = $('find').value.trim().toLowerCase(), scope = $('scope').value, groups = {}
  for (const t of rows('tasks')) {
    if (scope && t.needed !== scope) continue
    if (q && !`${t.no || ''} ${t.title} ${t.stage || ''} ${t.branch || ''}`.toLowerCase().includes(q)) continue
    ;(groups[status(t)] ??= []).push(t)
  }
  for (const [k] of LISTS) {
    const g = (groups[k] || []).sort((a, b) => (b.next ? 1 : 0) - (a.next ? 1 : 0) || (k === 'running' ? (b.seen || 0) - (a.seen || 0) : 0) || (rank[a.needed] ?? 3) - (rank[b.needed] ?? 3) || (a.no || 1e6) - (b.no || 1e6))
    lists[k].hidden = !g.length && (k === 'blocked' || k === 'review' || !!q || !!scope)
    if (q) lists[k].open = g.length > 0
    lists[k].querySelector('i').textContent = g.length
    lists[k].querySelector('div').replaceChildren(...(g.length ? g.map((t) => {
      return row(t, k)
    }) : [h('p', { class: 'why' }, k === 'running' ? 'No chat reports work right now.' : 'Nothing here.')]))
  }
}
async function save(path, data, how = 'update') {
  if (!db) { toast('The project data is not connected, so nothing was saved.'); return false }
  try { await db.doc(path)[how](data); return true } catch (e) { toast(`Not saved: ${e.message || e.code}`); return false }
}
function modal(...kids) { const d = $('dialog'); d.replaceChildren(...kids.flat().filter(Boolean)); if (!d.open) d.showModal(); return d }
const shut = () => $('dialog').close()
const prompt = (t) => [
  `Work on this task of the project: ${t.no ? t.no + ', ' : ''}${t.title}.`,
  t.finish ? `It is finished when: ${t.finish}.` : '',
  'Read AGENTS.md and Docs/Dashboard.md in the repository first. Report start, progress and the finished review to the dashboard. Do not merge: Bezalel approves every merge in the dashboard.',
].filter(Boolean).join('\n')
function openTask(id) {
  const t = D.tasks.get(id), s = status(t), rev = rows('reviews').find((r) => (r.tasks || []).includes(id) && r.status === 'open')
  const change = async (data, text) => { if (await save('tasks/' + id, { ...data, changed: Date.now() })) { shut(); toast(text) } }
  modal(
    h('h2', {}, `${t.no ? t.no + '  ' : ''}${t.title}`),
    h('p', { class: 'meta' }, [LISTS.find((l) => l[0] === s)[1], t.needed, t.stage, t.branch && 'branch ' + t.branch].filter(Boolean).join(' · ')),
    t.finish && h('p', {}, 'Finished when: ' + t.finish),
    (t.waits || []).length > 0 && h('p', {}, 'Waits for: ' + t.waits.map((n) => `${n} ${D.tasks.get(String(n))?.title || ''}${doneNo(n) ? ' (done)' : ''}`).join('; ')),
    s === 'running' && h('p', {}, why(t)[0]),
    t.who !== 'You' && D.agents.size > 0 && h('label', {}, 'Agent', choose([...(agentOf(t) ? [] : [['', 'No agent yet']]), ...rows('agents').sort((x, y) => x.topicOrder - y.topicOrder || x.order - y.order).map((a) => [a.id, `${a.topic}: ${a.name}`])], agentOf(t)?.id || '', 'Agent', (v) => v && save('tasks/' + id, { agent: v }).then((ok) => ok && toast('Moved to ' + D.agents.get(v).name + '.')))),
    (t.writes || []).length > 0 && h('p', { class: 'meta' }, 'Writes to: ' + t.writes.join(', ')),
    h('div', { class: 'end' },
      rev && h('button', { type: 'button', onclick: () => { shut(); chosen.review = rev.id; location.hash = 'review'; drawReview() } }, 'Open the review'),
      t.who !== 'You' && ['ready', 'started', 'blocked'].includes(s) && agentOf(t) && h('button', { class: 'go', type: 'button', onclick: () => startAgent(agentOf(t).id, id) }, 'Start agent'),
      s !== 'done' && t.who !== 'You' && h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(prompt(t)); toast('Copied. Paste it into a new chat of the project.') } catch { modal(h('h2', {}, 'Text for a new chat'), h('textarea', { rows: 9, readonly: true }, prompt(t)), h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Close'))) } } }, 'Copy as chat request'),
      s !== 'done' && h('button', { type: 'button', onclick: () => change({ next: !t.next }, t.next ? 'Removed from next.' : 'Marked as next.') }, t.next ? 'Not next' : 'Mark as next'),
      s === 'done' ? h('button', { type: 'button', onclick: () => change({ state: 'open' }, 'Task opened again.') }, 'Open again') : h('button', { type: 'button', onclick: () => change({ state: 'done' }, 'Task done.') }, 'Mark as done'),
      h('button', { type: 'button', onclick: shut }, 'Close')),
  )
}
$('add').onclick = () => {
  const title = h('input', { id: 'new-title', maxlength: 200 }), finish = h('input', { id: 'new-finish', maxlength: 300 }), need = h('select', { id: 'new-need' }, h('option', {}, 'Living ship'), h('option', {}, 'First story'), h('option', {}, 'Extra'))
  const who = choose(rows('agents').sort((x, y) => x.topicOrder - y.topicOrder || x.order - y.order).map((a) => [a.id, `${a.topic}: ${a.name}`]), null, 'Agent', () => {})
  modal(h('h2', {}, 'Add a task'), h('label', {}, 'What should be done', title), h('label', {}, 'Finished when', finish), h('label', {}, 'Needed for', need), D.agents.size ? h('label', {}, 'Agent', who) : null,
    h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Cancel'), h('button', { class: 'go', type: 'button', onclick: async () => {
      if (!title.value.trim()) return title.focus()
      if (await save('tasks/t' + Date.now().toString(36), { title: title.value.trim(), finish: finish.value.trim(), needed: need.value, agent: who.value || null, who: 'Claude', state: 'open', waits: [], stage: 'Added in the dashboard', changed: Date.now() }, 'set')) { shut(); toast('Task added.') }
    } }, 'Add task')))
  title.focus()
}
$('by').value = store.get('ford-by') || 'topics'
$('by').onchange = () => { store.set('ford-by', $('by').value); drawTasks() }
$('find').oninput = $('scope').onchange = drawTasks

// ---------------------------------------------------------------- topics and their agents
// agents/<id>: topic, topicOrder, name, order, brief, model, effort, stages. A task belongs to
// the agent in its own field `agent`, or to the one that lists its stage.
const MODELS = [['fable', 'Fable'], ['opus', 'Opus'], ['sonnet', 'Sonnet'], ['haiku', 'Haiku']]
const EFFORTS = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra high'], ['max', 'Maximum']]
const agentOf = (t) => D.agents.get(t.agent) || rows('agents').find((a) => (a.stages || []).includes(t.stage)) || null
const setting = (a) => `${MODELS.find((m) => m[0] === a.model)?.[1] || a.model}, ${(EFFORTS.find((m) => m[0] === a.effort)?.[1] || a.effort).toLowerCase()} effort`
const runsOf = (a) => rows('runs').filter((r) => r.agent === a.id).sort((x, y) => y.at - x.at)
const LIVE = ['asked', 'running']
const LATE = 10 * 60000
const liveRun = (a) => runsOf(a).find((r) => LIVE.includes(r.state))
function runText(r) {
  const what = r.title || 'its task'
  if (r.state === 'asked') return wakes.get(r.id)?.startsWith('Saved') ? [wakes.get(r.id), 'warn'] : [`${what}: asked ${ago(r.at)}, not started yet`, Date.now() - r.at > LATE ? 'warn' : '']
  if (r.state === 'running') { const quiet = Date.now() - (r.seen || r.at) > QUIET; return [`${what}: ${r.stop ? 'asked to stop. ' : ''}${r.note ? r.note + '. ' : ''}${quiet ? 'No sign of life since ' : 'Reported '}${ago(r.seen || r.at)}`, quiet ? 'warn' : 'live'] }
  if (r.state === 'stopped') return [`${what}: stopped ${ago(r.seen || r.at)}. ${r.note || ''}`, 'warn']
  return [`${what}: finished ${ago(r.seen || r.at)}. ${r.note || ''}`]
}
const openTopics = new Set(JSON.parse(store.get('ford-open') || '[]'))
const allDone = new Set()
function choose(list, value, label, onchange) {
  const s = h('select', { 'aria-label': label, onchange: () => onchange(s.value) }, ...list.map(([v, name]) => h('option', { value: v, selected: v === value }, name)))
  return s
}
function drawTopics() {
  // A menu that is open stays open: the next change draws the list again.
  if ($('topics').contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return
  const q = $('find').value.trim().toLowerCase(), scope = $('scope').value, all = rows('tasks')
  const fits = (t) => (!scope || t.needed === scope) && (!q || `${t.no || ''} ${t.title} ${t.stage || ''} ${t.branch || ''}`.toLowerCase().includes(q))
  const order = { running: 0, review: 1, blocked: 2, you: 3, started: 4, ready: 5, waiting: 6, done: 7 }
  const sort = (l) => l.sort((a, b) => order[status(a)] - order[status(b)] || (b.next ? 1 : 0) - (a.next ? 1 : 0) || (rank[a.needed] ?? 3) - (rank[b.needed] ?? 3) || (a.no || 1e6) - (b.no || 1e6))
  const groups = new Map()
  for (const a of rows('agents').sort((x, y) => (x.topicOrder || 0) - (y.topicOrder || 0) || (x.order || 0) - (y.order || 0))) groups.set(a.topic, [...(groups.get(a.topic) || []), a])
  const kids = [], now = state()
  const yours = sort(all.filter((t) => fits(t) && status(t) === 'you'))
  const fold = (key, cls, head, body, force) => {
    const d = h('details', { class: cls, open: force || openTopics.has(key), ontoggle: () => { if (force) return; d.open ? openTopics.add(key) : openTopics.delete(key); store.set('ford-open', JSON.stringify([...openTopics])) } }, h('summary', {}, ...head), ...body)
    return d
  }
  if (yours.length) kids.push(fold('you', 'agent-box you', [h('span', {}, 'Needs you'), h('i', {}, yours.length)], yours.map((t) => row(t)), !!q))
  for (const [topic, agents] of groups) {
    const body = []
    let live = 0, open = 0, done = 0
    for (const a of agents) {
      const mine = all.filter((t) => agentOf(t) === a), list = sort(mine.filter(fits)), n = (k) => mine.filter((t) => status(t) === k).length
      const finished = n('done'), left = mine.length - finished, run = liveRun(a), last = run || runsOf(a)[0], wait = now.busy(a), working = n('running') > 0 || !!run
      live += working ? 1 : 0; open += left; done += finished
      if ((q || scope) && !list.length) continue
      const state = working ? 'running' : n('blocked') ? 'blocked' : n('review') ? 'review' : n('ready') ? 'ready' : left ? 'waiting' : 'done'
      const full = allDone.has(a.id) || !!q, shown = full ? list : list.filter((t) => status(t) !== 'done'), hidden = list.length - shown.length
      body.push(fold(a.id, 'agent-box ' + state, [h('span', {}, a.name), h('i', {}, `${left} open`), h('em', {}, setting(a))], [
        h('div', { class: 'agent-set' },
          h('label', {}, 'Model', choose(MODELS, a.model, `Model for ${a.name}`, (v) => save('agents/' + a.id, { model: v, changed: Date.now() }))),
          h('label', {}, 'Effort', choose(EFFORTS, a.effort, `Effort for ${a.name}`, (v) => save('agents/' + a.id, { effort: v, changed: Date.now() }))),
          h('button', { type: 'button', onclick: () => editBrief(a.id) }, 'Instructions'),
          run ? h('button', { type: 'button', disabled: !!run.stop, onclick: () => stopRun(run) }, run.stop ? 'Stopping' : 'Stop') : h('button', { class: 'go', type: 'button', disabled: !!wait, onclick: () => startAgent(a.id) }, 'Start')),
        !run && wait ? h('p', { class: 'why' }, wait.why) : null,
        last ? h('p', { class: 'why ' + (runText(last)[1] || '') }, runText(last)[0], last.state === 'asked' && (wakes.get(last.id)?.startsWith('Saved') || Date.now() - last.at > LATE) ? h('button', { type: 'button', class: 'link', onclick: () => fire(last.id) }, 'Try again') : null) : null,
        ...shown.map((t) => row(t)),
        !list.length ? h('p', { class: 'why' }, 'No tasks yet.') : null,
        hidden ? h('button', { type: 'button', class: 'link', onclick: () => { allDone.add(a.id); drawTopics() } }, `Show ${hidden} finished`) : null,
      ].filter(Boolean), !!q))
    }
    if (body.length) kids.push(h('section', { class: 'topic' }, h('h2', {}, topic, h('i', {}, [live ? `${live} at work` : '', `${open} open`, `${done} done`].filter(Boolean).join(' · '))), ...body))
  }
  const lost = sort(all.filter((t) => fits(t) && !agentOf(t) && t.who !== 'You' && status(t) !== 'done'))
  if (lost.length) kids.push(h('section', { class: 'topic' }, h('h2', {}, 'No agent yet'), ...lost.map((t) => row(t))))
  const top = $('topics').scrollTop
  $('topics').replaceChildren(...(kids.length ? kids : [h('p', { class: 'why' }, 'Nothing here.')]))
  $('topics').scrollTop = top
}
function editBrief(id) {
  const a = D.agents.get(id), text = h('textarea', { id: 'brief', rows: 9, maxlength: 3000 })
  text.value = a.brief || ''
  modal(h('h2', {}, a.name), h('p', { class: 'meta' }, `${a.topic}. ${setting(a)}.`), h('label', {}, 'What this agent looks after and has to keep in mind', text),
    h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Cancel'), h('button', { class: 'go', type: 'button', onclick: async () => { if (await save('agents/' + id, { brief: text.value.trim(), changed: Date.now() })) { shut(); toast('Instructions saved.') } } }, 'Save instructions')))
}
function startAgent(id, taskId, words) {
  const a = D.agents.get(id), busy = liveRun(a), wait = !words && state().busy(a)
  if (wait) return toast(wait.why)
  if (busy) return toast(`${a.name} already works on ${busy.title || 'a task'}.`)
  const can = rows('tasks').filter((t) => agentOf(t) === a && t.who !== 'You' && ['ready', 'started', 'blocked'].includes(status(t))).sort((x, y) => (y.next ? 1 : 0) - (x.next ? 1 : 0) || (rank[x.needed] ?? 3) - (rank[y.needed] ?? 3) || (x.no || 1e6) - (y.no || 1e6))
  const task = h('select', { id: 'run-task' }, ...can.map((t) => h('option', { value: t.id, selected: t.id === taskId }, `${t.no ? t.no + '  ' : ''}${t.title}`)), h('option', { value: '', selected: !can.length }, 'Something else, described below'))
  const model = choose(MODELS, a.model, 'Model', () => {}), effort = choose(EFFORTS, a.effort, 'Effort', () => {}), note = h('textarea', { id: 'run-note', rows: words ? 6 : 3, maxlength: 3000 })
  if (words) { note.value = words; task.value = '' }
  const auto = !!D.system.get('worker')?.trigger
  const request = () => {
    const t = D.tasks.get(task.value), words = note.value.trim()
    return [t ? prompt(t) : `Work on this for the project: ${words}`, `You are the agent for ${a.topic}: ${a.name}. ${a.brief || ''}`, t && words ? `Also: ${words}` : '', `I chose the model ${model.value} and the effort ${effort.value} for this work. Start one subagent with exactly this model and effort, and let it do the task.`].filter(Boolean).join('\n')
  }
  modal(h('h2', {}, `Start ${a.name}`), h('label', {}, 'Task', task), h('div', { class: 'two' }, h('label', {}, 'Model', model), h('label', {}, 'Effort', effort)), h('label', {}, 'Anything to add', note),
    h('p', { class: 'meta' }, auto ? 'The agent works in the cloud on a branch of its own, reports here and hands in a review. It never merges. It uses your Claude plan.' : 'Automatic start is not switched on yet. Copy the request and paste it into a new chat of the project. It holds the task, the instructions, the model and the effort.'),
    h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Cancel'), h('button', { class: 'go', type: 'button', onclick: async (e) => {
      const t = D.tasks.get(task.value), words = note.value.trim()
      if (!t && !words) return note.focus()
      if (!auto) {
        const text = request()
        try { await navigator.clipboard.writeText(text); shut(); toast('Copied. Paste it into a new chat of the project.') } catch { modal(h('h2', {}, 'Text for a new chat'), h('textarea', { rows: 12, readonly: true }, text), h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Close'))) }
        return
      }
      if (liveRun(D.agents.get(id))) { shut(); return toast('This agent has just started.') }
      e.target.disabled = true
      const run = `${id}-${Date.now().toString(36)}`
      if (!(await save('runs/' + run, { agent: id, task: t?.id || null, title: t?.title || words.slice(0, 80), note: words, model: model.value, effort: effort.value, state: 'asked', at: Date.now() }, 'set'))) return void (e.target.disabled = false)
      shut()
      openTopics.add(id)
      await fire(run)
    } }, auto ? 'Start agent' : 'Copy request')))
}
async function fire(run) {
  if (await wake(`Topic agent run ${run}.`, run, 'worker')) toast('Agent started. Its first report comes in a few minutes.')
  drawTasks()
}
async function stopRun(r) {
  // Before it starts, the run is simply taken back. Later the agent reads the wish at its next report.
  if (r.state === 'asked') { if (await save('runs/' + r.id, { state: 'stopped', stop: true, note: 'Taken back before it started', seen: Date.now() })) toast('Taken back.') }
  else if (await save('runs/' + r.id, { stop: true })) toast('The agent stops at its next report and keeps its branch.')
}

// What changed since the last visit. The time is kept in this browser only.
const before = +store.get('ford-visit') || 0
function drawSince() {
  const news = rows('events').filter((e) => e.at > before).sort((a, b) => b.at - a.at)
  $('since').hidden = !before || !news.length || screen !== 'main'
  if (news.length) $('since').replaceChildren(h('span', {}, `${news.length} ${news.length === 1 ? 'update' : 'updates'} since your last visit`), h('button', { type: 'button', class: 'link', onclick: () => modal(h('h2', {}, 'Since your last visit'), news.slice(0, 40).map((e) => h('p', {}, e.text, h('span', { class: 'meta' }, '  ' + ago(e.at)))), h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Close'))) }, 'Show'))
}
addEventListener('pagehide', () => store.set('ford-visit', Date.now()))

// ---------------------------------------------------------------- embedded pages
const frames = new Map()
// Artifacts inside artifacts do not run in every view, for example in the installed app.
// The main flight deck then comes from the copy in deck/, other versions get a button.
const COPY = 'deck/index.html'
function standIn(host, url, why) {
  const mine = frames.get(host)
  if (!mine || mine.url !== url || mine.standIn) return
  mine.standIn = true
  mine.handle?.remove?.()
  mine.handle = null
  if (host === $('env')) {
    mine.copy = true
    host.replaceChildren(h('iframe', { src: COPY, title: 'Ford Flight Deck Control', allow: 'autoplay; fullscreen; gamepad' }))
    drawEnvironment()
  } else host.replaceChildren(h('div', { class: 'empty' }, h('h2', {}, 'This version opens in its own window'), h('p', {}, why), h('p', {}, h('a', { class: 'open', href: safe(url) || '#', target: '_blank', rel: 'noopener' }, 'Open this version'))))
}
const NO_EMBED = 'This view cannot show another page inside the dashboard. In the browser it appears right here.'
async function show(host, url) {
  const old = frames.get(host)
  if (old?.url === url) return
  if (old?.copy) return void (old.url = url)
  old?.handle?.remove?.()
  const slot = h('div', { style: 'width:100%;height:100%' }, h('p', { class: 'wait' }, 'Loading the flight deck'))
  host.replaceChildren(slot)
  const mine = { url }
  frames.set(host, mine)
  if (embed === undefined) return void setTimeout(() => { if (frames.get(host) === mine && !embed) standIn(host, url, NO_EMBED) }, 5000)
  if (!embed || !safe(url)) return standIn(host, url, NO_EMBED)
  try {
    const handle = await embed.render(slot, { server: 'Artifacts', tool: 'render_artifact', input: { slug: url }, editable: false, theme: 'dark' })
    if (frames.get(host) !== mine) return void handle?.remove?.()
    mine.handle = handle
    const check = (e) => { if (['blocked', 'fallback'].includes(e?.status)) standIn(host, url, NO_EMBED) }
    check(handle)
    handle?.onStatus?.(check)
    setTimeout(() => { if (frames.get(host) === mine && handle?.status === 'loading') standIn(host, url, NO_EMBED) }, 25000)
  } catch { if (frames.get(host) === mine) standIn(host, url, NO_EMBED) }
}
function drop(host) { frames.get(host)?.handle?.remove?.(); frames.delete(host); host.replaceChildren() }
// ---------------------------------------------------------------- the film as a file
// The copy of the flight deck records the film on this device, and the dashboard saves it.
let saver = null, film = null, ordered = null
const filmButton = h('button', { type: 'button', class: 'go', hidden: true, style: 'display:block;width:100%;margin-top:8px;min-height:44px;font-size:16px', onclick: () => (film ? keepFilm() : orderFilm()) }, 'Download the film')
const filmNote = h('span', { role: 'status' })
function orderFilm() {
  const host = $('env'), mine = frames.get(host)
  if (ordered) return
  if (!mine) return void (filmNote.textContent = ' The flight deck is not ready yet. ')
  if (!mine.copy) {
    mine.handle?.remove?.()
    Object.assign(mine, { handle: null, standIn: true, copy: true })
    host.replaceChildren(h('iframe', { src: COPY, title: 'Ford Flight Deck Control', allow: 'autoplay; fullscreen; gamepad' }))
  }
  filmNote.textContent = ' Loading the flight deck for the recording. '
  const ask = () => host.querySelector('iframe')?.contentWindow?.postMessage({ ford: 'record-film' }, '*')
  const since = Date.now()
  // Ask until the deck answers: it listens once the ship is loaded
  ordered = setInterval(() => { if (Date.now() - since < 120000) return ask(); endOrder(' The flight deck did not answer. Try again. ') }, 1000)
  ask()
}
function endOrder(text) { clearInterval(ordered); ordered = null; filmNote.textContent = text }
addEventListener('message', (e) => {
  const deck = $('env').querySelector('iframe')?.contentWindow
  if (e.data?.ford !== 'film' || !deck || e.source !== deck) return
  // The copy cannot save files itself. It may show its own button when this page can.
  if (e.data.state === 'hello') return void (saver && deck.postMessage({ ford: 'save-here' }, '*'))
  // A film recorded with that button arrives without an order from here
  if (!ordered && e.data.state !== 'done') return
  if (e.data.state === 'recording') {
    clearInterval(ordered)
    ordered = true
    filmNote.textContent = ' Recording the film, about 20 seconds. Keep this screen open. '
  } else if (e.data.state === 'done' && e.data.blob instanceof Blob) {
    film = { blob: e.data.blob, name: e.data.name === 'Ford-Film.mp4' ? 'Ford-Film.mp4' : 'Ford-Film.webm' }
    endOrder('')
    keepFilm()
  } else if (e.data.state === 'failed') endOrder(` ${e.data.why} `)
})
async function keepFilm() {
  try {
    await saver.save({ filename: film.name, data: film.blob })
    film = null
    filmNote.textContent = ' Saved. '
  } catch { filmNote.textContent = ' Not saved yet. ' }
  filmButton.textContent = film ? 'Save the film' : 'Download the film'
}

function drawEnvironment() {
  const e = D.system.get('environment')
  if (!e) return
  const copied = frames.get($('env'))?.copy, behind = copied && e.deck && e.commit && e.deck !== e.commit
  $('env-note').replaceChildren([e.contents, e.updated && 'updated ' + ago(e.updated)].filter(Boolean).join(' · '), behind ? ' · This copy is one merge behind. ' : '  ', safe(e.url) ? h('a', { href: e.url, target: '_blank', rel: 'noopener' }, 'Open in its own window') : '', ' · ', filmButton, filmNote)
  if (screen === 'main') show($('env'), e.url)
}

// ---------------------------------------------------------------- the model stage
let stage = null, stageAt = null, cur = { model: null, now: null, old: null, mode: 'side' }, light = 'day', wire = false, solo = false, pick = null
function open3d() {
  if (stage) return stage
  try {
    stage = createStage($('canvas'), {
      onPick: (p) => { pick = p; solo = false; drawPart() },
      onProgress: (what, n, t) => { $('loading').hidden = false; $('loading').querySelector('p').textContent = `Loading ${what}: ${(n / 1e6).toFixed(1)} of ${(t / 1e6).toFixed(1)} MB`; $('loading').querySelector('progress').value = n / t },
      onSplit: (f) => { $('tag-new').hidden = !!f; $('tag-old').hidden = !f },
    })
  } catch { $('loading').hidden = false; $('loading').querySelector('p').textContent = 'This browser cannot start WebGL, so models cannot be shown.'; return null }
  stage.onMove = (id, v) => { const r = motions.get(id); if (r) { r.input.value = v; r.out.textContent = r.text(v) } }
  $('looks').append(
    ...stage.looks.map((l) => h('button', { type: 'button', onclick: () => stage.view(l) }, l)),
    h('button', { type: 'button', id: 'b-light', onclick: () => { light = { day: 'dusk', dusk: 'night', night: 'day' }[light]; stage.light(light); $('b-light').textContent = 'Light: ' + light } }, 'Light: day'),
    h('button', { type: 'button', id: 'b-wire', 'aria-pressed': 'false', onclick: () => { wire = !wire; stage.wire(wire); $('b-wire').setAttribute('aria-pressed', wire) } }, 'Mesh'),
  )
  return stage
}
const roundOf = (m, id) => m?.rounds?.find((r) => r.id === id)
async function showModel(model, now, old, host) {
  if (!open3d() || !model) return
  if (stageAt !== host) { host.append($('stage')); stageAt = host }
  $('stage').hidden = false
  stage.run(true)
  now ||= model.rounds[0].id
  if (old === now) old = ''
  const same = cur.model === model.id && cur.now === now && cur.old === (old || '') && cur.stamp === JSON.stringify(model.rounds)
  if (same) return
  cur = { ...cur, model: model.id, now, old: old || '', stamp: JSON.stringify(model.rounds) }
  const options = (sel, none) => [none && h('option', { value: '' }, none), ...model.rounds.map((r) => h('option', { value: r.id, selected: r.id === sel }, r.id + (r.state === 'main' ? ' (in use)' : r.state === 'review' ? ' (in review)' : '')))].filter(Boolean)
  $('round-new').replaceChildren(...options(now))
  $('round-old').replaceChildren(...options(old, 'Nothing'))
  mode(cur.mode)
  drawFacts(model)
  $('motions').replaceChildren()
  $('loading').hidden = false
  $('loading').querySelector('p').textContent = `Loading ${now}`
  try {
    if (!(await stage.show(model, roundOf(model, now), roundOf(model, old)))) return
    $('loading').hidden = true
    drawMotions()
    drawNotes()
  } catch (e) { $('loading').querySelector('p').textContent = `This version did not load: ${e.message}`; cur.model = null }
}
const again = () => showModel(D.models.get(cur.model), $('round-new').value, $('round-old').value, stageAt)
$('round-new').onchange = $('round-old').onchange = again
function mode(m) {
  cur.mode = m
  const on = !!cur.old
  stage.mode(on ? m : 'single')
  for (const b of document.querySelectorAll('#modes button')) { b.setAttribute('aria-pressed', on && b.dataset.mode === m); b.disabled = !on }
  $('handle').hidden = !on || m !== 'slider'
  $('tag-old').textContent = cur.old
  $('tag-new').textContent = cur.now
  $('tag-old').hidden = !on || m === 'flicker'
  $('tag-new').hidden = !on
}
$('modes').onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) mode(b.dataset.mode) }
const slide = (x) => { x = Math.min(0.98, Math.max(0.02, x)); $('handle').style.left = x * 100 + '%'; $('handle').setAttribute('aria-valuenow', Math.round(x * 100)); stage.split(x) }
$('handle').onpointerdown = (e) => { e.target.setPointerCapture(e.pointerId); e.target.onpointermove = (m) => { const b = $('view').getBoundingClientRect(); slide((m.clientX - b.left) / b.width) } }
$('handle').onpointerup = $('handle').onpointercancel = (e) => (e.target.onpointermove = null)
$('handle').onkeydown = (e) => { const s = { ArrowLeft: -2, ArrowRight: 2 }[e.key]; if (s) { slide((+$('handle').getAttribute('aria-valuenow') + s) / 100); e.preventDefault() } }

function drawFacts(model) {
  const a = roundOf(model, cur.now), b = roundOf(model, cur.old)
  const diff = (k) => { if (!b || a[k] == null || !b[k]) return ''; const p = Math.round((a[k] / b[k] - 1) * 100); return p ? (p > 0 ? '+' : '−') + Math.abs(p) + '%' : 'same' }
  const line = (name, k, f) => a[k] != null && h('tr', {}, h('td', {}, name), b && h('td', {}, f(b[k])), h('td', {}, f(a[k])), b && h('td', {}, diff(k)))
  $('facts').replaceChildren(h('h3', {}, `${model.name} ${cur.now}`), a.summary ? h('p', {}, a.summary) : '',
    h('table', {}, ...[h('tr', {}, h('th'), b && h('th', {}, cur.old), h('th', {}, cur.now), b && h('th', {}, 'Change')), line('Triangles', 'triangles', num), line('Draw calls', 'draws', num), line('File', 'bytes', mb)].filter(Boolean)))
}
const motions = new Map()
function drawMotions() {
  motions.clear()
  const items = stage.items(), groups = {}
  for (const r of items) (groups[r.group] ??= []).push(r)
  const play = (b, on) => { b.replaceChildren(svg(on ? PAUSE : PLAY)); b.setAttribute('aria-pressed', on) }
  $('motions').replaceChildren(h('h3', {}, 'Moving parts'),
    items.length ? h('div', { class: 'seg' },
      h('button', { type: 'button', onclick: () => { for (const [id, m] of motions) { stage.play(id); play(m.button, true) } } }, 'Move everything'),
      h('button', { type: 'button', onclick: () => { stage.rest(); drawMotions() } }, 'Back to rest')) : h('p', { class: 'meta' }, 'This version has no moving parts.'),
    ...Object.entries(groups).map(([g, list]) => h('section', {}, h('h3', {}, g), ...list.map((r) => {
      const text = (v) => (r.unit === '%' ? Math.round(v * 100) + '%' : Number(v).toFixed(r.unit === '°' ? 0 : 1) + r.unit), id = 'm-' + r.id.replace(/\W/g, '-')
      const input = h('input', { id, type: 'range', min: r.min, max: r.max, step: 'any' }), out = h('output', { for: id }, text(r.value)), button = h('button', { type: 'button', 'aria-label': 'Play ' + r.label })
      input.value = r.value
      input.oninput = () => { stage.play(r.id, false); play(button, false); stage.set(r.id, +input.value); out.textContent = text(input.value) }
      button.onclick = () => { const on = !stage.playing(r.id); stage.play(r.id, on); play(button, on) }
      play(button, stage.playing(r.id))
      motions.set(r.id, { input, out, text, button })
      const only = cur.old && r.in.length === 1 ? h('small', {}, r.in[0] ? `  only in ${cur.old}` : `  new in ${cur.now}`) : null
      return h('div', { class: 'row' }, button, h('label', { for: id }, r.label, only), out, input)
    }))))
}
function drawPart() {
  $('part').hidden = !pick
  if (!pick) return
  const round = pick.slot ? cur.old : cur.now, at = { ...pick }
  $('part').replaceChildren(h('strong', {}, pick.name.replace(/_/g, ' ')), ` in ${round}`, h('div', {},
    h('button', { type: 'button', 'aria-pressed': String(solo), onclick: () => { solo = stage.isolate(!solo); drawPart() } }, 'Only this part'),
    h('button', { type: 'button', onclick: () => {
      const text = h('textarea', { id: 'note-text', maxlength: 1500 })
      modal(h('h2', {}, 'Note on this part'), h('p', { class: 'meta' }, `${at.name}, ${round}. The next chat that works on this model reads it.`), h('label', {}, 'What should change', text),
        h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Cancel'), h('button', { class: 'go', type: 'button', onclick: async () => {
          if (!text.value.trim()) return text.focus()
          if (await save('notes/n' + Date.now().toString(36), { model: cur.model, round, node: at.node, part: at.name, local: at.local, text: text.value.trim(), at: Date.now(), done: false }, 'set')) { shut(); toast('Note saved.') }
        } }, 'Save note')))
      text.focus()
    } }, 'Add a note'),
    h('button', { type: 'button', onclick: () => stage.select(null) }, 'Close')))
}
function drawNotes() {
  if (!cur.model) return
  const list = rows('notes').filter((n) => n.model === cur.model && !n.done).sort((a, b) => b.at - a.at)
  stage?.showNotes(list)
  $('notes').replaceChildren(h('h3', {}, 'Notes'), ...(list.length ? list.map((n) => h('div', { class: 'note' }, h('em', {}, `${String(n.part).replace(/_/g, ' ')}, ${n.round}, ${ago(n.at)}`), n.text, h('div', {}, h('button', { type: 'button', class: 'link', onclick: () => save('notes/' + n.id, { done: true }) }, 'Resolved')))) : [h('p', { class: 'meta' }, 'Click a part to pin a note to it.')]))
}

// ---------------------------------------------------------------- models and reviews
const chosen = { model: null, review: null }
function drawModels() {
  const list = rows('models').sort((a, b) => (a.order || 0) - (b.order || 0))
  chosen.model ||= list[0]?.id
  $('shelf').replaceChildren(h('h2', {}, 'Models'), ...list.map((m) => h('button', { type: 'button', class: 'card', 'aria-pressed': String(m.id === chosen.model), onclick: () => { chosen.model = m.id; drawModels() } }, h('strong', {}, m.name), h('span', {}, `${m.rounds.find((r) => r.state === 'main')?.id || m.rounds[0].id} in use · ${m.rounds.length} ${m.rounds.length === 1 ? 'version' : 'versions'}`))))
  const m = D.models.get(chosen.model)
  // The people bend and are drawn in their own way, so they bring their own page.
  const own = $('models-body').querySelector('iframe'), page = screen === 'models' && m?.kind === 'page' ? m.rounds[0].file : null
  if (own && own.getAttribute('src') !== page) own.remove()
  if (page) {
    if (stageAt === $('models-body')) { $('stage').hidden = true; stage?.run(false) }
    if (!$('models-body').querySelector('iframe')) $('models-body').append(h('iframe', { src: page, title: m.name }))
    return
  }
  if (screen === 'models' && m) { if (cur.model === m.id && stageAt === $('models-body')) showModel(m, cur.now, cur.old, $('models-body')); else showModel(m, m.rounds[0].id, '', $('models-body')) }
}
const mergeOf = (r) => rows('merges').filter((m) => m.review === r.id).sort((a, b) => (b.at || 0) - (a.at || 0))[0]
const pending = () => state().pending()
const rounds = (n) => `${n} ${n === 1 ? 'round' : 'rounds'}`
function drawReview() {
  const list = pending()
  $('n-review').hidden = !list.length
  $('n-review').textContent = list.length
  if (screen !== 'review') return
  if (!list.some((r) => r.id === chosen.review) && !list.some((r) => state().chain(r).covers.some((o) => o.id === chosen.review))) chosen.review = list[0]?.id || null
  $('queue').replaceChildren(h('h2', {}, 'Waiting for you'), ...(list.length ? list.map((r) => h('button', { type: 'button', class: 'card', 'aria-pressed': String(r.id === chosen.review), onclick: () => { chosen.review = r.id; drawReview() } }, h('strong', {}, r.title), h('span', {}, `${state().chain(r).covers.length ? rounds(state().chain(r).covers.length + 1) + ' together · ' : ''}${r.branch} · ${ago(r.at)}`))) : [h('p', { class: 'card' }, h('span', {}, 'Nothing waits for review.'))]))
  const body = $('review-body'), r = D.reviews.get(chosen.review)
  const f = state(), covers = r ? f.chain(r).covers : [], stop = r && f.blocker(r), later = r ? f.after(r) : [], whole = r && f.inside(r)
  const stamp = r ? JSON.stringify([r, covers.map((o) => o.id), stop, later.map((o) => o.id), whole?.id]) : ''
  if (body.dataset.stamp === stamp && body.childElementCount) return
  body.dataset.stamp = stamp
  if (stageAt === body.lastChild) { document.body.append($('stage')); $('stage').hidden = true; stageAt = null; cur.model = null }
  for (const host of frames.keys()) if (host.classList.contains('hold')) drop(host)
  if (!r) return body.replaceChildren(h('div', { class: 'empty' }, h('h2', {}, 'Nothing waits for you'), h('p', {}, 'A finished task appears here with the new version, the previous version and the test results.')))
  const tone = { passed: 'ready', failed: 'blocked', open: 'waiting' }, colour = { passed: 'var(--green)', failed: 'var(--red)', open: 'var(--dim)' }
  const top = h('div', { class: 'verdict' },
    h('div', {}, h('h2', {}, r.title), h('p', { class: 'meta' }, `Branch ${r.branch} at ${short(r.commit)}, ${r.files || '?'} files`),
      h('ul', {}, ...(r.changes || []).map((c) => h('li', {}, c))),
      covers.length ? h('p', { class: 'meta' }, 'This approval also covers: ', ...covers.flatMap((o, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'link', onclick: () => { chosen.review = o.id; drawReview() } }, o.title)])) : null,
      whole ? h('p', { class: 'meta' }, 'Part of ', h('button', { type: 'button', class: 'link', onclick: () => { chosen.review = whole.id; drawReview() } }, whole.title), '. Approve that one to merge everything at once.') : null,
      h('div', { class: 'checks' }, ...(r.checks || []).map((c) => h('span', { class: tone[c.state], style: `--c:${colour[c.state] || 'var(--dim)'}` }, `${c.name}: ${c.detail || c.state}`)))),
    h('div', { class: 'act' }, h('button', { class: 'go', type: 'button', disabled: !!stop, onclick: () => decide(r, 'approve') }, covers.length ? `Approve ${rounds(covers.length + 1)}` : 'Approve merge'), h('button', { type: 'button', onclick: () => decide(r, 'return') }, 'Send back'),
      stop ? h('p', { class: 'meta stop' }, stop.why) : later.length ? h('p', { class: 'meta' }, `Once this is merged, ${later.map((o) => o.title).join(' and ')} will need an update.`) : null,
      stop?.update && D.agents.size ? h('button', { type: 'button', onclick: () => askUpdate(r) }, 'Let an agent update it') : null))
  if (r.kind === 'model') {
    const host = h('div', { style: 'overflow:hidden' })
    body.replaceChildren(top, host)
    showModel(D.models.get(r.model), r.now, r.old, host)
  } else if (r.kind === 'scene') {
    const hold = h('div', { class: 'hold' }), seg = h('div', { class: 'seg' })
    const pickOne = (k) => { show(hold, r[k].url); for (const b of seg.children) b.setAttribute('aria-pressed', b.dataset.k === k) }
    for (const k of ['now', 'old']) if (r[k]?.url) seg.append(h('button', { type: 'button', 'data-k': k, onclick: () => pickOne(k) }, (k === 'now' ? 'New: ' : 'Before: ') + r[k].name))
    body.replaceChildren(top, h('div', { class: 'scene' }, seg, hold))
    pickOne('now')
  } else body.replaceChildren(top, h('div', { class: 'empty' }, h('h2', {}, 'No picture to compare'), h('p', {}, 'This change has only text, tools or data.'), safe(r.link) ? h('p', {}, h('a', { href: r.link }, 'Read the changes on GitHub')) : null))
}
function askUpdate(r) {
  const t = D.tasks.get((r.tasks || [])[0]), a = (t && agentOf(t)) || D.agents.get('tools')
  startAgent(a.id, null, `Update the branch ${r.branch} of the review ${r.id}: merge the newest main and the newest version of every open round it contains, solve the conflicts so that both sides keep working, test it, and hand in the review again with the new commit. Add nothing new.`)
}
function decide(r, action) {
  const covers = action === 'approve' ? state().chain(r).covers : []
  const yes = action === 'approve', note = h('textarea', { id: 'decision-note', maxlength: 2000 })
  modal(h('h2', {}, yes ? 'Approve this merge?' : 'Send it back?'),
    h('p', {}, yes ? `The merge agent will test ${r.branch} together with the current main, merge it and update the flight deck. If main changed or a test fails, it stops and says so.` : `${r.branch} stays unmerged. The next chat that works on it reads your note.`),
    covers.length ? h('p', {}, `It covers ${rounds(covers.length + 1)}: ${[...covers, r].map((o) => o.title).join('; ')}. Undo takes back all of them together.`) : null,
    h('p', { class: 'meta' }, `Only commit ${short(r.commit)} is covered. A newer commit needs a new decision.`),
    h('label', {}, yes ? 'Note for the agent, if any' : 'What should change', note),
    h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Cancel'), h('button', { class: yes ? 'go' : '', type: 'button', onclick: async (e) => {
      if (!yes && !note.value.trim()) return note.focus()
      if (yes && state().blocker(D.reviews.get(r.id) || r)) { shut(); drawReview(); return toast('Something changed, so this cannot be approved now.') }
      e.target.disabled = true
      const id = `${r.id}-${short(r.commit)}-${Date.now().toString(36)}`
      if (!(await save('decisions/' + id, { review: r.id, branch: r.branch, commit: r.commit, action, note: note.value.trim(), at: Date.now(), ...(covers.length ? { covers: covers.map((o) => ({ review: o.id, branch: o.branch, commit: o.commit })) } : {}) }, 'set'))) return void (e.target.disabled = false)
      shut()
      if (yes) { location.hash = 'merges'; await wake(`Approved in the dashboard: decision ${id}.`, id) } else toast('Sent back with your note.')
    } }, yes ? 'Approve merge' : 'Send back')))
}

// ---------------------------------------------------------------- the merge agent
const wakes = new Map()
const REASON = { approval_required: 'the start was not allowed', not_in_manifest: 'this page may not start scheduled tasks for you', server_not_connected: 'the Claude Code Remote connector is not available here', blocked_by_policy: 'starting scheduled tasks is not available from a page', needs_reauth: 'the Claude Code Remote connector needs a new sign-in' }
async function wake(text, id, which = 'agent') {
  const agent = D.system.get(which)
  const fail = (why) => { wakes.set(id, 'Saved, but the agent did not start: ' + why); drawMerges(); drawTasks(); toast('The agent did not start: ' + why); return false }
  if (!agent?.trigger) return fail('it is not set up')
  if (!mcp) return fail('this view cannot reach scheduled tasks')
  try { await mcp.callTool(REMOTE, 'fire_trigger', { trigger_id: agent.trigger, text }); wakes.set(id, 'Agent started'); drawMerges(); return true } catch (e) { return fail(REASON[e.code] || e.message || e.code) }
}
const STEPS = ['checking', 'testing', 'merging', 'building', 'done'], STEP = { checking: 'Check', testing: 'Test', merging: 'Merge', building: 'Update deck', done: 'Done' }
function drawMerges() {
  const ds = rows('decisions').filter((d) => d.action === 'approve' || d.action === 'undo').sort((a, b) => b.at - a.at)
  const of = (d) => D.merges.get(d.id), open = ds.filter((d) => !['done', 'stopped'].includes(of(d)?.step))
  $('n-merges').hidden = !open.length
  $('n-merges').textContent = open.length
  if (screen !== 'merges') return
  const agent = D.system.get('agent'), test = D.system.get('test')
  const line = (d) => {
    const m = of(d), r = D.reviews.get(d.review), at = m ? STEPS.indexOf(m.step === 'stopped' ? m.at_step : m.step) : -1
    const undone = ds.some((u) => u.action === 'undo' && u.of === d.id)
    return h('div', { class: 'merge' }, h('div', {}, h('strong', {}, (d.action === 'undo' ? 'Undo: ' : '') + (r?.title || d.branch) + (d.covers?.length ? ` and ${rounds(d.covers.length)} in it` : '')), h('p', {}, `${d.branch} at ${short(d.commit)}, ${d.action === 'undo' ? 'undo asked' : 'approved'} ${ago(d.at)}${m?.result ? ', merged as ' + short(m.result) : ''}`),
      h('div', { class: 'steps' }, ...STEPS.map((s, i) => h('i', { class: m?.step === 'stopped' && i === at ? 'bad' : i <= at ? 'on' : '' }, STEP[s]))),
      h('p', {}, m?.note || wakes.get(d.id) || (m ? '' : 'Waits for the agent.'))),
    m?.step === 'done' && d.action === 'approve' && !undone ? h('button', { type: 'button', onclick: () => undo(d, m) }, 'Undo') : (!m && (wakes.get(d.id) || 'Saved').startsWith('Saved')) || m?.step === 'stopped' ? h('button', { type: 'button', onclick: () => wake(`Try again: decision ${d.id}.`, d.id) }, m ? 'Try again' : 'Start agent') : '')
  }
  const finished = ds.filter((d) => !open.includes(d))
  const returned = rows('decisions').filter((d) => d.action === 'return').sort((a, b) => b.at - a.at)
  $('merge-body').replaceChildren(
    h('div', { class: 'agent' }, h('div', {}, h('strong', {}, 'Merge agent'), h('p', {}, agent?.trigger ? `Starts when you approve. ${agent.last ? 'Last run ' + ago(agent.last) + ': ' + (agent.result || 'finished') : 'It has not run yet.'}` : 'Not set up yet.'), h('p', { id: 'test-note' }, testText(test))), h('button', { type: 'button', onclick: async () => { const id = Date.now().toString(36); if (!(await save('system/test', { asked: id, at: Date.now() }, 'set'))) return; await wake(`Connection test ${id}.`, 'test') } }, 'Test the connection')),
    h('h2', {}, 'In progress'), ...(open.length ? open.map(line) : [h('p', { class: 'meta' }, 'No merge is running.')]),
    h('h2', {}, 'Finished'), ...(finished.length ? finished.map(line) : [h('p', { class: 'meta' }, 'Merges approved here will be listed with an Undo button.')]),
    returned.length ? h('h2', {}, 'Sent back') : '', ...returned.map((d) => h('div', { class: 'merge' }, h('div', {}, h('strong', {}, D.reviews.get(d.review)?.title || d.branch), h('p', {}, `${d.branch} at ${short(d.commit)}, ${ago(d.at)}`), h('p', {}, d.note)))))
}
const testText = (t) => (!t ? 'The connection has not been tested.' : t.answered === t.asked ? `Connection works. The agent answered in ${Math.max(1, Math.round((t.answeredAt - t.at) / 60000))} min.` : wakes.get('test')?.startsWith('Saved') ? wakes.get('test') : `Test sent ${ago(t.at)}. Waiting for the answer.`)
function undo(d, m) {
  modal(h('h2', {}, 'Undo this merge?'), h('p', {}, `The agent adds a commit that reverses ${short(m.result)}. It runs the same tests first. Nothing is removed from the history.`), h('div', { class: 'end' }, h('button', { type: 'button', onclick: shut }, 'Cancel'), h('button', { type: 'button', onclick: async (e) => {
    e.target.disabled = true
    const id = `undo-${d.id}`.slice(0, 150)
    if (await save('decisions/' + id, { action: 'undo', of: d.id, review: d.review, branch: d.branch, commit: m.result, at: Date.now() }, 'set')) { shut(); await wake(`Undo asked in the dashboard: decision ${id}.`, id) } else e.target.disabled = false
  } }, 'Undo merge')))
}

// ---------------------------------------------------------------- screens and data
const SCREENS = ['main', 'map', 'review', 'models', 'merges']
function route() {
  const k = location.hash.slice(1)
  screen = SCREENS.includes(k) ? k : 'main'
  for (const s of SCREENS) $('screen-' + s).hidden = s !== screen
  for (const a of document.querySelectorAll('#bar nav a')) a.hash === '#' + screen ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
  if (stage) stage.run(screen === 'models' || screen === 'review')
  // The stage is one element. Coming back to a screen draws its model again.
  if (screen === 'review') { if (stageAt !== $('review-body').lastChild) $('review-body').dataset.stamp = ''; drawReview() }
  drawModels()
  if (screen === 'merges') drawMerges()
  // The deck map is a page of its own in map/. It starts when it is opened for the first time.
  if (screen === 'map' && !$('screen-map').firstElementChild) $('screen-map').append(h('iframe', { src: 'map/index.html', title: 'Deck map' }))
  if (screen === 'main') { drawEnvironment(); drawTasks() }
  drawSince()
}
addEventListener('hashchange', route)

const DRAW = { tasks: [drawTasks], agents: [drawTasks], runs: [drawTasks], reviews: [drawReview, drawMerges, drawTasks], decisions: [drawReview, drawMerges], merges: [drawReview, drawMerges], models: [drawModels, () => screen === 'review' && ($('review-body').dataset.stamp = '', drawReview())], notes: [drawNotes], events: [drawSince], system: [drawEnvironment, drawMerges] }
const line = (text) => ($('state').textContent = text)
function summary() {
  const t = rows('tasks'), live = t.filter((x) => status(x) === 'running' && x.seen && Date.now() - x.seen < QUIET).length
  if (t.length) line(`${t.filter((x) => x.state === 'done').length} of ${t.length} tasks done · ${live} ${live === 1 ? 'chat' : 'chats'} at work`)
}
async function start() {
  route()
  const use = (n) => (self.claude?.use ? self.claude.use(n).catch(() => null) : Promise.resolve(null))
  use('embed').then((e) => { embed = e || null; if (!frames.get($('env'))?.copy) { frames.delete($('env')); drawEnvironment() } if (screen === 'review') { $('review-body').dataset.stamp = ''; drawReview() } })
  use('mcp').then((m) => (mcp = m))
  use('downloads').then((d) => { saver = d; filmButton.hidden = !d })
  db = await use('db')
  if (!db) return line('The project data is not available in this view')
  const slow = setTimeout(() => line('The project data is slow to answer'), 10000)
  for (const k in D) {
    const q = k === 'events' ? db.collection(k).orderBy('at', 'desc').limit(60) : db.collection(k)
    q.onSnapshot((s) => {
      D[k] = new Map(s.docs.map((d) => [d.id, { ...d.data(), id: d.id }]))
      if (!s.metadata.fromCache) { seen.add(k); if (seen.has('tasks')) clearTimeout(slow) }
      for (const f of DRAW[k]) f()
      summary()
    }, (e) => line(`The project data stopped: ${e.code}. Load the page again.`))
  }
  setInterval(() => { if (document.hidden) return; summary(); if (screen === 'main') { if (!$('board').contains(document.activeElement)) drawTasks(); drawEnvironment() } }, 60000)
}
start()
if (/[?&]qa\b/.test(location.search)) self.dashboardQA = { get stage() { return stage }, D }
