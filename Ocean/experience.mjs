import { loadingScreen, MUSIC } from '../apps/film/loading.mjs'
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
await import('./prepare.mjs')
const app = '../apps/experience/',
  v = JSON.parse(fs.readFileSync('../config/versions.json'))
const read = (p) => fs.readFileSync(p, 'utf8')
const { outputFiles } = await build({
  absWorkingDir: process.cwd(),
  entryPoints: [app + 'index.js'],
  bundle: true,
  minify: true,
  write: false,
  nodePaths: [path.resolve('node_modules')],
  alias: {
    'active-jet': path.resolve(
      '../Aircraft/F18F/Web/F18F-' + v.aircraft + '-web.glb',
    ),
    // The E-2D and MH-60 with everything that moves, and their pose tables
    ...Object.fromEntries(
      Object.entries({ hawkeye: 'E2D', mh60r: 'MH60R', mh60s: 'MH60S' }).flatMap(([k, n]) => [
        ['moving-' + k, path.resolve(`../Aircraft/AirWing/Web/${n}-${v.airwing}-Geometry-web.glb`)],
        ['rig-' + k, path.resolve(`../Aircraft/AirWing/Web/${n}-${v.airwing}-rig.json`)],
      ]),
    ),
  },
  loader: {
    '.glb': 'binary',
    '.csv': 'text',
    '.bin': 'binary',
    '.wav': 'binary',
    '.mp3': 'binary',
    '.png': 'dataurl',
    '.jpg': 'dataurl',
    '.webp': 'dataurl',
  },
})
// The handler of the living deck decides in the background, see apps/deck/livepage.js.
const worker = await build({ absWorkingDir: process.cwd(), entryPoints: ['../apps/deck/worker.js'], bundle: true, minify: true, write: false, format: 'iife', nodePaths: [path.resolve('node_modules')] })
const page = read('index.html')
  .replace(/<div id=load>[^<]*<\/div>/, (status) => status + loadingScreen(true))
  .replace('Ford • Sea Trials', 'Ford • Flight Deck')
  .replace('LICENSES', () => read('LICENSES.txt'))
  .replace(
    '<section id="weather"',
    () => read(app + 'controls.html') + '<script id="worker" type="text/plain">' + worker.outputFiles[0].text.replaceAll('</script', '<\\/script') + '</script><section id="weather"',
  )
  .replace('/*bundle*/', () =>
    'Promise.resolve(self.loadingScreen?.ready).then(()=>{\n' + outputFiles[0].text.replaceAll('</script', '<\\/script')
    + '\n})'
  )
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync('dist/Ford-Experience.html', page)
fs.copyFileSync('../apps/film/loading/' + MUSIC, 'dist/' + MUSIC)
fs.writeFileSync(
  'dist/experience.json',
  JSON.stringify(
    {
      ...v,
      bytes: Buffer.byteLength(page),
      sha256: createHash('sha256').update(page).digest('hex'),
    },
    null,
    2,
  ),
)
