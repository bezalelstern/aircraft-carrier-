// Swell grows before a cloud bank covers the sun. Only the light responds
// to this curve; the sea, rain and wind still use the original weather.
export function daylightCover(weather){
 const t=Math.max(0,Math.min(1,(weather-.12)/.82))
 return .2*weather+.8*t*t*(3-2*t)
}
export const daySun=cover=>3.55-3.15*cover
export const dayFill=cover=>1.07+.58*cover
