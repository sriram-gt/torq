// Seeded trail coordinates shared by the physics, GPU mesh and map.
import {trail,forest,coast} from './catalog.js'
export const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
export const mix=(a,b,t)=>a+(b-a)*t
export function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296}
function hash(a,b){
  let k=Math.imul(a,374761393)+Math.imul(b,668265263)|0
  k=Math.imul(k^k>>>13,1274126177)
  return ((k^k>>>16)>>>0)/2147483648-1
}
export function noise(x,y){
  let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  u=u*u*(3-2*u);v=v*v*(3-2*v)
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
export const road=trail.path?.road??(forest?s=>17*Math.sin(.039*s)-7*Math.sin(.092*s)+.8*Math.sin(.165*s)
  :coast?s=>13*Math.sin(.051*s)-16*Math.sin(.025*s)+4.2*Math.sin(.129*s)
  :s=>8*(1-Math.cos(s*.075))+19*(1-Math.cos(s*.028))-23*(1-Math.cos(s*.015))+4*Math.sin(s*.119))
export const slope=s=>(road(s+.1)-road(s-.1))*5
export const dir=s=>Math.atan(slope(s))
export const offset=(x,s)=>(x-road(s))/Math.hypot(1,slope(s))
export const base=trail.path?.base??(forest?s=>.072*clamp(s,-35,470)-2.1*Math.sin(.083*s)+1.5*Math.sin(.043*s)
  :coast?s=>9.6-3.7*Math.sin(.046*s)+3.1*Math.sin(.022*s)-.47*Math.sin(.149*s)
  :s=>-2.4*Math.sin(s*.066)-3.7*Math.sin(s*.024)+.38*Math.sin(s*.173))
export const checkpoints=trail.gates
export const finish=checkpoints.at(-1)
export const end=trail.km?finish+100:480
