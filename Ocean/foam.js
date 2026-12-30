import * as T from 'three'
// Periodic Voronoi edge distance and bubble cores. Repeat with different
// scales, orientation and UV warping so filaments do not form a regular grid.
export function bubbles(){
 const n=24,w=512,out=new Uint8Array(w*w*4)
 let seed=73891
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const sites=Float32Array.from({length:n*n*2},rand)
 for(let i=0;i<w*w;i++){
  const x=i%w*n/w,y=Math.floor(i/w)*n/w
  let a=9,b=9
  for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++){
   for(let k=Math.floor(x)-1;k<=Math.floor(x)+1;k++){
    const v=2*((k+n)%n+n*((j+n)%n))
    const d=(x-k-sites[v])**2+(y-j-sites[v+1])**2
    if(d<a){b=a;a=d}else if(d<b)b=d
   }
  }
  const edge=Math.sqrt(b)-Math.sqrt(a)
  out[4*i]=255*Math.exp(-edge*edge*80)
  out[4*i+1]=255*Math.exp(-a*24)
  out[4*i+2]=rand()*255;out[4*i+3]=255
 }
 const tex=new T.DataTexture(out,w,w)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
export const foamGLSL=`
  // Displace the foam in the moving water frame and spread it outboard.
  vec2 drift=qf*vec2(.58,1.);
  drift.y+=sign(p.z)*min(0.,p.x-155.)*.082;
  vec2 warpX=dFdx(drift+vec2(a,b)*1.55),warpY=dFdy(drift+vec2(a,b)*1.55),raftX=dFdx(drift+vec2(a,b)*.43),raftY=dFdy(drift+vec2(a,b)*.43),driftX=dFdx(drift),driftY=dFdy(drift);
  float cap=0.,air=0.;
  // Most of the open sea has no foam. Under these amounts nothing of what follows is seen:
  // the cap starts at .18, which takes foam of .0195 with every noise at its highest.
  if(foam>.019||churn>.001){
  vec2 twist=textureGrad(detail,drift/46.+vec2(.014,-.017)*time,driftX/46.,driftY/46.).rg-.5;
  vec2 warped=drift+twist*1.22+vec2(a,b)*1.55;
  vec3 film=textureGrad(cells,warped/13.,warpX/13.,warpY/13.).rgb;
  vec3 fine=textureGrad(cells,warped.yx/4.3+.039*time,warpX.yx/4.3,warpY.yx/4.3).rgb;
  float lace=film.r*.69+fine.r*.54-film.g*.38+fine.b*.35-.36;
  // Anchor the larger films to the track. Thin filaments shear downcurrent.
  vec2 raft=drift+twist*.48+vec2(a,b)*.43;
  float sheet=textureGrad(laceMap,raft/38.+vec2(.004,-.002)*time,raftX/38.,raftY/38.).r;
  float threads=textureGrad(laceMap,mat2(.6,-.8,.8,.6)*raft/12.-.008*time,mat2(.6,-.8,.8,.6)*raftX/12.,mat2(.6,-.8,.8,.6)*raftY/12.).r;
  float density=clamp((sheet-.20)*2.0+(threads-.20)*1.52,-.76,1.1);
  float mixFoam=newMaps.y*(1.-smoothstep(240.,640.,distanceEye));
  lace=mix(lace,.28*lace+density,mixFoam);
  float turbulent=textureGrad(detail,warped/11.-time*.042,warpX/11.,warpY/11.).b-.5;
  float broken=foam+min(1.,foam*4.)*(foamNoise*mix(.84,.40,smoothstep(160.,183.,-p.x))+lace*.58+turbulent*.85);
  cap=smoothstep(.18,.96,broken);
  // Avoid an opaque ribbon of white where the wake saturates the cap.
  cap*=1.-mixFoam*.37*(1.-smoothstep(.06,.31,sheet*.68+threads*.32));
  float erosion=contactMode*exp(-band*.095)*smoothstep(65.,135.,p.x);
  cap*=1.-erosion*(1.-.7*min(1.,breaking.z))*(.23+.38*(1.-smoothstep(.04,.38,threads)));
  air=clamp(churn*(1.+.81*foamNoise+turbulent)+.32*cap,0.,.95);
  // Expose blue-green aerated water through gaps between the filaments.
  float froth=waveDetail*clamp(churn,0.,1.);
  cap*=1.-.34*froth*(1.-smoothstep(.09,.46,sheet+.32*foamNoise));
  air=min(.95,air+froth*(.13+.13*turbulent));
  vec3 shallow=mix(vec3(.005,.126,.191),vec3(.125,.53,.615),clamp(air+.35*foamNoise,0.,1.));
  shallow*=mix(vec3(1.),vec3(.64,1.23,1.04),froth);
  shallow*=mix(vec3(1.),vec3(.50,.60,.70),shadeHere);
  shallow=mix(shallow,vec3(.027,.086,.12)+vec3(.122,.242,.233)*air,dusk*(1.-.53*storm));
  col=mix(col,shallow,air);
  float light=clamp(.81+.17*grain+.18*foamNoise+.17*lace+.21*face.x+.18*face.z,.42,1.16);
  vec3 foamTint=mix(vec3(.80,.942,1.),vec3(.40,.385,.44)+vec3(.62,.30,.10)*nl,dusk*(1.-.66*storm));
  if(eveningSea>0.){
   float crest=clamp(.12+1.8*nl+.38*rimLight+.16*foamNoise,0.,1.);
   vec3 lowSun=vec3(.72,.385,.129)*solarThrough*crest;
   foamTint=mix(foamTint,vec3(.234,.306,.38)+lowSun,eveningSea);
  }
  col=mix(col,foamTint*light*mix(vec3(1.),mix(vec3(.44,.52,.62),vec3(.60,.58,.66),dusk),shadeHere),cap*.97);
  }
`
