// What may be approved or started, and why not. No page and no database in here, so that
// tests/flow.test.mjs can check it. The fields contains, conflicts and paths of a review
// come from tools/chain.mjs.
const list = (x) => x || []

export function flow({ reviews, decisions, merges, tasks = [] }) {
  const decisionOf = (r) => decisions.filter((d) => d.review === r.id && d.commit === r.commit).sort((a, b) => b.at - a.at)[0],
    stepOf = (d) => merges.find((m) => m.id === d.id)?.step,
    approved = (r) => r.status === 'open' && decisionOf(r)?.action === 'approve',
    moving = (r) => approved(r) && stepOf(decisionOf(r)) !== 'stopped' && stepOf(decisionOf(r)) !== 'done',
    byBranch = (b) => reviews.filter((r) => r.branch === b && r.status !== 'replaced').sort((a, b) => b.at - a.at)[0]

  // The open reviews that this one already contains, and those it has only in an older version.
  function chain(r) {
    const covers = [], older = [], first = []
    for (const c of list(r.contains)) {
      const o = byBranch(c.branch)
      if (!o || o.id === r.id || o.status !== 'open') continue
      // Approved on its own. The merge agent may have added main to it, so its commit can differ.
      if (approved(o)) {
        if (moving(o)) first.push(o)
        continue
      }
      ;(!c.behind && o.commit === c.commit ? covers : older).push(o)
    }
    return { covers: covers.sort((a, b) => a.at - b.at), older, first }
  }
  // A round inside a longer chain needs no card of its own, unless the chain was sent back.
  const inside = (r) => reviews.find((o) => o.id !== r.id && o.status === 'open' && decisionOf(o)?.action !== 'return' && chain(o).covers.includes(r))
  const pending = () => reviews.filter((r) => r.status === 'open' && !decisionOf(r) && !inside(r)).sort((a, b) => a.at - b.at)

  // {why, update}: the approval is blocked. update: only a new commit helps, waiting does not.
  function blocker(r) {
    const { covers, older, first } = chain(r), own = new Set([r, ...covers])
    if ([...own].some((o) => list(o === r ? r.checks : []).some((c) => c.state === 'failed'))) return { why: 'A check failed, so this cannot be approved.' }
    if (older.length) return { why: `It contains an older version of: ${older.map((o) => o.title).join(', ')}. It has to take in the newest one first.`, update: true }
    if (first.length) return { why: `Wait for ${first.map((o) => o.title).join(' and ')}, which this stands on and which is being merged now.` }
    for (const c of list(r.conflicts)) {
      const o = c.with === 'main' ? null : byBranch(c.with)
      if (c.with === 'main' || o?.status === 'merged') return { why: `${o ? o.title + ' was merged. ' : ''}This no longer fits main (${c.files.slice(0, 3).join(', ')}${c.files.length > 3 ? ' and more' : ''}). It needs an update first.`, update: true }
      if (o && !own.has(o)) {
        const through = moving(o) ? o : reviews.find((x) => moving(x) && chain(x).covers.includes(o))
        if (through) return { why: `Wait for ${through.title}, which is being merged and changes the same files. After that this needs an update.` }
      }
    }
    return null
  }
  // Other open reviews that need an update once this one is merged.
  function after(r) {
    const own = new Set([r, ...chain(r).covers]), out = new Set()
    for (const o of own) for (const c of list(o.conflicts)) { const x = byBranch(c.with); if (x?.status === 'open' && !own.has(x)) out.add(inside(x) && !own.has(inside(x)) ? inside(x) : x) }
    for (const x of pending()) if (!own.has(x) && list(x.conflicts).some((c) => [...own].some((o) => o.branch === c.with))) out.add(x)
    return [...out]
  }
  // An agent does not start while work that is not merged changes its files.
  const meets = (areas, files) => list(files).some((f) => list(areas).some((a) => f.startsWith(a) || a.startsWith(f)))
  function busy(agent) {
    const r = reviews.filter((o) => o.status === 'open' && meets(agent.areas, o.paths)).map((o) => inside(o) || o).sort((a, b) => b.at - a.at)[0]
    if (r) return { why: `Waits for ${r.title}. It is not merged yet and changes the files of this agent.`, review: r.id }
    const t = tasks.find((o) => o.state === 'running' && meets(agent.areas, o.writes))
    return t ? { why: `Waits for the task ${t.title}, which changes the files of this agent.`, task: t.id } : null
  }
  return { decisionOf, chain, inside, pending, blocker, after, busy }
}
