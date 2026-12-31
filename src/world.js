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
// The new hill trials use independent survey lines and vertical profiles.
const trials={
  flint:[s=>14*Math.sin(.048*s)+6*Math.cos(.107*s)-6, s=>.043*s+2.6*Math.sin(.061*s)],
  cedar:[s=>19*Math.sin(.034*s)-5*Math.sin(.116*s), s=>.00051*(s-210)**2+2.1*Math.cos(.075*s)],
  cape:[s=>16*Math.cos(.041*s)-16+4*Math.sin(.141*s), s=>13+6*Math.sin(.027*s)-2*Math.sin(.081*s)],
  kiln:[s=>21*Math.sin(.031*s)+5.1*Math.sin(.116*s), s=>25-.061*s-1.7*Math.sin(.091*s)],
  summit:[s=>12*Math.sin(.066*s)-8*Math.sin(.047*s), s=>.112*s+2.2*Math.cos(.088*s)],
  ebb:[s=>18*Math.sin(.037*s)+5.3*Math.cos(.122*s)-5, s=>4.25+1.9*Math.cos(.057*s)+.76*Math.sin(.123*s)]
}
const survey=trials[trail.id]
export const road=survey?survey[0]:forest?s=>17*Math.sin(.039*s)-7*Math.sin(.092*s)+.8*Math.sin(.165*s)
  :coast?s=>13*Math.sin(.051*s)-16*Math.sin(.025*s)+4.2*Math.sin(.129*s)
  :s=>8*(1-Math.cos(s*.075))+19*(1-Math.cos(s*.028))-23*(1-Math.cos(s*.015))+4*Math.sin(s*.119)
export const slope=s=>(road(s+.1)-road(s-.1))*5
export const dir=s=>Math.atan(slope(s))
export const offset=(x,s)=>(x-road(s))/Math.hypot(1,slope(s))
export const base=survey?s=>survey[1](clamp(s,-40,490)):forest?s=>.072*clamp(s,-35,470)-2.1*Math.sin(.083*s)+1.5*Math.sin(.043*s)
  :coast?s=>9.6-3.7*Math.sin(.046*s)+3.1*Math.sin(.022*s)-.47*Math.sin(.149*s)
  :s=>-2.4*Math.sin(s*.066)-3.7*Math.sin(s*.024)+.38*Math.sin(s*.173)
export const checkpoints=trail.gates
