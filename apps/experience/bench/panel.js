// The Benchmark button, or ?bench in the address: draws fixed scenarios at 1920 x 1080 through the
// normal drawing loop, times them and shows a report. See apps/experience/BENCHMARK.md.
import versions from '../../../config/versions.json'
import { $, make, button } from '../panels/ui.js'
import { reset, plan, limitPlan, noaaPlan } from './scenarios.js'
import { summary, software, drift, medians } from './stats.js'

const SIZE = [1920, 1080],
  // The lens that goes with each quality. Medium is the viewer as it opens on a computer.
  LENS = { light: 'mobile', medium: 'cinema', high: 'cinema' }
const STOP = Symbol('stop'),
  click0 = () => document.querySelector('#crewCount [data-n="0"]').click()

function seeded(seed) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Sits around each drawn picture: time between pictures, in JavaScript and on the graphics card.
function probe(renderer) {
  const gl = renderer.getContext(),
    ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    pending = []
  let samples = null, last = null, from = 0, parts = null, waiting = null
  const collect = () => {
    while (pending.length && gl.getQueryParameter(pending[0].parts.at(-1).q, gl.QUERY_RESULT_AVAILABLE)) {
      const { parts, into } = pending.shift(), spent = {}
      let all = 0
      const valid = !gl.getParameter(ext.GPU_DISJOINT_EXT)
      for (const { name, q } of parts) {
        const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
        spent[name] = (spent[name] ?? 0) + ms
        all += ms
        gl.deleteQuery(q)
      }
      if (valid) into.gpu.push(all), into.passes.push(spent)
    }
  }
  // Only one timer runs at a time. A new part of the picture ends the one before.
  const part = (name) => {
    if (!parts) return
    if (parts.length) gl.endQuery(ext.TIME_ELAPSED_EXT)
    const q = gl.createQuery()
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
    parts.push({ name, q })
  }
  return {
    timer: !!ext,
    part,
    begin() {
      renderer.info.reset()
      from = performance.now()
      if (ext && samples) {
        parts = []
        part('waves')
      }
    },
    end(ms) {
      if (parts) {
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        pending.push({ parts, into: samples })
        parts = null
      }
      if (samples) {
        samples.cpu.push(performance.now() - from)
        samples.calls.push(renderer.info.render.calls)
        samples.triangles.push(renderer.info.render.triangles)
        if (last != null) samples.intervals.push(ms - last)
      }
      if (ext) collect()
      const dt = last == null ? 0 : ms - last
      last = ms
      waiting?.(dt / 1000)
    },
    fail(error) {
      if (parts) {
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        for (const { q } of parts) gl.deleteQuery(q)
        parts = null
      }
      waiting?.(0, error)
    },
    record() {
      return (samples = { intervals: [], cpu: [], gpu: [], passes: [], calls: [], triangles: [] })
    },
    rest() {
      samples = null
    },
    // Resolves in the frame loop, once done(seconds since the last picture) says yes.
    wait: (done) =>
      new Promise((resolve, reject) => {
        waiting = (dt, error) => {
          try {
            if (error) throw error
            if (done(dt)) (waiting = null), resolve()
          } catch (e) {
            waiting = null
            reject(e)
          }
        }
      }),
  }
}

