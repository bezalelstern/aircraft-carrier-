import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTMeshoptCompression,EXTTextureWebP} from '@gltf-transform/extensions';
import {reorder,quantize,weld,dedup} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';
await MeshoptEncoder.ready;await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const [,,a,b]=process.argv,d=await io.read(a);await d.transform(dedup(),weld(),reorder({encoder:MeshoptEncoder,target:'size'}),quantize({pattern:/^(NORMAL|TEXCOORD_0)$/,quantizeNormal:10,quantizeTexcoord:14}));
for(const t of d.getRoot().listTextures()){t.setImage(await sharp(t.getImage()).webp({quality:86,effort:6}).toBuffer()).setMimeType('image/webp')}
d.createExtension(EXTTextureWebP).setRequired(true);d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await io.write(b,d);let n=0;for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives())n+=p.getIndices().getCount()/3;console.log(b,(fs.statSync(b).size/1e6).toFixed(2)+' MB',n,'tris',d.getRoot().listNodes().length,'nodes')
