// People on deck: number, place in the launch script, look.
import { $, mark } from './ui.js'

const D = Math.PI / 180

export function crewPanel(app) {
  const { env, flight, follow, CATS, choose, story, people, api } = app

  // Where the launch crew is in its script: seconds of the launch, or null when it waits.
  function script() {
    // On the living deck the crew takes its places when the aircraft stands on the catapult.
    if (app.live?.on) return app.live.crew()?.script ?? null
    if (!story.on) return CATS.includes(flight.mode()) ? flight.time() : null
    const s = story.state(),
      p = story.plans()
    if (s.state === 'taxi_out') return Math.min(-0.5, s.t - p.pace.taxiOut.seconds)
    if (s.state === 'spreading') return -0.01
    if (s.state === 'launching') return flight.time()
    return s.state === 'circuit' && s.t < 12 ? p.off + s.t : null
  }
  function crowd(dt) {
    const time = script(),
      on = flight.mode() || story.on
    // The deck story always uses catapult 3, whatever the launch panel says.
    const live = app.live?.on
    if (!live) people.catapult(story.on || time == null ? 2 : flight.catapult())
    else if (time != null) people.catapult(app.live.crew().cat)
    people.update({
      clock: live ? app.clock : on && !story.on ? api.time() : story.on ? app.sea : app.clock,
      dt,
      script: time,
      cue: live ? null : app.film?.cue(),
      second: flight.time(),
      watch: on && (flight.mode() || story.rolling()) ? flight.subject().root : null,
      plans: story.on ? story.plans() : null,
      live: live && app.live.ready ? app.live : null,
      ...env(),
      wands: app.lamps.state.crew.circuits.wands && { auto: env().night > 0.4, on: true, off: false }[app.lamps.state.crew.mode],
    })
  }
  for (const b of $('crewCount').children)
    b.onclick = () => {
      people.count(+b.dataset.n)
      mark($('crewCount').children, b)
      crowd(0)
    }
  $('crewLook').onclick = () => {
    if (flight.mode() || story.on) return choose('marshal')
    if (!people.count()) $('crewCount').children[0].click()
    const p = people.spot('director')
    if (p) follow(() => people.spot('director').at.clone().setY(innerWidth < innerHeight ? 19.2 : 21.2), -p.heading + 125 * D, 9)
  }

  // ?secondary=off, or the layers to keep, such as ?secondary=wind,straps. For comparisons.
  const layers = new URLSearchParams(location.search).get('secondary')
  if (layers) people.secondary(layers)

  Object.assign(app, { crowd })
}
