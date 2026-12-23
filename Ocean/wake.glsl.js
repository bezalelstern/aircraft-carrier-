export const wake=`
  float aft=-p.x-156.;
  float range=max(0.,aft);
  float spread=17.+range*.075;
  float across=abs(p.z+(a-.5)*(4.+range*.023));
  float wash=smoothstep(-6.,10.,aft)*exp(-range*.0028)*power;
  float lane=across/spread;
  float screw=bell((lane-.55)/.35)+.59*bell(lane/.85);
  float rim=bell((across-16.-.173*range)/(4.+.022*range));
  float kelvin=bell((across-19.-.35*range)/(3.+.018*range));
  float trail=wash*(screw+rim*.82+kelvin*.35);
  foam+=trail*(.66+.56*bell(range/82.)+.68*foamNoise);
  churn+=wash*(1.23*bell(lane*.88)+.43*rim+.27*kelvin);
  float edgeTrail=abs(p.z)-.30*(156.-p.x);
  float ripple=pow(max(0.,cos(.77*edgeTrail+.28*a+time*.28)),5.);
  foam+=.33*power*ripple*bell(edgeTrail/13.)*smoothstep(0.,80.,155.-p.x)*exp(-abs(p.x)*.004);
`
