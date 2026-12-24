// Bundle the crew viewer into one offline file. Run: node Crew/build.mjs (after npm ci in Ocean)
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = fileURLToPath(new URL('.', import.meta.url)), esbuild = createRequire(here + '../Ocean/')('esbuild')
const out = await esbuild.build({ entryPoints: [here + 'Viewer/main.js'], bundle: true, write: false, format: 'esm', minify: true, target: 'es2022', nodePaths: [here + '../Ocean/node_modules'], loader: { '.glb': 'binary', '.bin': 'binary', '.webp': 'binary' } })
const html = readFileSync(here + 'Viewer/index.html', 'utf8').replace('/*APP*/', () => out.outputFiles[0].text.replaceAll('</script', '<\\/script'))
mkdirSync(here + 'dist', { recursive: true }); writeFileSync(here + 'dist/Deck-Crew.html', html); console.log(html.length)
