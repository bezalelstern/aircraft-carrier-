// Compress the GLB and validate it. usage: node pack.mjs IN.glb OUT.glb [rig]
// rig keeps positions as floats: position quantization moves the origin of leaf nodes, and those are the hinges of a model with moving parts.
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTMeshoptCompression,KHRMeshQuantization} from '@gltf-transform/extensions';
import {dedup,prune,reorder,quantize} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';import fs from 'fs';import v from 'gltf-validator';
await MeshoptEncoder.ready;await MeshoptDecoder.ready;const [,,src,dst]=process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const d=await io.read(src);await d.transform(dedup({keepUniqueNames:true}),prune({keepExtras:true,keepLeaves:true,keepAttributes:process.argv[4]==='rig'}),reorder({encoder:MeshoptEncoder,target:'size'}),quantize({...(process.argv[4]==='rig'?{pattern:/^(NORMAL|TEXCOORD_0)$/}:{quantizePosition:14}),quantizeNormal:10,quantizeTexcoord:14}));
d.createExtension(KHRMeshQuantization).setRequired(true);d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});await io.write(dst,d);
for(const f of [src,dst]){const r=await v.validateBytes(new Uint8Array(fs.readFileSync(f)));console.log(f.split('/').pop(),(fs.statSync(f).size/1e6).toFixed(2)+' MB','errors',r.issues.numErrors,'warnings',r.issues.numWarnings,'tris',r.info.totalTriangleCount,'draws',r.info.drawCallCount,r.issues.messages.slice(0,4).map(m=>m.code+' '+m.message))}
