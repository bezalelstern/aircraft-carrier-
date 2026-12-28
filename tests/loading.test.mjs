import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SHOTS, MUSIC, loadingScreen } from '../apps/film/loading.mjs'

test('the loading screen holds its pictures and loads the music only when asked', () => {
  const html = loadingScreen()
  assert.equal([...html.matchAll(/data:image\/webp;base64,/g)].length, SHOTS.length)
  assert.equal(new Set(SHOTS.map(([n]) => n)).size, 15)
  assert.ok(html.length < 1.3e6, 'small enough to come before the ship')
  assert.ok(!html.includes('https:') && !html.includes('data:audio'))
  assert.ok(readFileSync(new URL('../apps/film/loading/' + MUSIC, import.meta.url)).length < 1.2e6)
  assert.match(readFileSync(new URL('../Ocean/index.html', import.meta.url), 'utf8'), /<div id=load>[^<]*<\/div>/)
})
