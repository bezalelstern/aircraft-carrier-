// S49. Scattered small whitecaps for light and moderate wind. The storm keeps
// its own breakers. Each cell of open water breaks now and then: a short crest
// lies across the wind, runs downwind, collapses and leaves a pale patch.
export const whitecapGLSL=`
 vec4 chance(vec2 c){
  vec3 p=fract(vec3(c.xyx)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);
  vec4 q=vec4(p,p.x+p.y);return fract((q.xxyz+q.yzzw)*q.zywx);
 }
 // Share of cells that break: a few in a calm, most of them in a fresh breeze.
 vec2 whitecaps(vec2 q,float shape,float size,float share){
  const vec2 wind=vec2(-.821,.571);
  vec2 r=vec2(dot(q,wind),dot(q,vec2(-wind.y,wind.x)))/size,cell=floor(r);
  vec4 h=chance(cell);
  float period=7.+9.*h.x,cycle=time/period+h.y*17.,age=fract(cycle)*period;
  vec4 g=chance(cell+floor(cycle)*7.31+3.);
  if(g.x>share||age>6.5)return vec2(0.);
  vec2 d=(r-cell-.28-.44*g.yz)*size;
  float wide=(2.2+6.5*g.w*g.w)*min(1.,.35+age*.7);
  d.x-=1.7*min(age,2.4);
  d.x+=.07*d.y*d.y/wide+shape*1.5;
  float across=1.-smoothstep(.45*wide,wide,abs(d.y+shape*3.));
  float crest=across*smoothstep(.6,.0,d.x)*smoothstep(-2.3,.0,d.x)*smoothstep(0.,.35,age)*(1.-smoothstep(1.5,2.6,age));
  float patch_=across*smoothstep(.9,-.2,d.x)*smoothstep(-1.2-1.7*min(age,2.6),-.3,d.x)*smoothstep(.3,1.4,age)*(1.-smoothstep(2.2,6.5,age));
  return vec2(crest,patch_);
 }
`
export const openSea=`
  // Light wind only: gone before the storm breakers take over.
  float breeze=1.-smoothstep(.45,.85,storm);
  if(breeze>0.&&contactMode>.5){
   float share=mix(.05,.72,smoothstep(0.,.26,storm));
   // Break the crest into lather, and let far ones melt into the pixel.
   float lather=texture2D(laceMap,q/vec2(9.,11.)).r;
   float pixel=length(fwidth(q));
   vec2 caps=whitecaps(q,foamNoise,23.,share)+whitecaps(q.yx*vec2(1.,-1.)+311.,foamNoise,37.,share*.8);
   caps*=breeze*smoothstep(-2.,4.,band)*(1.-.8*slick(p.xz));
   caps*=smoothstep(-.35,.10,mid.r+.25*swellData.x);
   caps*=min(1.,1.9/max(pixel,.01));
   foam+=caps.x*(.22+1.55*lather+.6*foamNoise)+caps.y*(.10+.75*lather);
   churn+=.35*caps.x+.42*caps.y;
  }
`
