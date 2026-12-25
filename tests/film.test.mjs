// The shot list of the film: complete, 360 frames, and every shot inside the launch it shows.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const film = JSON.parse(fs.readFileSync(new URL('../apps/film/Shots.json', import.meta.url)))
const rise = (row) => !Array.isArray(row) || !Array.isArray(row[0]) || row.every(([t], i) => !i || t > row[i - 1][0])

test('the pilot has exactly 360 frames and whole frames in every shot', () => {
  let sum = 0
  for (const s of film.shots) {
    assert.ok(Number.isInteger(s.frames) && s.frames > 11, `${s.id}: ${s.frames} frames`)
    sum += s.frames
  }
  assert.equal(sum, 360)
})
test('every shot has a name, a camera and keys in order', () => {
  assert.equal(new Set(film.shots.map((s) => s.id)).size, film.shots.length)
  for (const s of film.shots) {
    for (const k of ['id', 'name', 'mode', 'space', 'eye', 'to', 'mm']) assert.ok(s[k] !== undefined, `${s.id} has no ${k}`)
    for (const k of ['eye', 'to', 'mm', 'buzz']) assert.ok(rise(s[k]), `${s.id}: keys of ${k}`)
    assert.match(s.id, /^[a-z]+$/)
    assert.ok(s.iris > 0 && s.iris < 0.2, `${s.id}: iris`)
  }
})
test('the engine burns before the pilot salutes, and the officer answers before the launch', () => {
  const at = Object.fromEntries(film.shots.map((s, i) => [s.id, i]))
  assert.ok(at.burner < at.salute && at.salute < at.officer && at.officer < at.stroke && at.stroke < at.ship)
})
