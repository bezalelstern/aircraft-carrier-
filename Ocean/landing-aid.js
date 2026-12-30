import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {DECK} from './layers.js'
import {box,can,part} from './fittings.js'
import {CELL,CELLS,FLOOR,GLSL,HALF,MID,RED,WIDE,X,Z,lamps} from './landing-aid-plan.js'
// The optical landing aid on its platform at the port deck edge. It takes the place of the
// simple boxes of ship round E04 and leaves their wind screen standing. Each eye sees its own
// ball, as in the real lens: which cell is lit depends on where the eye is.
const GRAY=[.33,.35,.36],BLACK=[.018,.019,.021],EDGE=[.10,.105,.11],CABLE=[.02,.02,.02],GEAR=[.55,.56,.57]
const KIND={lens_datum:1,lens_waveoff:2,lens_cut:3},CELL_GLASS=4
export function landingAid({model,COLOR,level}){
 const list=[],add=(g,paint,glass=0,cell=null)=>{
  const p=g.attributes.color?g:part(g,paint,glass),n=p.attributes.position.count,c=new Float32Array(n*2)
  if(glass)for(let i=0;i<n;i++)p.attributes.glass.setX(i,p.attributes.glass.getX(i)>.5?glass:0)
  if(cell)for(let i=0;i<n;i++)c.set(cell(p.attributes.position,i),i*2)
  p.setAttribute('cell',new T.BufferAttribute(c,2));list.push(p)
 }
 const tube=(a,b,r,paint=GRAY,n=8)=>{
  const p=new T.Vector3(...a),d=new T.Vector3(...b).sub(p),l=d.length()
  add(new T.CylinderGeometry(r,r,l,n).translate(0,l/2,0).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())).translate(...p),paint)
 }
 const low=MID-HALF,top=MID+HALF
 // ---- the lens: twelve cells between thin bars, in a black frame under a hood
 add(box(.50,top-low+.24,.56,X+.31,MID,Z),GRAY)
 add(box(.05,top-low+.16,.47,X+.045,MID,Z),BLACK)
 for(const s of [-1,1]){add(box(.13,top-low+.20,.022,X-.01,MID,Z+s*(WIDE+.022)),BLACK);add(box(.30,.9,.012,X+.32,MID+.35,Z+s*.286),EDGE)}
 for(let i=0;i<=CELLS;i++)add(box(.045,.012,WIDE*2,X+.004,low+i*CELL,Z),BLACK)
 for(let i=0;i<CELLS;i++){
  const y=low+(i+.5)*CELL
  add(new T.PlaneGeometry(WIDE*2,CELL-.012).rotateY(-Math.PI/2).translate(X+.012,y,Z),[.05,.045,.035],CELL_GLASS,(p,k)=>[(p.getY(k)-MID)/HALF,(p.getZ(k)-Z)/WIDE])
 }
 add(box(.30,.018,.50,X-.03,top+.115,Z),BLACK)
 // Louvres and hinges of the housing
 for(const s of [-1,1])for(let i=0;i<7;i++)add(box(.24,.014,.012,X+.32,low+.25+i*.06,Z+s*.285),EDGE)
 // ---- lamps in round housings with visors
 const shape=can(.072,.16,.085,14).rotateY(Math.PI)
 for(const id in KIND)for(const p of lamps[id])add(shape.clone().translate(...p),null,KIND[id])
 // ---- what holds them
 for(const s of [-1,1]){
  add(box(.10,.13,2.42,X+.27,MID,Z+s*1.59),GRAY);add(box(.012,.22,2.44,X+.205,MID,Z+s*1.60),BLACK)
  add(box(.08,1.60,.10,X+.27,MID,Z+s*.44),GRAY);add(box(.012,1.62,.20,X+.215,MID,Z+s*.44),BLACK)
  add(box(.08,.62,.10,X+.27,MID+.42,Z+s*.66),GRAY);add(box(.012,.62,.20,X+.215,MID+.45,Z+s*.66),BLACK)
  // Trestle under the arm and struts to the back
  tube([X+.27,MID-.06,Z+s*2.35],[X+.27,FLOOR,Z+s*2.35],.035);tube([X+.27,MID-.06,Z+s*1.25],[X+.27,FLOOR,Z+s*2.30],.024);tube([X+.27,MID-.06,Z+s*2.30],[X+1.0,FLOOR,Z+s*2.35],.024);tube([X+.27,MID-.06,Z+s*1.25],[X+1.0,FLOOR,Z+s*1.25],.024)
  for(const [x,z] of [[X+.27,2.35],[X+1.0,2.35],[X+1.0,1.25]])add(box(.16,.018,.16,x,FLOOR+.01,Z+s*z),EDGE)
  // Bearings that let the lens roll and pitch against the ship
  add(box(.34,.78,.07,X+.31,FLOOR+.40,Z+s*.40),GRAY);add(new T.CylinderGeometry(.10,.10,.14,16).rotateX(Math.PI/2).translate(X+.31,FLOOR+.68,Z+s*.40),EDGE)
  tube([X+.62,FLOOR+.10,Z+s*.20],[X+.50,low+.05,Z+s*.20],.032,EDGE);tube([X+.60,FLOOR+.26,Z+s*.20],[X+.50,low+.05,Z+s*.20],.018,GEAR)
 }
 add(box(.10,.09,.94,X+.27,top+.27,Z),GRAY);add(box(.012,.20,.96,X+.215,top+.27,Z),BLACK);for(const s of [-1,1])add(box(.05,.24,.05,X+.27,top+.17,Z+s*.22),GRAY)
 add(box(.90,.10,1.00,X+.36,FLOOR+.05,Z),EDGE);add(box(.40,.46,.50,X+.31,FLOOR+.33,Z),GRAY)
 // Cabinets with doors, and cables that hang in arcs
 for(const [z,h] of [[Z+1.78,.95],[Z-1.70,.80]]){
  add(box(.42,h,.66,X+1.12,FLOOR+h/2+.06,z),GRAY);add(box(.012,h-.12,.56,X+.905,FLOOR+h/2+.06,z),EDGE);add(box(.03,.12,.025,X+.895,FLOOR+h/2+.06,z+.22),BLACK);add(box(.46,.06,.70,X+1.12,FLOOR+.03,z),EDGE)
  const s=Math.sign(z-Z),bend=new T.CatmullRomCurve3([[X+.95,FLOOR+.35,z-s*.33],[X+.85,FLOOR+.06,Z+s*1.1],[X+.75,FLOOR+.05,Z+s*.7],[X+.58,low+.2,Z+s*.24]].map(p=>new T.Vector3(...p)))
  add(new T.TubeGeometry(bend,18,.02,6),CABLE)
 }
 // ---- the wind screen of the ship file stays and gets ribs and a rim
 const old=model.getObjectByName('LandingAid'),ball=model.getObjectByName('Landing_Ball'),corner=new T.Vector3()
 model.updateWorldMatrix(true,true)
 const back=model.matrixWorld.clone().invert()
 old?.traverse(o=>{
  if(!o.isMesh)return
  if(o.material.name!=='Haze_Gray'){o.visible=false;return}
  const M=back.clone().multiply(o.matrixWorld),{position}=o.geometry.attributes,{index}=o.geometry,keep=[]
  for(let i=0;i<index.count;i+=3){
   let x=0,z=0;for(let k=0;k<3;k++){corner.fromBufferAttribute(position,index.getX(i+k)).applyMatrix4(M);x+=corner.x/3;z+=corner.z/3}
   if(x>X+.72||z<-44.95)for(let k=0;k<3;k++)keep.push(index.getX(i+k))
  }
  o.geometry=o.geometry.clone();o.geometry.setIndex(keep)
 })
 ball?.traverse(o=>{if(o.isMesh)o.visible=false})
 for(const [z0,z1,y] of [[-40.55,-38.84,19.75],[-43.05,-40.55,20.02],[-45.10,-43.05,19.75]]){
  add(box(.13,.05,z1-z0,X+1.46,y+.015,(z0+z1)/2),GRAY)
  for(const q of [17.95,18.85])add(box(.05,.04,z1-z0-.02,X+1.435,q,(z0+z1)/2),GRAY)
 }
 for(let z=-44.7;z<-38.9;z+=.725)add(box(.06,19.72-FLOOR,.035,X+1.43,(19.72+FLOOR)/2,z),GRAY)
 add(box(3.74,.05,.13,158.09,19.765,-45.13),GRAY)
 for(let x=156.6;x<159.8;x+=.78)add(box(.035,19.72-FLOOR,.06,x,(19.72+FLOOR)/2,-45.06),GRAY)

 const uniforms={aidLevel:{value:new T.Vector4()}} // datum, wave-off, cut, ball
 const paint=new T.MeshStandardMaterial({name:'Aid_Paint',vertexColors:true,roughness:.68,metalness:.12,side:T.DoubleSide})
 const v3=a=>`vec3(${a.map(x=>x.toFixed(4)).join()})`
 paint.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms)
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
   attribute vec2 glass,cell;varying vec2 vGlass,vCell;varying vec3 vEye,vPlace;varying vec2 vBall;${GLSL}`).replace('#include <project_vertex>',`#include <project_vertex>
   vGlass=glass;vCell=cell;vPlace=position;vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vBall=ballSeen(levelEye(modelMatrix,cameraPosition));`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
   varying vec2 vGlass,vCell;varying vec3 vEye,vPlace;varying vec2 vBall;uniform vec4 aidLevel;`)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   if(vGlass.x>.5)roughnessFactor=.14;`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   if(vGlass.x>3.5){
    // Fine upright ribs spread the picture of the source to the sides.
    float rib=.80+.20*cos(vCell.y*95.),rim=smoothstep(1.,.90,abs(vCell.y));
    vec2 ball=vBall;
    float d=abs(vCell.x-ball.x)*${CELLS.toFixed(1)}*.5,bar=1.-smoothstep(.42,.62,d),glow=exp(-d*d*1.1)*.10;
    vec3 tone=vCell.x<${(-1+2*RED/CELLS).toFixed(4)}?${v3(COLOR.red)}:${v3(COLOR.amber)};
    diffuseColor.rgb=mix(diffuseColor.rgb,tone*.10,.6)*(.7+.3*rib);
    float open=max(0.,normalize(vPlace-vEye).x);
    totalEmissiveRadiance+=aidLevel.w*rib*rim*(tone*(ball.y*(bar*2.6+glow)+.045*open)+vec3(1.,.62,.20)*bar*ball.y*.5);
   }else if(vGlass.x>.5){
    vec3 tone=vGlass.x<1.5?${v3(COLOR.green)}*aidLevel.x:vGlass.x<2.5?${v3(COLOR.red)}*aidLevel.y:${v3(COLOR.green)}*aidLevel.z;
    float open=smoothstep(.05,.75,normalize(vPlace-vEye).x),core=vGlass.y*vGlass.y;
    diffuseColor.rgb=mix(diffuseColor.rgb,vGlass.x>1.5&&vGlass.x<2.5?vec3(.16,.012,.010):vec3(.012,.085,.045),.85);
    totalEmissiveRadiance+=(tone*(.55+1.7*core)+dot(tone,vec3(.30,.34,.10))*core*.7)*(.10+.90*open);
   }`)
 }
 paint.customProgramCacheKey=()=>'landing aid'
 const mesh=new T.Mesh(mergeGeometries(list),paint)
 mesh.name='LandingAidUnit';mesh.castShadow=mesh.receiveShadow=true;mesh.layers.enable(DECK)
 model.add(mesh)
 return {mesh,update:()=>uniforms.aidLevel.value.set(level('lens_datum'),level('lens_waveoff'),level('lens_cut'),level('lens_ball'))}
}
