import assert from 'node:assert/strict'
import {models,scenes,start,summary} from './quality.js'
import {sharpness} from './sharpness.js'
const q=s=>new URLSearchParams(s),store=v=>({getItem:()=>v})
assert.deepEqual(start(q('')),{models:'medium',scene:'medium'})
assert.deepEqual(start(q('models=light'),store('{"models":"high","scene":"high"}')),{models:'light',scene:'high'})
assert.deepEqual(start(q('models=ultra'),store('not json')),{models:'medium',scene:'medium'})
assert.deepEqual(start(q(''),{getItem(){throw Error('blocked')}}),{models:'medium',scene:'medium'})
assert.equal(summary({models:'light',scene:'light'}),'Light')
assert.equal(summary({models:'high',scene:'light'}),'High models, light scene')
assert(models.light.near>models.medium.near&&models.medium.near>models.high.near)
assert(scenes.light.shadow<scenes.medium.shadow&&scenes.medium.shadow<scenes.high.shadow)
// High keeps full sharpness on a slow device. Light stays at or under 1.
let r;const s=sharpness(3,x=>r=x)
s.limits(...scenes.high.sharp);assert.equal(r,2);for(let i=0;i<500;i++)s.frame(60);assert.equal(r,2)
s.limits(...scenes.light.sharp);assert(r<=1);for(let i=0;i<2000;i++)s.frame(60);assert.equal(r,.5)
s.limits(...scenes.medium.sharp);assert(r>=.7&&r<=2)
console.log('Quality choices, saved state and sharpness limits OK')
