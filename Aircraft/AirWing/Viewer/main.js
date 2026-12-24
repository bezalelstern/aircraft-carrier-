// E-2D wing fold viewer. The pose table in E2D-rig.json moves the nodes; nothing here knows the hinge.
import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
const $=i=>document.getElementById(i),V=(...a)=>new THREE.Vector3(...a)
const FILES=['../Web/E2D-W02-web.glb','../Web/E2D-rig.json']
const R=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'});R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.92;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(32,1,.1,400),ctl=new OrbitControls(cam,R.domElement);ctl.enableDamping=true;ctl.maxPolarAngle=1.62;ctl.minDistance=1.2;ctl.maxDistance=70
const SUN=V(.45,.72,.53).normalize()
const sky=new THREE.Mesh(new THREE.SphereGeometry(200,32,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{s:{value:SUN}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 d;uniform vec3 s;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.62,.74,.83),vec3(.13,.30,.58),pow(h,.55));c=mix(c,vec3(.13,.14,.15),smoothstep(-.06,-.35,n.y));c+=vec3(1.,.9,.7)*pow(max(dot(n,s),0.),350.)*4.;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}))
{const e=new THREE.Scene();e.add(sky);scene.environment=new THREE.PMREMGenerator(R).fromScene(e,.02,.1,400).texture;scene.environmentIntensity=.75}
scene.add(sky);scene.fog=new THREE.Fog(new THREE.Color(.62,.74,.83),45,165)
const sun=new THREE.DirectionalLight('#fff3e0',3.4);sun.position.copy(SUN).multiplyScalar(40);sun.castShadow=true;sun.shadow.mapSize.setScalar(2048);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:5,far:80});sun.shadow.normalBias=.03;scene.add(sun)
// Deck: grey non-skid with tie-down points on the 1.8 m grid used on the ship
{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#6d7276';g.fillRect(0,0,512,512);let r=7;const q=()=>(r=r*16807%2147483647)/2147483647
 for(let i=0;i<14000;i++){g.fillStyle=q()>.5?'#ffffff0d':'#00000016';g.fillRect(q()*512,q()*512,1+q()*2,1+q()*2)}
 g.fillStyle='#24272a';g.beginPath();g.arc(256,256,24,0,7);g.fill();g.strokeStyle='#6d7275';g.lineWidth=7;g.beginPath();g.moveTo(235,256);g.lineTo(277,256);g.moveTo(256,235);g.lineTo(256,277);g.stroke()
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.setScalar(211);t.anisotropy=8
 const m=new THREE.Mesh(new THREE.CircleGeometry(190,64),new THREE.MeshStandardMaterial({map:t,roughness:.95}));m.rotation.x=-Math.PI/2;m.receiveShadow=true;scene.add(m)}
const VIEW={front:[[21,7.5,21],[-1.5,2.2,0]],above:[[13,31,13],[-1,1,0]],hinge:[[5.6,5.6,8.6],[-.4,2.8,3.7]],strut:[[-5.9,4.5,3.3],[-8.2,3.3,4.35]],rear:[[-23,7,15],[-2,2.2,0]]}
const STEP=[[0,'Spread, 24.6 m wide'],[.001,'Root door opens, wing unlocks'],[.12,'Cylinder turns the wing about one skewed hinge'],[.84,'Jury strut comes down to the outer fin'],[1,'Folded and locked, wings 9.2 m apart']]
let rig,node={},v=0,goal=0,to,from,ft=1
const a=new THREE.Quaternion(),b=new THREE.Quaternion(),p=V(),q=V()
function pose(x){v=x;const w=rig.props.wing_fold,k=x*(w.n-1),i=Math.min(w.n-2,k|0),f=k-i
 for(const n in w.nodes){const o=node[n],d=w.nodes[n];if(!o)continue;if(d.q)o.quaternion.copy(a.fromArray(d.q,i*4)).slerp(b.fromArray(d.q,i*4+4),f);if(d.t)o.position.copy(p.fromArray(d.t,i*3)).lerp(q.fromArray(d.t,i*3+3),f)}
 const s=STEP.filter(e=>x>=e[0]-1e-9).pop()[1];if($('step').textContent!==s)$('step').textContent=s}
const label=()=>{$('go').textContent=goal>v||(goal===v&&v>.5)?'Spread':'Fold'}
function view(k,now){const[P,T]=VIEW[k],wide=innerWidth/innerHeight,z=wide<1.4&&(k!=='hinge'&&k!=='strut')?Math.min(2.1,1.4/wide)**.85:wide<1?1.25:1;to={t:V(...T)};to.p=V(...P).sub(to.t).multiplyScalar(z).add(to.t);from={p:cam.position.clone(),t:ctl.target.clone()};ft=now?1:0;if(now){cam.position.copy(to.p);ctl.target.copy(to.t)}ctl.update()}
function size(){R.setPixelRatio(Math.min(devicePixelRatio,2));R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
addEventListener('resize',size);size()
let last=0;function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000||0);last=t
 if(v!==goal){const d=dt/14;pose(Math.abs(goal-v)<=d?goal:v+Math.sign(goal-v)*d);$('f').value=v;if(v===goal)label()}
 if(ft<1){ft=Math.min(1,ft+dt/.9);const e=ft*ft*(3-2*ft);cam.position.lerpVectors(from.p,to.p,e);ctl.target.lerpVectors(from.t,to.t,e)}ctl.update();R.render(scene,cam)}
// Decode packed images from the file itself, because some previews block blob: links
const inline=parser=>({name:'EXT_texture_webp',async loadTexture(i){const j=parser.json,d=j.textures[i],k=d.extensions?.EXT_texture_webp?.source??d.source,s=j.images[k]
 const im=await createImageBitmap(new Blob([await parser.getDependency('bufferView',s.bufferView)],{type:s.mimeType}),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),t=new THREE.Texture(im);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=8;t.needsUpdate=true;parser.associations.set(t,{textures:i});return t}})
const grab=async u=>self.SIM_FILES?Uint8Array.from(atob(SIM_FILES[u]),c=>c.charCodeAt(0)).buffer:(await fetch(u)).arrayBuffer()
try{const[g,j]=await Promise.all(FILES.map(grab));rig=JSON.parse(new TextDecoder().decode(j));const o=(await new GLTFLoader().register(inline).setMeshoptDecoder(MeshoptDecoder).parseAsync(g,'')).scene
 o.traverse(m=>{if(rig.nodes[m.name])node[m.name]=m;if(m.isMesh)m.castShadow=m.receiveShadow=true});scene.add(o);pose(0);view('front',true);label()
 $('f').oninput=e=>{pose(+e.target.value);goal=v;label()};$('go').onclick=()=>{goal=$('go').textContent==='Fold'?1:0;label()};$('cam').onchange=e=>view(e.target.value,matchMedia('(prefers-reduced-motion:reduce)').matches);ctl.addEventListener('start',()=>{ft=1})
 requestAnimationFrame(loop);self.sim={pose(x){pose(x);goal=x;$('f').value=x;label()},view,cam,ctl,node,R}
}catch(e){$('step').textContent='The aircraft did not load. Reload the page.';console.error(e)}
