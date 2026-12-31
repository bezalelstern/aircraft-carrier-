// Measures of the optical landing aid (IFLOLS) and what an eye sees in it. No scene here, so
// that the table of lamps, the viewer and the tests share them. Ship coordinates in metres.
// Twelve cells, 1.7 degrees and ten datum lamps come from a Navy training manual (P-1211).
// Sizes and the number of wave-off lamps are estimates. See Docs/Ford-Lights.md.
export const X=158.5,      // face of the lens, it looks aft
 MID=19.295,Z=-41.8,       // middle of the lens
 FLOOR=17.335,             // platform
 CELLS=12,CELL=.17,HALF=CELLS*CELL/2,WIDE=.19, // height of a cell, half height and half width of the glass
 RED=2,                    // red cells at the bottom, as in the viewer since E04
 PATH=3.5,SPREAD=1.7,      // glide path and height of the beam in degrees
 SIDE=20,                  // the beam reaches this far to each side of the landing line
 LINE=9.09                 // the landing line, degrees to port of the ship's

const column=[.25,.45,.65],both=[1,-1]
export const lamps={
 lens_datum:both.flatMap(s=>Array.from({length:10},(_,i)=>[X+.06,MID,Z+s*(.60+i*.235)])),
 lens_ball:[[X,MID,Z]],
 // Beside the lens above and below the row of datum lamps, and three more further out.
 lens_waveoff:both.flatMap(s=>[...column,...column.map(y=>-y)].map(y=>[X+.06,MID+y,Z+s*.44]).concat(column.map(y=>[X+.06,MID+y,Z+s*.66]))),
 lens_cut:[-.33,-.11,.11,.33].map(z=>[X+.06,MID+HALF+.27,Z+z])
}
// Which height of the lens an eye at this place sees lit: -1 the lowest cell, 1 the highest.
// Null outside the beam. The place is given as if the ship lay still: gyros hold the beam against
// roll, pitch and heave, so that the path it marks stays put over the sea. The flight model
// follows the same still path. See levelEye below.
export function ballFrom([x,y,z]){
 const back=X-x,side=z-Z,flat=Math.hypot(back,side),D=180/Math.PI
 if(back<=0)return null
 const up=Math.atan2(y-MID,flat)*D,turn=Math.atan2(side,back)*D
 const v=(up-PATH)/(SPREAD/2)
 return Math.abs(v)>1||Math.abs(turn-LINE)>SIDE?null:v
}
// The same in GLSL. levelEye: the camera as the lens has it, without roll, pitch and heave of the ship.
// World height zero is the still water line. From 120 m on the path stays put over the sea. Closer
// in, the light can only come from where the lens is, so there the heave counts.
// ballSeen, x: height in the lens, y: how much of the beam reaches this eye.
export const GLSL=`vec3 levelEye(mat4 ship,vec3 eye){
 vec3 lens=vec3(${X.toFixed(3)},${MID.toFixed(3)},${Z.toFixed(3)}),to=eye-(ship*vec4(lens,1.)).xyz;
 vec2 ahead=normalize((ship*vec4(1.,0.,0.,0.)).xz);
 float still=smoothstep(20.,120.,length(to.xz));
 return vec3(lens.x+dot(to.xz,ahead),mix(lens.y+to.y,eye.y,still),lens.z+dot(to.xz,vec2(-ahead.y,ahead.x)));
}
vec2 ballSeen(vec3 eye){
 vec2 flat_=vec2(${X.toFixed(3)}-eye.x,eye.z+${(-Z).toFixed(3)});
 float up=degrees(atan(eye.y-${MID.toFixed(3)},length(flat_))),turn=degrees(atan(flat_.y,flat_.x));
 float v=(up-${PATH.toFixed(2)})/${(SPREAD/2).toFixed(3)};
 return vec2(clamp(v,-1.2,1.2),step(0.,flat_.x)*(1.-smoothstep(1.,1.14,abs(v)))*(1.-smoothstep(${(SIDE-2).toFixed(1)},${(SIDE+2).toFixed(1)},abs(turn-${LINE.toFixed(2)}))));
}`
