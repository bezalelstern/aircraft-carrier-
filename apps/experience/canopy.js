import * as T from 'three'

// Use the aircraft glass itself. The side reflection is an approximation
// from the existing instrument texture. No second camera or render target.
export function canopy(root, screens) {
  const panes = ['CanopyGlass', 'Windshield']
    .map((name) => root.getObjectByName('F18F_' + name))
    .filter((o) => o?.isMesh)
  const stock = panes.map((o) => o.material)
  const light = new T.Vector3()
  const glass = new T.ShaderMaterial({
    name: 'Front seat glazing',
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { lightState: { value: light }, panelMap: { value: screens } },
    vertexShader: `
      varying vec3 ray, surface, localPoint;
      void main(){
        vec4 eye = modelViewMatrix*vec4(position,1.);
        ray = eye.xyz;
        surface = normalMatrix*normal;
        localPoint = position;
        gl_Position = projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec3 ray, surface, localPoint;
      uniform sampler2D panelMap;
      uniform vec3 lightState;
      void main(){
        vec3 v = normalize(ray), n = normalize(surface);
        vec3 bounce = reflect(v,n)*mat3(viewMatrix);
        float rim = pow(1.-clamp(abs(dot(v,n)),0.,1.),2.);
        float side = smoothstep(.125,.34,abs(localPoint.z));
        float sky = smoothstep(-.12,.42,bounce.y);
        float day = (1.-lightState.x)*(1.-.55*lightState.y);
        vec3 tint = mix(vec3(.064,.096,.11),vec3(.39,.55,.66),sky);
        tint *= .024+day+.78*lightState.z;
        // Fade the edge of one display before sampling the atlas.
        vec2 uv = vec2(abs(ray.x),ray.y)/max(.1,length(ray)) * vec2(3.,-3.) + vec2(-1.22,.26);
        float mask = 1.-smoothstep(.34,.49,max(abs(uv.x-.5),abs(uv.y-.5)));
        vec3 glow = texture2D(panelMap,clamp(uv,.01,.99)*.5+vec2(0.,.5)).rgb;
        tint += glow*mask*side*(.14+.43*lightState.x);
        gl_FragColor = vec4(tint,.012+side*(.042+.085*rim+.032*mask));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  return {
    show(inside) {
      panes.forEach((o, i) => { o.material = inside ? glass : stock[i] })
    },
    update(sky) {
      light.set(Math.min(1, sky.night + .5 * sky.dusk), sky.storm ?? 0, sky.flash ?? 0)
    },
  }
}
