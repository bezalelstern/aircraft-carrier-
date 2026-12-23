// Scene -> jet in half resolution -> bloom -> heat shimmer, tone mapping and grain
import * as THREE from 'three'
const VS='varying vec2 uv_;void main(){uv_=uv;gl_Position=vec4(position.xy,0.,1.);}'
export function makePost(renderer,noise,samples){
 const H=THREE.HalfFloatType,rt=(o={})=>new THREE.WebGLRenderTarget(4,4,{type:H,depthBuffer:false,...o})
 const A=rt({depthBuffer:true,samples}),P=rt(),B=Array.from({length:6},()=>rt());A.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType)
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),sc=new THREE.Scene();quad.frustumCulled=false;sc.add(quad)
 const M=(fs,u,o={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 uv_;'+fs,uniforms:u,depthTest:false,depthWrite:false,...o})
 const pre=M(`uniform sampler2D a,p;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)-.5)*px*2.;vec3 s=min(texture2D(a,uv_+o).rgb,vec3(60.));float l=max(s.r,max(s.g,s.b));c+=s*smoothstep(1.1,2.4,l);}gl_FragColor=vec4(c*.25+texture2D(p,uv_).rgb,1.);}`,{a:{value:null},p:{value:null},px:{value:new THREE.Vector2()}})
 const down=M(`uniform sampler2D a;uniform vec2 px;void main(){vec4 c=texture2D(a,uv_)*4.;for(int i=0;i<4;i++)c+=texture2D(a,uv_+(vec2(i&1,i>>1)*2.-1.)*px);gl_FragColor=c/8.;}`,{a:{value:null},px:{value:new THREE.Vector2()}})
 const up=M(`uniform sampler2D a;uniform vec2 px;uniform float k;void main(){vec4 c=vec4(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture2D(a,uv_+vec2(x,y)*px)*float((2-abs(x))*(2-abs(y)));gl_FragColor=c/16.*k;}`,{a:{value:null},px:{value:new THREE.Vector2()},k:{value:.9}},{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor})
 const fin=M(`precision highp sampler3D;uniform sampler2D a,p,b,d;uniform vec2 ps,nf;uniform sampler3D tn;uniform float time,asp,bloom,size,night;
float Z(vec2 u){return nf.x*nf.y/(nf.y-(nf.y-nf.x)*texture2D(d,u).x);}
// the jet is drawn at half size, so each pixel takes the neighbours that lie at its own distance
vec4 jet(vec2 u){float z=Z(u),W=0.;vec2 g=u*ps-.5,f=fract(g);g=floor(g);vec4 c=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1),t=(g+o+.5)/ps;float w=mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y)/(.04+abs(Z(t)-z)/z)+1e-4;c+=texture2D(p,t)*w;W+=w;}return c/W;}
void main(){vec4 J=jet(uv_);float h=min(J.a,1.6);vec2 q=uv_*vec2(asp,1.)*size,o=(vec2(texture(tn,vec3(q,time*1.9)).r,texture(tn,vec3(q.yx+.37,time*2.3)).r)-.5)*h*.0042*8./size*(.35+.65*(1.-night));
 vec3 c=texture2D(a,uv_+o).rgb+J.rgb+texture2D(b,uv_).rgb*bloom;
 float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;c+=g*mix(.006,.0022,night);
 gl_FragColor=vec4(max(c,0.),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,{a:{value:A.texture},p:{value:P.texture},b:{value:B[0].texture},d:{value:A.depthTexture},ps:{value:new THREE.Vector2()},nf:{value:new THREE.Vector2(.1,6000)},tn:{value:noise},time:{value:0},asp:{value:1},bloom:{value:.1},size:{value:8},night:{value:0}})
 const pass=(m,t,clear=true)=>{quad.material=m;renderer.setRenderTarget(t);renderer.autoClear=clear;renderer.render(sc,cam)}
 return{A,P,fin,size(w,h){A.setSize(w,h);P.setSize(Math.ceil(w/2),Math.ceil(h/2));B.forEach((b,i)=>b.setSize(Math.max(2,w>>i+1),Math.max(2,h>>i+1)));fin.uniforms.asp.value=w/h;fin.uniforms.ps.value.set(P.width,P.height)},
  draw(scene,jets,camera,time){
   const inf=renderer.info.autoReset;renderer.info.autoReset=false;renderer.info.reset()
   renderer.setClearColor(0,1);renderer.setRenderTarget(A);renderer.autoClear=true;renderer.render(scene,camera)
   renderer.setClearColor(0,0);renderer.setRenderTarget(P);renderer.clear();renderer.autoClear=false;renderer.render(jets,camera)
   pre.uniforms.a.value=A.texture;pre.uniforms.p.value=P.texture;pre.uniforms.px.value.set(1/A.width,1/A.height);pass(pre,B[0])
   for(let i=1;i<6;i++){down.uniforms.a.value=B[i-1].texture;down.uniforms.px.value.set(1/B[i-1].width,1/B[i-1].height);pass(down,B[i])}
   for(let i=5;i>0;i--){up.uniforms.a.value=B[i].texture;up.uniforms.px.value.set(1/B[i].width,1/B[i].height);pass(up,B[i-1],false)}
   fin.uniforms.time.value=time;pass(fin,null);renderer.info.autoReset=inf
  }}
}
