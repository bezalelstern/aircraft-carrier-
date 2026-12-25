// Build the deck map as one offline page: node tools/deck-page.mjs [FILE]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { esbuild, options } from './deck-bundle.mjs'

const root = fileURLToPath(new URL('../', import.meta.url)),
  file = process.argv[2] || path.join(root, 'Ocean/dist/Ford-Deck-Map.html'),
  code = async (entry) => (await esbuild().build({ ...options, format: 'iife', minify: true, entryPoints: [entry] })).outputFiles[0].text.replaceAll('</script', '<\\/script'),
  [bundle, worker] = await Promise.all(['apps/deck/page.js', 'apps/deck/worker.js'].map(code)),
  page = fs.readFileSync(path.join(root, 'apps/deck/index.html'), 'utf8').replace('/*worker*/', () => worker).replace('/*bundle*/', () => bundle)
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, page)
console.log(path.relative(root, file), (page.length / 1e6).toFixed(2) + ' MB')
