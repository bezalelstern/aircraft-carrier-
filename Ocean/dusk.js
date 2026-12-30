// The analytical sun and water share one world-space direction.
// 0.599853515625 - (-147/360), wrapped to one turn.
export const duskGLSL=`
 uniform sampler2D sunsetMap;
 uniform float dusk,night,sunsetStyle,solarThrough;
 uniform vec3 solar;
 // At night solar is the moon.
 vec3 nightHorizon(float k){return mix(vec3(.010,.019,.038),vec3(.011,.015,.022),k);}
 vec3 moonlit(vec3 c){return mix(vec3(dot(c,vec3(.3,.55,.15))),c,.22)*vec3(.11,.19,.36);}
 // Keep open sky over the gentle swell. A storm closes in later.
 float cover(float k){return mix(k,smoothstep(.19,.81,k),.72);}
 float sunVisible(float k){return 1.-smoothstep(.08,.96,k);}
 // sky.cloud and sea.detail use the same deterministic noise. Sample
 // the same moving cloud bank on a sky ray and on the lunar light path.
 vec2 nightUV(vec3 ray,float seconds){
  return ray.xz/(max(ray.y,0.)+.125)*vec2(.198,.236)
         +vec2(.0018,-.00074)*seconds+vec2(.26,.51);
 }
 float cloudField(sampler2D field,vec2 uv,float lod){
  vec2 q=mat2(1.89,1.29,-1.29,1.89)*uv;
  return .61*textureLod(field,uv,lod).b+
         .26*textureLod(field,q+.27,lod+.55).b+
         .13*textureLod(field,q*2.62-.36,lod+1.1).b;
 }
 // Use one world-space projection for the visible and reflected cloud bank.
 vec2 eveningUV(vec3 d,float seconds){
  return d.xz/(max(d.y,0.)+.104)*vec2(.166,.211)
   +seconds*vec2(.00064,-.00032)+vec2(sunsetStyle==3.?.26:.91,.51);
 }
 float eveningMask(float h,float f){
  return sunsetStyle==3.?smoothstep(.014,.064,h+.092*(f-.51)):
   smoothstep(.495,.665,f)*smoothstep(.018,.074,h);
 }
 float cloudOpacity(float density,float weather){
  float threshold=.568-.29*cover(weather);
  return smoothstep(threshold-.077,threshold+.088,density);
 }
 // S50. Colors of a clear evening, linear light, by height above the horizon.
 // Toward the sun: red, orange, peach, then blue. Away from it: the grey blue
 // shadow of the earth under a pink band, then blue. Read from photographs.
 vec3 ramp(float h,vec3 a,vec3 b,vec3 c,vec3 d,vec3 e,vec3 z){
  vec3 col=mix(a,b,smoothstep(0.,.045,h));
  col=mix(col,c,smoothstep(.03,.105,h));
  col=mix(col,d,smoothstep(.08,.20,h));
  col=mix(col,e,smoothstep(.16,.36,h));
  return mix(col,z,smoothstep(.30,.85,h));
 }
 vec3 clearEvening(vec3 d){
  float h=max(0.,d.y);
  float fwd=dot(normalize(d.xz+vec2(.00001)),normalize(solar.xz));
  // Directional amber stays close to the low sun. Use the same lobes
  // for the sky, water, far haze and prefiltered model reflections.
  if(sunsetStyle>0.){
   float toward=max(0.,fwd);
   float wide=toward*toward,core=wide*wide*wide;
   vec3 cool=ramp(h,vec3(.32,.37,.40),vec3(.30,.35,.40),vec3(.24,.31,.39),
     vec3(.15,.227,.32),vec3(.083,.149,.243),vec3(.029,.067,.136));
   if(sunsetStyle==3.){
    vec3 grey=mix(vec3(.116,.155,.20),vec3(.025,.046,.079),smoothstep(0.,.38,h));
    return grey+vec3(1.55,.76,.158)*core*exp(-h*30.);
   }
   bool hazy=sunsetStyle==2.;
   float glow=exp(-h*(hazy?6.:10.));
   vec3 rim=mix(vec3(.47,.396,.30),vec3(1.02,.54,.162),wide);
   vec3 tint=mix(cool,rim,glow*(.23+.77*wide));
   tint+=vec3(1.,.56,.13)*core*glow*(hazy?.63:.46);
   if(hazy){
    tint*=vec3(.90,.84,.68);
    tint+=vec3(.23,.125,.017)*exp(-h*5.)*(.22+.78*wide);
   }
   return tint;
  }
  vec3 near=ramp(h,vec3(.93,.150,.022),vec3(.97,.255,.045),vec3(.90,.40,.140),vec3(.57,.385,.31),vec3(.165,.215,.41),vec3(.020,.045,.165));
  vec3 away=ramp(h,vec3(.135,.115,.205),vec3(.33,.175,.265),vec3(.33,.23,.37),vec3(.175,.185,.37),vec3(.075,.115,.30),vec3(.018,.042,.160));
  float w=.5+.5*fwd;
  return mix(away,near,w*w*(.35+.65*w));
 }
 // The photographed sky adds its thin high cloud as light and shade.
 vec3 amberSky(vec3 d,float level){
  vec3 sky=clearEvening(d);
  if(level>2.)return sky;
  float az=atan(d.z,d.x)*.159154943+.008186849;
  float v=acos(clamp(d.y,0.,1.))*.636619772;
  float wisp=dot(textureLod(sunsetMap,vec2(az,v),level).rgb-textureLod(sunsetMap,vec2(az,v),5.).rgb,vec3(.4,.4,.2));
  wisp=clamp(wisp*7.,-.55,1.)*smoothstep(.03,.16,d.y);
  if(sunsetStyle>0.)return sky*(1.+.42*wisp)+max(wisp,0.)*vec3(.074,.067,.057);
  return sky*(1.+.55*wisp)+max(0.,wisp)*vec3(.16,.066,.045);
 }
 vec3 twilight(vec3 d,float k,float level){
  vec3 raw=amberSky(d,level);
  return mix(raw,vec3(.098,.112,.155)+.081*raw,cover(k)*.91);
 }
 vec3 eveningAir(vec3 original,vec3 d,float k,float level){
  vec3 evening=twilight(d,k,level);
  vec3 cloudy=original*vec3(.71,.57,.67)+evening*.24;
  return mix(evening,cloudy,cover(k)*.87);
 }`

