import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dequantize,textureCompress} from '@gltf-transform/functions';import {MeshoptDecoder} from 'meshoptimizer';import fs from 'fs'
await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});const d=await io.read(process.argv[2]);await d.transform(dequantize());
for(const e of d.getRoot().listExtensionsUsed())if(/meshopt|quantiz/.test(e.extensionName))e.dispose();await io.write(process.argv[3],d)
for(const t of d.getRoot().listTextures()){fs.writeFileSync(process.argv[4]+'_'+t.getName()+'.'+t.getMimeType().split('/')[1],t.getImage())}
