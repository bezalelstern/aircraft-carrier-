// Afterburner jet of one engine, ray marched through a volume. No textures and no particles.
// Local axes: X forward, so the jet runs toward -X. The origin is the centre of the nozzle exit. Metres.
import * as THREE from 'three'
// Shock cell length: Prandtl-Pack, L = 1.306 * sqrt(M^2-1) * D. The jet Mach number comes from the nozzle pressure ratio (estimate 3.6).
export const NPR=3.6,GAMMA=1.3
export const MACH=Math.sqrt(2/(GAMMA-1)*(NPR**((GAMMA-1)/GAMMA)-1))
export const cell=radius=>1.306*Math.sqrt(MACH*MACH-1)*2*radius
export function noise3(n=32){                              // tileable value noise for the turbulence
 const r=new Uint8Array(n*n*n),s=[];let a=213;const rnd=()=>(a=(a*16807)%2147483647)/2147483647
 for(const c of[8,16]){const g=new Float32Array(c**3).map(rnd);s.push([c,g])}
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){let v=0
  s.forEach(([c,g],i)=>{const k=c/n,f=[x*k,y*k,z*k],b=f.map(Math.floor),t=f.map((q,j)=>{const u=q-b[j];return u*u*(3-2*u)});let w=0
   for(let j=0;j<8;j++){const o=[j&1,j>>1&1,j>>2&1];w+=g[((b[0]+o[0])%c)+((b[1]+o[1])%c)*c+((b[2]+o[2])%c)*c*c]*o.reduce((m,q,h)=>m*(q?t[h]:1-t[h]),1)}v+=w*(i?.35:.65)})
  r[x+y*n+z*n*n]=v*255}
 const t=new THREE.Data3DTexture(r,n,n,n);t.format=THREE.RedFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.needsUpdate=true;return t
}
const LEN=13,BACK=1.42,RAD=1.05
export function makePlume(noise,steps){
 const g=new THREE.BoxGeometry(LEN+BACK,2*RAD,2*RAD);g.translate((BACK-LEN)/2,0,0)
 const m=new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,toneMapped:false,
  defines:{STEPS:steps},uniforms:{tn:{value:noise},td:{value:null},res:{value:new THREE.Vector2()},cam:{value:new THREE.Vector2()},ro:{value:new THREE.Vector3()},time:{value:0},seed:{value:0},ab:{value:0},heat:{value:0},rex:{value:.3},cl:{value:1},kick:{value:0},night:{value:0}},
  vertexShader:'varying vec3 lp;void main(){lp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
precision highp sampler3D;
uniform mat4 modelMatrix;
uniform sampler3D tn;uniform sampler2D td;uniform vec2 res,cam;uniform vec3 ro;uniform float time,seed,ab,heat,rex,cl,kick,night;varying vec3 lp;
float sq(float x){return x*x;}
float N(vec3 p){return texture(tn,p).r-.5;}
// returns emitted light and, in w, how strongly the hot gas bends the view
vec4 field(vec3 p){
 float s=-p.x,r=length(p.yz);
 if(s<0.){                                                  // burning gas between the flame holder and the exit
  float w=smoothstep(rex*1.02,rex*.55,r)*smoothstep(-1.40,-.95,s),f=.75+.9*N(vec3(s*1.1-time*7.,p.yz*2.2+seed));
  return vec4(mix(vec3(1.,.47,.16),vec3(.80,.62,1.),smoothstep(-.7,0.,s)*mix(.15,.7,night))*w*f*ab*mix(1.25,.95,night),0.);}
 float grow=smoothstep(0.,5.5,s);
 float n1=N(vec3(s*.30-time*11.,p.yz*.62+seed)),n2=N(vec3(s*.85-time*27.,p.yz*1.7-seed));
 float rr=r*(1.+(n1*.9+n2*.7)*(.05+grow*1.7));             // the shear layer gets rougher downstream
 float rj=rex*(1.+.045*s);
 vec4 o=vec4(0.,0.,0.,heat*exp(-sq(rr/(rj*1.25)))*exp(-s*.16));
 if(ab<.002)return o;
 float L=mix(3.4,9.6,ab)*(1.+n1*.35);                       // visible length
 float u=s/L;if(u>=1.)return o;
 float c=s/cl*(1.+.030*s/cl),f=c-floor(c+.5),k=floor(c+.5); // shock cells get shorter downstream; f is 0 at each Mach disk
 float neck=1.-.10*exp(-s*.5)*(.5+.5*cos(6.2832*(c-.5)));   // the edge waists in and out with the cells
 float rv=rj*neck*pow(1.-u,.62),q=rr/max(rv,.001);
 float body=smoothstep(1.05,.25,q),rim=exp(-sq((q-.86)/.20));
 float fade=pow(1.-u,1.35);
 vec3 blue=mix(vec3(.30,.36,1.),vec3(.40,.20,1.),smoothstep(.0,.55,u));
 float gb=mix(.12,.62,night),go=mix(1.15,.26,night);
 vec3 e=blue*(body*.62+rim*.42)*fade*gb;
 // white-hot core near the nozzle
 e+=mix(vec3(1.,.55,.25),vec3(.86,.80,1.),night)*exp(-q*q*3.4)*exp(-s*mix(.75,.55,night))*mix(.62,.60,night);
 // glowing soot, seen best in daylight, streaky and longer than the shock pattern
 e+=vec3(1.,.36,.09)*body*(.55+1.5*n1+1.1*n2)*smoothstep(.0,1.4,s)*fade*(.36+kick*1.6)*go;
 // shock diamonds: a bright lens on every Mach disk and the oblique shocks between them
 float amp=exp(-c*.26)*smoothstep(.35,.8,c)*pow(1.-u,.7)*(1.+n2*1.0),a=abs(f);
 float lens=smoothstep(1.,.05,a/(f<0.?.24:.40)+r/(rex*.80)),disk=exp(-sq(f/.030))*smoothstep(rex*.42,rex*.15,r);
 float web=exp(-sq((r-rex*.86*2.*min(a,.5))/(rex*.085)))*(1.-a*1.1)*step(.5,k+step(0.,f)*.5);
 vec3 hot=mix(mix(vec3(1.,.56,.24),vec3(1.,.84,.88),night),mix(vec3(1.,.40,.12),blue*1.2,night),smoothstep(.15,.75,u));
 e+=(hot*(lens*1.7+disk*1.5)+mix(vec3(1.,.55,.25),vec3(.62,.58,1.),night)*web*.42)*amp;
 // first cell: the shock cone that starts at the nozzle lip and closes on the first disk
 e+=mix(vec3(1.,.55,.25),vec3(.66,.62,1.),night)*exp(-sq((r-rex*(1.-c))/(rex*.10)))*step(c,1.)*smoothstep(0.,.25,c)*.50;
 o.rgb=max(e,0.)*mix(1.45,1.,night)*(.30+.70*ab)*(.88+.34*n1);
 return o;
}
void main(){
 vec3 rd=normalize(lp-ro);
 // cylinder around the jet
 float A=dot(rd.yz,rd.yz),B=dot(ro.yz,rd.yz),C=dot(ro.yz,ro.yz)-${(RAD*RAD).toFixed(4)},D=B*B-A*C;if(D<0.)discard;D=sqrt(D);
 float t0=(-B-D)/max(A,1e-6),t1=(-B+D)/max(A,1e-6),ix=1./(abs(rd.x)<1e-5?1e-5:rd.x),x0=(-${LEN}.-ro.x)*ix,x1=(${BACK}-ro.x)*ix;
 t0=max(max(t0,min(x0,x1)),0.);t1=min(t1,max(x0,x1));
 float d=texture2D(td,gl_FragCoord.xy/res).x,vz=cam.x*cam.y/((cam.y-cam.x)*d-cam.y),dz=(viewMatrix*modelMatrix*vec4(rd,0.)).z;t1=min(t1,vz/dz);
 if(t1<=t0)discard;
 float h=(t1-t0)/float(STEPS),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+time*7.3);vec4 a=vec4(0.);
 for(int i=0;i<STEPS;i++)a+=field(ro+rd*(t0+(float(i)+j)*h));
 gl_FragColor=a*h;
}`})
 const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;return mesh
}
