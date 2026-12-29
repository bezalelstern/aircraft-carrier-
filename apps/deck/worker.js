// The desk beside the page, so that the map keeps moving while a way is looked for.
import { createDesk, runHandler } from './desk.js'
import { createPlans } from '../experience/flightplan.js'

let map, desk, stop
// One flight of the living deck, solved here so that the picture does not stand still.
function fly({ id, places, key, cat, pass }) {
  const plans = createPlans(places)
  if (cat) plans.settings.catapult = cat
  else plans.settings[key].pass = pass
  return { flown: id, run: plans.solve(key) }
}
onmessage = ({ data }) => {
  if (data.map) ({ map } = data)
  else if (data.fly) postMessage(fly(data.fly))
  else if (data.handler) {
    stop?.()
    stop = data.stop ? null : runHandler(map, data.options, data.handler, postMessage)
  } else postMessage((desk ??= createDesk(map))(data))
}
