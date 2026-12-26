import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../..')
const ocean = path.join(root, 'Ocean')
const require = createRequire(path.join(ocean, 'package.json'))
const esbuild = require('esbuild')
const out = esbuild.buildSync({
  entryPoints: [path.join(here, 'viewer.js')],
  nodePaths: [path.join(ocean, 'node_modules')],
  bundle: true, minify: true, write: false,
  loader: { '.glb': 'binary', '.bin': 'binary', '.webp': 'dataurl' }
}).outputFiles[0].text
const file = path.resolve(process.argv[2] || path.join(ocean, 'dist', 'Ford-Crew-21.html'))
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, fs.readFileSync(path.join(here, 'viewer.tpl.html'), 'utf8').replace('/*code*/', () => out))
console.log(file)
