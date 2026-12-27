// The independent walking HUD lives outside the existing camera/film panels.
const css = `
#walkHud[hidden]{display:none!important}
#walkHud{position:fixed;inset:0;z-index:5;pointer-events:none;color:#f1f4f2;font:600 13px/1.3 system-ui}
#walkHud button{pointer-events:auto;border:1px solid #ffffff30;border-radius:8px;background:#182126e8;color:#f1f4f2;padding:10px 14px;font:600 13px system-ui;cursor:pointer;touch-action:none}
#walkHud button:focus-visible{outline:2px solid #ffb64d;outline-offset:2px}
#walkHud button[aria-pressed=true]{background:#ffb64d;color:#2a1a02}
#walkTop{position:absolute;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));display:grid;gap:8px;max-width:min(70vw,300px)}
#walkTop>div{display:flex;gap:6px;align-items:center}
#walkTop>div,#walkHelp,#walkNote:not(:empty){padding:10px;background:#182126e8;border-radius:10px;box-shadow:0 0 0 1px #ffffff25}
#walkHelp{transition:opacity .4s ease}
#walkHud.help-faded #walkHelp{opacity:0}
#walkTouchHelp{display:none}
@media(prefers-reduced-motion:reduce){#walkHelp{transition:none}}
#walkTop small{color:#c6d0d4;font-weight:500}
#walkNote{color:#ffd9a3}
#walkNote:empty{display:none}
#walkCross{position:absolute;inset:50% auto auto 50%;width:5px;height:5px;transform:translate(-50%,-50%);border:1px solid #fff9;border-radius:50%;box-shadow:0 0 3px #000}
#walkTouch{display:none}
#walkStick{pointer-events:auto;position:absolute;left:max(20px,env(safe-area-inset-left));bottom:max(28px,env(safe-area-inset-bottom));width:112px;height:112px;border-radius:50%;background:#182126b0;border:1px solid #ffffff54;touch-action:none;user-select:none;display:grid;place-items:center}
#walkKnob{width:46px;height:46px;border-radius:50%;background:#e0e7e7a8;pointer-events:none}
#walkActions{position:absolute;right:90px;bottom:max(28px,env(safe-area-inset-bottom));display:grid;gap:8px}
#walkActions button{min-height:46px;min-width:75px}
body.deck-walking #ops footer{display:none!important}
body.deck-walking canvas{touch-action:none}
@media(pointer:coarse),(hover:none){#walkTouch{display:block}#walkDesktopHelp{display:none}#walkTouchHelp{display:inline}}
@media(max-width:700px) and (orientation:portrait){
 #walkTop{top:max(66px,calc(env(safe-area-inset-top) + 54px));left:10px;max-width:calc(100% - 24px)}
 #walkStick,#walkActions{bottom:calc(80px + env(safe-area-inset-bottom))}#walkActions{right:14px}
}
@media(max-height:500px) and (orientation:landscape){#walkStick{width:96px;height:96px}#walkActions{right:72px}}
`
const node = (tag, attrs = {}, text) => {
  const n = document.createElement(tag)
  Object.assign(n, attrs)
  if (text) n.textContent = text
  return n
}
export function createWalkUI({ enter, exit, reset, input, clear }) {
  const style = node('style', { textContent: css })
  document.head.append(style)
  const entry = node('button', { id: 'walkEnter', type: 'button' }, 'Walk on the deck')
  entry.onclick = (event) => enter(event)
  const section = document.querySelector('#panels [data-tab="Scene"]')
  const row = node('div', { className: 'row' })
  row.append(entry)
  section.prepend(row)
  const hud = node('div', { id: 'walkHud', hidden: true })
  hud.innerHTML = `
    <div id="walkTop">
      <div><b>On deck · First person</b><button id="walkExit" type="button">Exit</button><button id="walkReset" type="button" title="Return to a clear spot">Reset</button></div>
      <small id="walkHelp"><span id="walkDesktopHelp">WASD / arrows · mouse or drag · Shift run · Space jump · C crouch · Esc exit</span><span id="walkTouchHelp">Use the joystick to walk · drag the view to look around</span></small>
      <small id="walkNote" role="status"></small>
    </div>
    <div id="walkCross" aria-hidden="true"></div>
    <div id="walkTouch">
      <div id="walkStick" aria-label="Movement joystick"><div id="walkKnob"></div></div>
      <div id="walkActions"><button id="walkJump" type="button">Jump</button><button id="walkRun" type="button" aria-pressed="false">Run</button><button id="walkCrouch" type="button" aria-pressed="false">Crouch</button></div>
    </div>`
  document.body.append(hud)
  const $ = (id) => hud.querySelector('#' + id)
  $('walkExit').onclick = exit
  $('walkReset').onclick = reset
  const stick = $('walkStick'), knob = $('walkKnob')
  let pointer = null, helpTimer
  function move(event) {
    if (pointer !== event.pointerId) return
    const r = stick.getBoundingClientRect(), dx = event.clientX - r.left - r.width / 2, dy = event.clientY - r.top - r.height / 2
    const reach = (r.width - 46) / 2, length = Math.max(reach, Math.hypot(dx, dy))
    input.side = dx / length; input.forward = -dy / length
    knob.style.transform = `translate(${input.side * reach}px,${-input.forward * reach}px)`
  }
  stick.onpointerdown = (event) => {
    if (pointer !== null) return
    pointer = event.pointerId
    stick.setPointerCapture(pointer)
    move(event)
  }
  stick.onpointermove = move
  function center(event) {
    if (event && pointer !== event.pointerId) return
    pointer = null; input.side = input.forward = 0; knob.style.transform = ''
  }
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = center
  for (const [id, key] of [['walkRun', 'run'], ['walkCrouch', 'crouch']]) {
    $(id).onclick = () => {
      input[key] = !input[key]
      $(id).setAttribute('aria-pressed', String(input[key]))
    }
  }
  const jump = $('walkJump')
  jump.onpointerdown = (event) => {
    jump.setPointerCapture(event.pointerId)
    input.jump = input.jumpQueued = true
  }
  jump.onpointerup = jump.onpointercancel = jump.onlostpointercapture = () => (input.jump = false)
  function resetInput() {
    center()
    clear()
    for (const id of ['walkRun', 'walkCrouch']) $(id).setAttribute('aria-pressed', 'false')
  }
  function show(active) {
    clearTimeout(helpTimer)
    hud.classList.remove('help-faded')
    hud.hidden = !active
    if (active) helpTimer = setTimeout(() => hud.classList.add('help-faded'), 6000)
    entry.textContent = active ? 'Return to camera' : 'Walk on the deck'
    entry.setAttribute('aria-pressed', String(active))
    document.body.classList.toggle('deck-walking', active)
    if (!active) resetInput()
  }
  return { show, note: (text) => { if ($('walkNote').textContent !== text) $('walkNote').textContent = text }, resetInput, entry }
}
