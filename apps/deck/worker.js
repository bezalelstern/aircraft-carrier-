// The desk beside the page, so that the map keeps moving while a way is looked for.
import { createDesk } from './desk.js'

let desk
onmessage = ({ data }) => {
  if (data.map) desk = createDesk(data.map)
  else postMessage(desk(data))
}
