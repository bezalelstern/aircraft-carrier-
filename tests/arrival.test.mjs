import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { approach, flightSeconds } from '../apps/film/arrival.mjs'
import { loadingScreen } from '../apps/film/loading.mjs'

test('loading images are local and the wing image is absent', () => {
  const html = loadingScreen()
  const frames = [...html.matchAll(/data:image\/webp;base64,([^"]+)/g)]
  assert.equal(frames.length,15)
  assert.match(html, /<audio loop preload="none" src="data:audio\/mpeg;base64,/)
  assert.match(html, /id="arrivalMusic"/)
  for (const [,data] of frames) assert.equal(Buffer.from(data,'base64').toString('ascii',8,12),'WEBP')
  assert.ok(!html.includes('https:'))
  assert.doesNotMatch(readFileSync(new URL('../apps/film/loading.mjs',import.meta.url),'utf8'), /'(?:wing|Briefing)'/)
  const order = ['waterline','aerial','reveal','pilots','Hawkeye','tracking','telephoto','gear-crew','Officer','Seahawk','silhouette','exhaust-detail','rail','jet-profile','cockpit']
  for (const [i, name] of order.entries()) {
    const data = readFileSync(new URL('../apps/film/loading/'+name+'.webp',import.meta.url),'base64')
    assert.equal(frames[i][1], data, name)
  }
  // Keep the archived shot available in the repository but outside the loader.
  const archived = readFileSync(new URL('../apps/film/loading/decklow.webp',import.meta.url),'base64')
  assert.ok(!html.includes(archived))
  const delays = [...html.matchAll(/animation-delay:([-\d.]+)s/g)].map(m => Number(m[1]))
  assert.deepEqual(delays, order.map((_,i) => Number((i*2.4-.55).toFixed(2))))
  assert.match(html, /animation:arrivalShot 36s/)
  const page = readFileSync(new URL('../Ocean/index.html',import.meta.url),'utf8')
  assert.match(page, /<div id=load>[^<]*<\/div>/)
  assert.ok(page.indexOf('id=load') < page.indexOf('/*bundle*/'))
})

test('the whole ship fits before the descent on phones and wide monitors', () => {
  for (const aspect of [390/844, .75, 1, 16/9, 21/9, 32/9]) {
    assert.equal(approach(0,aspect).stabilize,1)
    assert.equal(approach(2.36,aspect).stabilize,0)
    const {eye, target, fov} = approach(0,aspect)
    const halfHeight = (eye[1]-target[1])*Math.tan(fov*Math.PI/360)
    assert.ok(halfHeight > (aspect<1 ? 170 : 42))
    assert.ok(halfHeight*aspect > (aspect<1 ? 42 : 170))
    assert.ok(Math.hypot(eye[0],eye[2])<1)
  }
})

test('the orbit handoff is level, eased and above the flight deck', () => {
  for (const aspect of [.46, 1.78]) {
    let previous = approach(0,aspect)
    for (let i=1;i<=560;i++) {
      const p = approach(i/100,aspect)
      assert.ok(p.eye[1] <= previous.eye[1]+1e-8 && p.eye[1] >= 26.5)
      assert.ok(p.eye[0]>=0 && p.eye[0]<=98)
      assert.ok(p.eye.every((n,j)=>Math.abs(n-previous.eye[j])<3))
      previous = p
    }
    assert.deepEqual(previous,approach(flightSeconds+1,aspect))
    assert.deepEqual(previous.eye,[97,26.5,-5])
    assert.ok(approach(flightSeconds-.01,aspect).eye[0]>96.999)
  }
})
