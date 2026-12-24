// Small helpers to build controls.
export const $ = (id) => document.getElementById(id)
export const mark = (buttons, on) => {
  for (const b of buttons) b.setAttribute('aria-pressed', b === on)
}
export const make = (tag, attributes = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), attributes)
  e.append(...children)
  return e
}
export const button = (text, onclick, attributes = {}) =>
  make('button', { textContent: text, onclick, ...attributes })
// A labelled slider. format turns the value into the readout.
export function slider(parent, label, { min, max, step, value, format }, input) {
  const range = make('input', { type: 'range', min, max, step, value }),
    out = make('output', { textContent: format(value) })
  range.setAttribute('aria-label', label)
  range.oninput = () => {
    out.textContent = format(+range.value)
    input(+range.value)
  }
  parent.append(make('label', { className: 'slide' }, label, range, out))
  return (v) => {
    range.value = v
    out.textContent = format(v)
  }
}
export const percent = (v) => Math.round(v * 100) + '%'
