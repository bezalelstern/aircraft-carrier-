import * as T from 'three'
import slices from './sections.bin'
export function sectionUniforms(){
 if(slices.length!==677*45)throw Error('Regenerate the hull sections with prepare.mjs')
 const map=new T.DataTexture(slices,677,45,T.RedFormat)
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return {hullSlices:{value:map},intoShip:{value:new T.Matrix4()},contactMode:{value:1}}
}
