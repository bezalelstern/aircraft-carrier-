// Keep the C01 maps and lighting. Bind coordinates follow the posed hand.
export function flightSuit(root) {
  const body = root.getObjectByName('PilotBody')
  if (!body?.geometry.attributes.seatedRest) return () => {}
  const original = body.material
  const suit = original.clone()
  suit.name = 'Front seat flight suit'
  suit.customProgramCacheKey = () => original.customProgramCacheKey() + '-front-suit'
  suit.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `
      float sx = abs(vRest.x), sy = vRest.y, sz = vRest.z;
      float along = sx + .39*sz;
      float pleat = 176.*along + 2.*sin(61.*sy);
      float clothFold = sin(pleat) * (1.-smoothstep(.6,2.5,fwidth(pleat)));
      float knee = max(abs(sx-.116)-.065,abs(sy-.615)-.105);
      float aaSuit = max(.0004,fwidth(knee));
      float edgeSuit = 1.-smoothstep(.001,.001+aaSuit,abs(knee));
      float grainSuit = texture2D(weaveMap,vec2(sz+sx*.6,sy-sx*.45)*15.).b-.5;
      float joint = sz + .004*sin(88.*sx);
      float jointWidth = max(.00035,fwidth(joint));
      float crease = min(abs(joint-.285),abs(joint-.318));
      float piping = 1.-smoothstep(.0006,.0006+jointWidth,abs(joint-.268));
      if (vFinish < 1.5 && sy>.22 && sy<.92 && sx<.24) {
        vec3 twill = vec3(.083,.104,.057) * (.74 + .52*surf.r + .37*grainSuit);
        twill *= 1.-.23*(1.-smoothstep(-aaSuit,aaSuit,knee))-.49*edgeSuit;
        float topstitch = 1.-smoothstep(.00045,.00045+aaSuit,abs(knee+.004));
        twill += vec3(.085,.081,.052)*topstitch*step(.32,fract((sy+sx)*160.));
        diffuseColor.rgb = mix(diffuseColor.rgb,twill,.82);
      }
      if (sx>.24 && vFinish<1.5) {
        float hand = smoothstep(.368,.403,sx)*smoothstep(.182,.225,sz);
        vec3 sage = vec3(.102,.126,.073) * (.78+.52*surf.r+.15*clothFold+.4*grainSuit);
        vec3 hide = vec3(.042,.038,.032)*(.56+.69*surf.r+.43*grainSuit);
        float pad = smoothstep(.219,.232,sz)*(1.-smoothstep(.265,.269,joint));
        hide = mix(hide,vec3(.082,.092,.061)*(.76+.4*surf.r+.38*grainSuit),pad);
        hide *= .44+.56*smoothstep(.0004,.003+jointWidth,crease);
        hide += vec3(.094,.084,.052)*piping*step(.28,fract((sx+sy)*190.));
        diffuseColor.rgb = mix(mix(diffuseColor.rgb,sage,.79),hide,hand);
        roughnessFactor = mix(.92,.57+.19*pad+.18*grainSuit,hand);
      }
      if (vFinish>=5.5 && vFinish<7.5) {
        diffuseColor.rgb = vec3(.046,.049,.036)*(.84+.38*grainSuit);
        if (vFinish>6.5) diffuseColor.rgb *= .42;
      }
      #include <lights_physical_fragment>`)
  }
  return (inside) => { body.material = inside ? suit : original }
}
