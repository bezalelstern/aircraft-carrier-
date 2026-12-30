// Match the screen's pixel density as far as the device can keep up. Starts
// moderate, then moves in small steps after each block of measured frames.
export const FLOOR=.7
export function sharpness(density,apply,start=Math.min(density,1.5)){
 let top=Math.min(density,2),floor=FLOOR
 let ratio=Math.min(start,top),ceiling=top,sum=0,n=0,rest=20,pinned=false
 const set=r=>{ratio=r;sum=n=0;rest=20;apply(r)}
 apply(ratio)
 return {
  get ratio(){return ratio},
  // Lowest and highest ratio. With equal limits the ratio stays fixed.
  limits(low,high){
   if(pinned)return
   top=ceiling=Math.min(density,high);floor=Math.min(low,top)
   set(low===high?top:Math.min(top,Math.max(floor,Math.min(density,1.5))))
  },
  // The benchmark draws at one ratio, whatever the screen and the speed.
  pin(r){pinned=true;set(r)},
  // Back to the screen after a pinned run.
  free(r){pinned=false;set(r)},
  frame(ms){
   if(pinned)return
   // Skip the frames after a change, and pauses such as a hidden tab.
   if(rest>0){rest--;return}
   if(!(ms>0)||ms>400)return
   sum+=ms;if(++n<40)return
   const mean=sum/n;sum=n=0
   if(mean>27&&ratio>floor){
    // Never climb back to a ratio that was too slow.
    ceiling=ratio*.97
    set(Math.max(floor,ratio*Math.min(.9,Math.max(.6,Math.sqrt(20/mean)))))
   }else if(mean<18&&ratio*1.12<=ceiling)set(ratio*1.12)
  }
 }
}
