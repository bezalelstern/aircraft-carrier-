// Compress the web GLB: quantized attributes + EXT_meshopt_compression, then validate all exports.
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {reorder,quantize} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';import fs from 'fs';import v from 'gltf-validator';
await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const [,,src,dst,full]=process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const d=await io.read(src);
await d.transform(reorder({encoder:MeshoptEncoder,target:'size'}),quantize({quantizePosition:16,quantizeNormal:10,pattern:/^(POSITION|NORMAL|TEXCOORD_1)$/,quantizeTexcoord:14}));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await io.write(dst,d);
for(const f of [src,dst,full]){const r=await v.validateBytes(new Uint8Array(fs.readFileSync(f)));console.log(f.split('/').pop(),(fs.statSync(f).size/1e6).toFixed(2)+' MB','errors',r.issues.numErrors,'warnings',r.issues.numWarnings,'tris',r.info.totalTriangleCount,r.issues.messages.slice(0,3).map(m=>m.code+' '+m.message))}
