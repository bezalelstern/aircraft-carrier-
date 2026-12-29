// Compress the weapons and carts, keep colour and surface data in the vertices, and validate. usage: node pack.mjs IN.glb OUT.glb
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {dedup,prune,reorder,quantize} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';import fs from 'fs';import v from 'gltf-validator';
await MeshoptEncoder.ready;await MeshoptDecoder.ready;const [,,src,dst]=process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const d=await io.read(src);await d.transform(dedup(),prune({keepExtras:true,keepLeaves:true,keepAttributes:true}),reorder({encoder:MeshoptEncoder,target:'size'}),quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:8,quantizeColor:8}));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});await io.write(dst,d);
for(const f of [src,dst]){const r=await v.validateBytes(new Uint8Array(fs.readFileSync(f)));console.log(f.split('/').pop(),(fs.statSync(f).size/1e6).toFixed(2)+' MB','errors',r.issues.numErrors,'warnings',r.issues.numWarnings,'tris',r.info.totalTriangleCount,'draws',r.info.drawCallCount,r.issues.messages.slice(0,4).map(m=>m.code+' '+m.message))}
