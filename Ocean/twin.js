import {BufferAttribute,Matrix4,Vector3} from 'three'
// The F/A-18F model has an inner pylon on the port wing only. This adds its mirror image, with the
// same paint, to a mesh that holds the port one. Metres in the aircraft's axes: x ahead, y up, z to
// starboard. The box holds that pylon and nothing else that is a closed part of its own.
//
// It also takes out the plain stubs that stand for sway braces under every pylon: closed bars, 7 cm
// long and 26 cm wide. The fittings in Stores/ take their place.
const stub=b=>b[3]-b[0]>.05&&b[3]-b[0]<.09&&b[4]-b[1]<.07&&b[5]-b[2]>.23&&b[5]-b[2]<.29&&b[1]>1.35&&b[4]<1.85&&Math.abs(b[2]+b[5])>4
const LOW=new Vector3(-1.10,1.44,-2.47),HIGH=new Vector3(2.40,2.25,-2.05)
export function twin(geometry,base){
 const at=geometry.attributes.position,index=geometry.index,n=at.count,p=new Vector3(),inside=new Uint8Array(n),same=new Map(),parent=[]
 const root=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i}
 // Corners at the same place count as one, so that a part is found across its seams.
 const first=new Int32Array(n)
 for(let i=0;i<n;i++){
  p.fromBufferAttribute(at,i).applyMatrix4(base)
  inside[i]=p.x>LOW.x&&p.x<HIGH.x&&p.y>LOW.y&&p.y<HIGH.y&&p.z>LOW.z&&p.z<HIGH.z?1:0
  const key=`${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}`
  if(!same.has(key)){same.set(key,parent.length);parent.push(parent.length)}
  first[i]=same.get(key)
 }
 if(!inside.includes(1)||!index)return 0
 const outside=new Set()
 for(let i=0;i<index.count;i+=3){
  const [a,b,c]=[index.getX(i),index.getX(i+1),index.getX(i+2)]
  parent[root(first[b])]=root(first[a]);parent[root(first[c])]=root(first[a])
 }
 for(let i=0;i<index.count;i++)if(!inside[index.getX(i)])outside.add(root(first[index.getX(i)]))
 const boxes=new Map()
 for(let i=0;i<n;i++){
  const r=root(first[i]);let b=boxes.get(r);if(!b)boxes.set(r,b=[1e9,1e9,1e9,-1e9,-1e9,-1e9])
  p.fromBufferAttribute(at,i).applyMatrix4(base)
  b[0]=Math.min(b[0],p.x);b[1]=Math.min(b[1],p.y);b[2]=Math.min(b[2],p.z);b[3]=Math.max(b[3],p.x);b[4]=Math.max(b[4],p.y);b[5]=Math.max(b[5],p.z)
 }
 const drop=new Set([...boxes].filter(([,b])=>stub(b)).map(([r])=>r)),kept=[]
 for(let i=0;i<index.count;i+=3)if(!drop.has(root(first[index.getX(i)])))kept.push(index.getX(i),index.getX(i+1),index.getX(i+2))
 const fresh=new Map(),faces=[]
 const copy=i=>{if(!fresh.has(i))fresh.set(i,n+fresh.size);return fresh.get(i)}
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i)
  if(outside.has(root(first[a]))||drop.has(root(first[a])))continue
  faces.push(copy(a),copy(index.getX(i+2)),copy(index.getX(i+1)))
 }
 if(!faces.length&&!drop.size)return 0
 const flip=base.clone().invert().multiply(new Matrix4().makeScale(1,1,-1)).multiply(base),turn=flip.clone().setPosition(0,0,0)
 for(const key in geometry.attributes){
  const old=geometry.attributes[key],size=old.itemSize,v=new Float32Array((n+fresh.size)*size)
  for(let i=0;i<n;i++)for(let k=0;k<size;k++)v[i*size+k]=old.getComponent(i,k)
  for(const [i,j] of fresh){
   if(key==='position')p.fromBufferAttribute(old,i).applyMatrix4(flip).toArray(v,j*3)
   else if(key==='normal')p.fromBufferAttribute(old,i).transformDirection(turn).toArray(v,j*3)
   else for(let k=0;k<size;k++)v[j*size+k]=v[i*size+k]
  }
  geometry.setAttribute(key,new BufferAttribute(v,size))
 }
 geometry.setIndex(kept.concat(faces))
 return {added:faces.length/3,dropped:drop.size}
}
