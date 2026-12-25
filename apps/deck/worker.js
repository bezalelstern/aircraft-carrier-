// The desk beside the page, so that the map keeps moving while a way is looked for.
import { createDesk, runHandler } from './desk.js'

let map, desk, stop
onmessage = ({ data }) => {
  if (data.map) ({ map } = data)
  else if (data.handler) {
    stop?.()
    stop = data.stop ? null : runHandler(map, data.options, data.handler, postMessage)
  } else postMessage((desk ??= createDesk(map))(data))
}
