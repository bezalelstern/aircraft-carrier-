// Names the parts of a picture, for the benchmark. It times each part on the graphics card.
// Outside the benchmark nobody listens and a mark costs nothing.
let listener=null
export const listen=f=>{listener=f}
export const mark=name=>listener?.(name)
