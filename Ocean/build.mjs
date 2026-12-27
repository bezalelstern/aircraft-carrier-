import {build} from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
fs.mkdirSync('dist',{recursive:true})
let b=await build({entryPoints:['main.js'],bundle:true,nodePaths:[path.resolve("node_modules")],minify:true,write:false,loader:{'.csv':'text','.bin':'binary','.glb':'binary','.jpg':'dataurl','.png':'dataurl','.webp':'dataurl'}})
fs.writeFileSync('dist/Ford-Sea.html',fs.readFileSync('index.html','utf8').replace('LICENSES',()=>fs.readFileSync('LICENSES.txt','utf8')).replace('/*bundle*/',()=>b.outputFiles[0].text.replaceAll('</script','<\\/script')))