// Sun glitter is blocked by the real shadow map of the ship and its aircraft.
export const glitterGLSL=`
 vec3 sunsetSea(vec3 p,vec3 V,vec3 N,vec3 R,float f,float storm,float resolve,
                float hullWeight,vec3 reflected,float occlusion,vec3 through,float shaded,float steep,float resolved,float lip){
  // Ripples inside one pixel spread the reflection upward, away from pure red.
  vec3 env=twilight(normalize(vec3(R.x,abs(R.y)+.075,R.z)),storm,4.);
  // Looking straight down, the evening sky lights the upper water.
  vec3 shade=mix(vec3(.006,.017,.048),vec3(.020,.036,.074),steep)+through*vec3(.34,.21,.23);
  if(sunsetStyle>0.){
   // A ripple reflects a broad part of the sky. Blur the existing cloud
   // noise with distance rather than evaluating the sky shader per wave.
   vec3 ray=normalize(vec3(R.x,abs(R.y)+.026,R.z));
   vec2 uv=eveningUV(ray,time);
   float field=cloudField(detail,uv,mix(3.6,1.6,resolved));
   float mask=eveningMask(ray.y,field);
   float sunward=pow(clamp(dot(ray,solar),0.,1.),9.);
   vec3 bank=mix(vec3(.146,.193,.25),vec3(.04,.064,.092),smoothstep(.36,.73,field));
   bank+=vec3(.29,.147,.056)*sunward*(1.-mask);
   float clear=sunVisible(storm);
   env=mix(env,bank,mask*.65*clear);
   // The day model's transmitted crest survives the evening reflection.
   shade=mix(shade,shade*vec3(.60,.89,.96)+through*vec3(.035,.23,.17)*
     (.25+.75*lip*solarThrough),clear);
  }
  // Keep deep blue troughs under the orange sky at grazing angles.
  vec3 body=mix(shade,env,.075+.055*steep+.78*f);
  // Slopes hidden in a far pixel also mirror higher, bluer sky.
  body=mix(body,body*.50+clearEvening(normalize(vec3(R.x,.62,R.z)))*.30,(1.-resolve)*(1.-cover(storm)));
  body*=mix(vec3(.82,.85,1.),vec3(1.),smoothstep(.28,.94,f));
  if(sunsetStyle>0.){
   // Less red in troughs. Broad sky remains visible on grazing faces.
   float facing=clamp(dot(N,solar)*3.,0.,1.);
   body*=mix(vec3(1.),mix(vec3(.50,.73,.88),vec3(.94,1.,1.),facing),
             sunVisible(storm)*(1.-.45*f));
  }
  body=mix(body,reflected,.69*hullWeight)*occlusion;
  // Sun glitter (Cox and Munk 1954): the share of small mirrors in this pixel
  // that point the sun at the eye. Near waves are drawn, far ones are statistics.
  // The path reaches the horizon and narrows there, as in photographs.
  float lit=sunVisible(storm)*(1.-shaded)*occlusion;
  vec3 H=normalize(V+solar);
  vec2 miss=H.xz/max(H.y,.05)-N.xz/max(N.y,.2);
  float spread=mix(.15,.047,resolve)*(1.+.5*storm);
  if(sunsetStyle>0.)spread=mix(.115,.043,resolved)*(1.+.55*storm);
  float share=exp(-dot(miss,miss)/(spread*spread))/(3.1416*spread*spread);
  float bounce=.02+.98*pow(1.-max(0.,dot(H,V)),5.);
  float glitter=.075*share*bounce/(4.*max(V.y,.075));
  float forward=max(0.,dot(normalize(-V.xz),normalize(solar.xz)));
  // Far away the path breaks into bands of brighter and darker water.
  float reach=log2(max(1.,length(cameraPosition-p)/170.)),step_=floor(reach);
  vec2 lane=(p.xz+vec2(travel,0.))/(19.*exp2(step_));
  float patchy=mix(texture2D(detail,lane+.013*time).b,texture2D(detail,lane*.5+.013*time).b,reach-step_);
  glitter*=mix(1.,.12+2.6*smoothstep(.34,.72,patchy),1.-resolve);
  glitter=2.6*(1.-exp(-glitter/2.6))*smoothstep(.2,.85,forward);
  if(sunsetStyle>0.){
   vec3 gold=sunsetStyle==2.?vec3(1.,.54,.155):vec3(1.,.67,.28);
   // Carry the filtered daylight footprint into the solar track. At a
   // distance unresolved slopes still break the track across the swell.
   float bands=smoothstep(.26,.70,patchy+.14*dot(N.xz,solar.xz));
   float sparkle=mix(.19+1.03*bands,1.,resolved);
   float trackLight=1.63*(1.-exp(-glitter*sparkle*.86));
   return body+lit*solarThrough*gold*(trackLight+.010*pow(forward,12.));
  }
  body+=lit*(vec3(1.,.40,.095)*glitter+vec3(1.,.30,.05)*.030*pow(forward,9.));
  return body;
 }`
