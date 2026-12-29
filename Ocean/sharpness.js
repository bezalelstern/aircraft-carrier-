// Match the screen's pixel density as far as the device can keep up. Starts
// moderate, then moves in small steps after each block of measured frames.
export const FLOOR=.7
const BASE=1000/60
export function sharpness(density,apply,start=Math.min(density,1.5)){
 let top=Math.min(density,2),floor=FLOOR
 let ratio=Math.min(start,top),ceiling=top,sum=0,squares=0,n=0,rest=20,pinned=false
 // pace: milliseconds from one picture to the next that the browser allows. from: the ratio
 // before the first step down. good: blocks without trouble below the ceiling.
 let pace=BASE,from=null,good=0,patience=30,tried=false
 const count=()=>{sum=squares=n=0}
 const set=r=>{ratio=r;count();rest=20;apply(r)}
 const forget=()=>{pace=BASE;from=null;good=0;patience=30;tried=false}
 apply(ratio)
 return {
  get ratio(){return ratio},
  // Lowest and highest ratio. With equal limits the ratio stays fixed.
  limits(low,high){
   if(pinned)return
   forget();top=ceiling=Math.min(density,high);floor=Math.min(low,top)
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
   sum+=ms;squares+=ms*ms;if(++n<40)return
   const mean=sum/n,even=Math.sqrt(Math.max(0,squares/n-mean*mean))<2;count()
   // The phone allows 60 pictures again.
   if(pace>BASE&&mean<25){forget();ceiling=top}
   const held=pace>BASE
   if(mean>(held?42:27)){
    good=0
    if(tried){tried=false;patience*=2}
    if(ratio>floor){
     from??=ratio
     // Do not climb back soon to a ratio that was too slow.
     ceiling=ratio*.97
     set(Math.max(floor,ratio*Math.min(.9,Math.max(.6,Math.sqrt((held?30:20)/mean)))))
    }else if(!held&&from&&even&&Math.abs(mean-2*BASE)<1.5){
     // Exactly 30 pictures a second, even with the fewest pixels: a phone that saves power
     // holds them back. Fewer pixels do not help, so take the sharp picture again.
     pace=2*BASE;ceiling=from;set(from);from=null
    }
   }else if(mean<(held?35.5:18)){
    if(ratio*1.12<=ceiling){good=0;set(ratio*1.12)}
    // What was too slow in a storm may be fine later. Try again, after a longer wait if it was too slow again.
    else if(ceiling<top&&++good>=patience){good=0;tried=true;ceiling=Math.min(top,Math.max(ceiling,ratio*1.121))}
   }
  }
 }
}
