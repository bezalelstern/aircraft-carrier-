import assert from 'node:assert/strict'
import {daylightCover,daySun,dayFill} from './daylight-profile.js'
assert.equal(daylightCover(0),0)
assert.equal(daylightCover(1),1)
assert.ok(Math.abs(daySun(1)-.4)<1e-8)
assert.equal(dayFill(1),1.65)
const swell=daylightCover(.24)
assert.ok(swell<.12 && daySun(swell)>3 && dayFill(swell)>1 && dayFill(swell)<1.2)
for(let i=1;i<=100;i++){
 const prev=daylightCover((i-1)/100),now=daylightCover(i/100)
 assert.ok(daySun(now)<daySun(prev) && dayFill(now)>dayFill(prev))
}
