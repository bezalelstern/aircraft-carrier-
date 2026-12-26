const g=c.levels[0].geometry.attributes
const boot=[[],[]]
for(let i=0;i<g.position.count;i++){
 const x=g.position.getX(i),y=g.position.getY(i),z=g.position.getZ(i)
 if(y>.169 || g.gear.getX(i)>.5)continue
 const weights=[]
 for(let j=0;j<4;j++)if(g.share.getComponent(i,j)>0)weights.push([g.joint.getComponent(i,j)*12,g.share.getComponent(i,j)])
 boot[x>0?0:1].push({x,y,z,weights})
}
function soles(b){
 const mat=c.rig.out
 return boot.map(points=>{
 let h=1
 for(const {x,y,z,weights} of points){
  let v=0
  for(const [k,w] of weights)v+=w*(x*mat[k+4]+y*mat[k+5]+z*mat[k+6]+mat[k+7])
  h=Math.min(v,h)
 }
 return Math.round(h*b.tall*10000)/10
 })
}
function scan(clip,seed){
 c.clear()
 const body=c.add({seed}), data=[], path=clip==='walk'||clip==='jog'
 const route=path?planWalk(c.rig,{from:{x:0,z:0,heading:0},to:{x:0,z:8,heading:0},gait:clip,size:body,before:{clip:'wait',time:0},after:{clip:'wait',time:0}}):null
 const duration=path?route.T:(c.info.clips[clip].frames-1)/30
 for(let i=0;i<=Math.floor(duration*60);i++){
 let t=i/60
 if(path)route.pose(body,t,0,0)
 else{body.clip=clip;body.time=t}
 c.rig.solve(0,body)
 data.push(soles(body))
 }
 return data
}
return Object.fromEntries(['wait','idle','arms','kneel','brace','launch','launchR','come','walk','jog'].map(k=>[k,[101,301,501].map(s=>scan(k,s))]))
