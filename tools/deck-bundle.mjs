// apps/deck as one module for Node, so that tests and scripts can run the deck without a
// browser. const { createDeck, run, map } = await deck()
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url)),
  modules = path.join(root, 'Ocean/node_modules')
export const options = { bundle: true, write: false, format: 'esm', absWorkingDir: root, nodePaths: [modules], logLevel: 'error' }
export const esbuild = () => createRequire(path.join(root, 'Ocean/package.json'))('esbuild')
export async function deck() {
  const { outputFiles } = await esbuild().build({
    ...options,
    stdin: { contents: `export * from './apps/deck/host.js'; export * from './apps/experience/story.js'; export * from './apps/experience/shapes.js'; export * from './apps/deck/cycle.js'; export * from './apps/deck/tracks.js'; export { createWays, fine, meet } from './apps/deck/way.js'; export * from './apps/deck/live.js'; export * from './apps/deck/desk.js'; export * from './apps/deck/handler.js'; export * from './apps/deck/people.js'; export * from './apps/deck/hangar.js'; export * from './apps/experience/follow.js'; export { createRig } from './Crew/Web/rig.js'; export { LIMITS, RULES, PRESETS, createRulebook, places } from './apps/deck/rulebook.js'`, resolveDir: root },
  })
  return {
    ...(await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))),
    map: JSON.parse(fs.readFileSync(path.join(root, 'apps/deck/Map.json'), 'utf8')),
  }
}
