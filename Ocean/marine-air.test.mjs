import assert from 'node:assert/strict'
import { Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, ShaderLib, Vector3 } from 'three'
import { shipAir } from './marine-air.js'

const group=new Group()
const paint=new MeshStandardMaterial()
const lamp=new MeshBasicMaterial()
const instrument=new MeshStandardMaterial({fog:false})
const original=instrument.onBeforeCompile
const weight={value:0},sun={value:new Vector3()},cover={value:.1}
let calls=0
paint.customProgramCacheKey=()=>'numbered hollow'
paint.onBeforeCompile=function(shader,renderer){
 assert.equal(this,paint)
 assert.equal(renderer,42)
 calls++
 shader.uniforms.previous={value:12}
}
group.add(new Mesh(undefined,[paint,lamp]),new Mesh(undefined,paint),new Mesh(undefined,instrument))
shipAir(group,weight,sun,cover)
assert.equal(lamp.onBeforeCompile,original)
assert.equal(instrument.onBeforeCompile,original)
assert.equal(paint.customProgramCacheKey(),'numbered hollow marine')
const shader={uniforms:{},fragmentShader:ShaderLib.standard.fragmentShader}
paint.onBeforeCompile(shader,42)
assert.equal(calls,1)
assert.deepEqual(Object.keys(shader.uniforms).sort(),['airCloud','airSun','airWeight','hazeTurn','previous'])
weight.value=.75
assert.equal(shader.uniforms.airWeight.value,.75)
assert.equal(shader.uniforms.airSun,sun)
assert.equal(shader.uniforms.airCloud,cover)
const fragment=shader.fragmentShader
const indices=['#include <tonemapping_fragment>','float veil=marineOpacity','#include <colorspace_fragment>','#include <fog_fragment>'].map(x=>fragment.indexOf(x))
assert.ok(indices.every((n,i)=>n>=0 && (!i || n>indices[i-1])))
// The haze of a sunset takes its color before the fog of the renderer is mixed in
assert.ok(fragment.indexOf('#define fogColor hazeColor')>indices[2] && fragment.indexOf('#define fogColor hazeColor')<indices[3])
const samplers=s=>s.match(/uniform sampler[^;]+;/g)
assert.deepEqual(samplers(fragment),samplers(ShaderLib.standard.fragmentShader))