export function benchPanel(app) {
  const { api } = app,
    { renderer, bench } = api,
    params = new URLSearchParams(location.search),
    ready = () => Math.round((performance.now() / 1000) * 10) / 10
  let running = false,
    loaded = null

  async function run(mode) {
    if (running) return
    running = true
    loaded ??= params.has('bench') ? ready() : null
    const warm = +(params.get('warm') ?? (mode ? 2 : 3)),
      length = params.has('secs') ? +params.get('secs') : null,
      // Pictures that each part draws at least. The tests ask for fewer.
      least = +(params.get('frames') ?? 3),
      only = params.get('only')?.split(','),
      quality = params.get('levels')?.split(','),
      runs = (mode === 'limit' ? limitPlan() : mode === 'noaa' ? noaaPlan() : plan()).filter((r) => (!only || only.includes(r.id)) && (!quality || quality.includes(r.quality))),
      random = Math.random,
      // A smaller picture for the tests on computers without a graphics card. The report says so.
      size = params.get('size')?.split('x').map(Number) || SIZE
    let stopped = false, hidden = false
    const state = make('span', { id: 'benchState', role: 'status' }),
      box = make('div', { id: 'bench' }, make('div', { className: 'bar' }, state, button('Stop', () => (stopped = true), { id: 'benchStop' })))
    document.body.append(box)
    document.body.classList.add('benching')
    // The camera and the deck stay as the scenario set them.
    const keys = (e) => {
      if (e.key === 'Escape') stopped = true
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    addEventListener('keydown', keys, true)
    const watch = () => document.hidden && (hidden = true)
    document.addEventListener('visibilitychange', watch)

    const meter = probe(renderer)
    renderer.info.autoReset = false
    bench.hold(...size, 1)
    bench.watch(meter)
    const check = () => {
      if (stopped) throw STOP
    }
    // Draw for so many seconds, and at least a few pictures.
    const play = (seconds) => {
      let t = 0, n = 0
      return meter.wait((dt) => (check(), (t += dt), ++n >= least && t >= seconds))
    }
    const until = (ready, most) => {
      let t = 0
      return meter.wait((dt) => (check(), (t += dt) > most || ready()))
    }

    const results = [], errors = []
    try {
      for (let i = 0; i < runs.length; i++) {
        const s = runs[i],
          seconds = length ?? s.seconds ?? 10
        state.textContent = `Benchmark ${i + 1} of ${runs.length}: ${s.name}, ${s.quality}. About ${Math.ceil(((runs.length - i) * (warm + (length ?? s.seconds ?? 10) + 1)) / 60)} min left`
        const undo = [],
          restore = () => {
            while (undo.length) undo.pop()?.()
          }
        try {
          let samples, tries = 0
          do {
            // A hidden page draws nothing. Wait until it shows and start this scenario again.
            if (document.hidden) await play(0)
            hidden = false
            Math.random = seeded(1 + i)
            bench.quality(s.quality)
            app.quality = $('quality').value = LENS[s.quality]
            const change = s.change ?? {}
            bench.hold(...size.map((x) => Math.round(x * (change.scale ?? 1))), 1)
            reset(app)
            await s.setup(app, until)
            if (change.lens) app.quality = $('quality').value = change.lens
            if (change.crew === 0) click0()
            if (change.lamps) app.lamps.mode('all', change.lamps)
            if (change.paused) app.api.pause(true)
            for (const part of change.parts ?? []) undo.push(bench.without(part))
            await play(warm)
            samples = meter.record()
            await play(seconds)
            meter.rest()
            // Times of the graphics card arrive a few pictures later.
            await play(0)
            restore()
          } while (hidden && ++tries < 3)
          const m = renderer.info.memory
          results.push({
            id: s.id, name: s.name, quality: s.quality, off: s.off, lens: app.quality, again: !!s.again, valid: !hidden,
            ...summary(samples, s.kind),
            // Milliseconds of the graphics card for each part of the picture, the middle value.
            passes: medians(samples.passes),
            textures: m.textures, geometries: m.geometries, programs: renderer.info.programs?.length ?? null,
            heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
          })
        } catch (e) {
          if (e === STOP) throw e
          console.warn('benchmark', s.id, e)
          errors.push({ id: s.id, quality: s.quality, message: String(e?.message || e) })
          meter.rest()
        } finally {
          restore()
        }
      }
    } catch (e) {
      if (e !== STOP) errors.push({ message: String(e?.message || e) })
    } finally {
      Math.random = random
      bench.watch(null)
      renderer.info.autoReset = true
      removeEventListener('keydown', keys, true)
      document.removeEventListener('visibilitychange', watch)
    }
    show(box, report(results, errors, { warm, size, stopped, timer: meter.timer }))
  }

  function report(results, errors, extra) {
    const gl = renderer.getContext(),
      e = gl.getExtension('WEBGL_debug_renderer_info'),
      gpu = gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    return {
      kind: 'ford-benchmark', format: 1, date: new Date().toISOString(), versions,
      graphics: gpu, software: software(gpu), gpuTimer: extra.timer,
      antialias: gl.getContextAttributes().antialias, browser: navigator.userAgent, cores: navigator.hardwareConcurrency ?? null,
      screen: [screen.width, screen.height], window: [innerWidth, innerHeight], pixelRatio: devicePixelRatio,
      size: extra.size, loadSeconds: loaded, warmSeconds: extra.warm, stopped: extra.stopped,
      drift: drift(results.find((r) => r.id === 'ship' && !r.again && r.quality === 'medium'), results.find((r) => r.again)),
      scenarios: results, errors,
    }
  }

  // Milliseconds of the graphics card that taking the part away saved.
  const saved = (data, r) => {
    const base = r.off && r.off !== 'base' && data.scenarios.find((b) => b.id === r.id && b.off === 'base')
    return base?.gpu && r.gpu ? Math.round((base.gpu.median - r.gpu.median) * 10) / 10 : null
  }

  function show(box, data) {
    app.benchReport = data
    const text = JSON.stringify(data, null, 1),
      area = make('textarea', { readOnly: true, value: text, rows: 6, ariaLabel: 'Report' }),
      note = make('small', { role: 'status' })
    const row = (cells, tag = 'td') => make('tr', {}, ...cells.map((c) => make(tag, { textContent: c ?? '—' })))
    const table = make(
      'table', {},
      row(['Scenario', 'Quality', 'Frames/s', 'Median ms', '95% ms', 'JS ms', 'GPU ms', 'GPU saved', 'M triangles', 'Calls', 'Target'], 'th'),
      ...data.scenarios.map((r) =>
        row([r.name + (r.again ? ' (again)' : ''), r.quality, r.fps, r.ms.median, r.ms.p95, r.cpu?.median, r.gpu?.median, saved(data, r), (r.triangles / 1e6).toFixed(2), r.calls, !r.valid ? 'invalid' : r.meets ? 'met' : 'slow']),
      ),
    )
    const warnings = [
      data.software && 'Drawn by software, not by a graphics card. These times do not count.',
      data.stopped && 'Stopped before the end.',
      Math.abs(data.drift ?? 0) > 10 && `The first scenario changed by ${data.drift}% when repeated. Close other programs and run again.`,
      data.errors.length && `${data.errors.length} scenarios failed. See the report.`,
    ].filter(Boolean)
    async function copy() {
      area.select()
      let done = false
      try {
        await navigator.clipboard.writeText(text)
        done = true
      } catch {
        done = document.execCommand('copy')
      }
      note.textContent = done ? 'Report copied' : 'Select the text below and copy it'
    }
    function save() {
      const filename = `Ford-Benchmark-${data.date.slice(0, 16).replaceAll(':', '-')}.json`,
        blob = new Blob([text], { type: 'application/json' })
      if (app.store) return void app.store.save({ filename, data: blob }).catch(() => (note.textContent = 'Saving did not work. Copy the report.'))
      const a = make('a', { href: URL.createObjectURL(blob), download: filename })
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    }
    function withoutAA() {
      try {
        sessionStorage.setItem('benchNoAA', '1')
        location.reload()
      } catch {
        note.textContent = 'This window cannot keep the choice over a reload.'
      }
    }
    box.classList.add('done')
    box.replaceChildren(
      make('h2', { textContent: 'Benchmark, ' + data.versions.experience }),
      make('p', { textContent: `${data.graphics} • ${data.size.join(' × ')}${data.loadSeconds ? ` • loaded in ${data.loadSeconds} s` : ''}` }),
      ...warnings.map((w) => make('p', { className: 'warn', textContent: w })),
      make('div', { className: 'scroll' }, table),
      make('div', { className: 'row' }, button('Copy report', copy, { id: 'benchCopy' }), button('Download', save), button('Close and reload', () => location.reload()), data.antialias ? button('Test without antialiasing (reloads, 1 minute)', withoutAA) : null, note),
      area,
    )
  }

  $('benchRun').onclick = () => run()
  $('benchLimit').onclick = () => run('limit')
  // With ?bench the run starts by itself, once the page has finished loading.
  if (params.has('bench')) {
    const start = () => (document.querySelector('#load') ? setTimeout(start, 100) : run(params.get('bench') === 'limit' ? 'limit' : undefined))
    setTimeout(start)
  } else if (bench.noaa) {
    const start = () => (document.querySelector('#load') ? setTimeout(start, 100) : run('noaa'))
    setTimeout(start)
  }
}
