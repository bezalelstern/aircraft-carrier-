import * as T from 'three'
import slices from './sections.bin'
import {widths} from './contact.js'
export function sectionUniforms(){
 if(slices.length!==677*45)throw Error('Regenerate the hull sections with prepare.mjs')
 // The sections and the waterline width share one texture. A fragment shader may
 // read 16 textures on most Windows computers, and the sea needs every one of them.
 const all=new Uint8Array(1024*46)
 for(let y=0;y<45;y++){
  all.fill(slices[y*677+676],y*1024,y*1024+1024)
  all.set(slices.subarray(y*677,y*677+677),y*1024)
 }
 all.set(widths(),45*1024)
 const map=new T.DataTexture(all,1024,46,T.RedFormat)
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return {hullSlices:{value:map},intoShip:{value:new T.Matrix4()},contactMode:{value:1}}
}
