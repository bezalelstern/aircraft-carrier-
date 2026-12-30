// Thin crests transmit more blue-green light. Approximate optical path
// length from curvature and elevation, not a second underwater camera.
export const optics=`
  vec3 L=solar;
  float nv=clamp(dot(N,V),0.,1.);
  float nl=max(0.,dot(N,L));
  float f=.0204+.9796*pow(1.-nv,5.);
  float distEye=length(cameraPosition-p);
  float resolve=1.-smoothstep(65.,650.,distEye)*(1.-.6*steep);
  float convex=max(0.,mid.a*1.8+shortWave.a*.22*gpu+swellData.w*.86)*mix(1.,mix(.36,1.,storm),contactMode);
  float rimLight=smoothstep(.01,.38,convex+.075*swellData.x+.35*breaking.x);
  float path=mix(17.,1.7,rimLight)*(.82+.41*nv);
  vec3 trans=exp(-path*vec3(.71,.166,.084));
  vec3 deep=mix(vec3(.0012,.029,.084),vec3(.010,.039,.043),storm);
  float scatter=(.16+.59*nl+.45*pow(max(0.,dot(-V,L)),4.))*(1.-.48*storm)*(1.-.55*shadeHere);
  vec3 through=deep*(.62+.59*nl)+scatter*trans*vec3(.052,.35,.325)*(.22+.78*rimLight);
  // A thin sunlit lip transmits green. Keep shaded troughs blue.
  float lip=rimLight*nl*(1.-shadeHere);
  through*=mix(vec3(1.),vec3(.65,.81,1.04)+vec3(.05,.48,.14)*lip,daylight);
  float contactDistance=abs(gap);
  float occlusion=1.-.46*exp(-contactDistance*.12);
  // Far water is a mix of slopes, not a mirror. Rough water reflects less at a
  // low angle and sees a higher, bluer part of the sky (after Bruneton 2010).
  float blend=contactMode*(1.-resolve)*(1.-storm);
  float sigma=.13+.12*storm;
  float rough=.02+.98*pow(1.-nv,5.*exp(-2.69*sigma))/(1.+22.7*pow(sigma,1.5));
  float mirrorShare=mix(f,rough*.82,blend);
  R=normalize(vec3(R.x,max(R.y,mix(.46,.15,dusk)*blend),R.z));
  vec3 sky=vec3(0.);
  // In the full evening and at night the sky of the day is replaced below, so leave it out.
  if(dusk<1.){
  sky=mix(vec3(.48,.683,.87),vec3(.056,.225,.49),smoothstep(.0,.67,R.y));
  sky=mix(sky,vec3(.194,.245,.286)*(.93-.48*max(R.y,0.)),storm);
  vec3 env=panoramaAt(vec3(R.x,abs(R.y),R.z),storm,mix(4.6,2.6,resolve));
  sky=mix(sky,env,newMaps.z*mix(.34,.55,storm)*smoothstep(.005,.15,abs(R.y)));
  sky*=mix(vec3(1.),vec3(.70,.90,1.10),blend);
  }
  vec2 uv=mirror.xy/mirror.w+N.xz*vec2(.081,.22);
  vec4 mirrored=textureLod(tDiffuse,clamp(uv,.001,.999),0.);
  // Same response as the tone mapping of the ship itself.
  vec3 reflected=1.-exp(-1.15*mirrored.rgb/max(mirrored.a,.05));
  float edge=smoothstep(0.,.048,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
  float nearShip=exp(-contactDistance*.023);
  float hullWeight=edge*nearShip*clamp(mirrored.a,0.,1.);
  // At a low angle the sky used to overwhelm even resolved wave faces.
  sky*=mix(vec3(1.),vec3(.56,.83,1.)*(.86+.26*nl),daylight*(1.-.45*nv));
  sky=mix(sky,reflected,.77*hullWeight);
  col=mix(through*occlusion*(1.-.46*shadeHere),sky,mirrorShare*.59);
  float resolved=resolve*(1.-smoothstep(.32,3.2,length(fwidth(p.xz))));
  if(dusk<1.){
  float shine=clamp(dot(R,L),0.,1.);
  float glint=pow(shine,mix(245.,920.,resolve))*mix(.29,2.75,resolve);
  // Broaden and lower the sun lobe as one pixel covers more water.
  // Measure the footprint on the surface, before the reflection is filtered.
  float focus=mix(135.,1410.,resolved*resolved);
  glint=mix(glint,pow(shine,focus)*(.0035*focus),daylight);
  float direct=1.-mix(storm,skyCover,daylight);
  col+=vec3(1.,.945-.031*(1.-daylight),.803+.09*daylight)*(glint+(.042+.086*daylight)*pow(shine,47.))*direct*occlusion*(1.-shadeHere);
  col=mix(col,vec3(.53,.704,.855),1.-exp(-max(0.,distEye-370.-daylight*240.)*mix(.00033,mix(.00007,.00033,smoothstep(.1,.7,storm)),contactMode)*(1.-airWeight)));
  }
  if(dusk>0.){
   vec3 gold=sunsetSea(p,V,N,R,mirrorShare,storm,resolve,hullWeight,reflected,occlusion,through,shadeRaw,steep,resolved,lip);
   col=mix(col,gold,dusk);
  }
`
