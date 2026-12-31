import {trail} from './catalog.js'
import {smooth,noise} from './world.js'

// Boulder Run stations, half-length along the trail, tighter shoulder and
// optional step on that shoulder. Leave the stream's other bank accessible.
export const narrows=trail.id==='ford'?[
  [54,16,-1,.45],[148,11,1,0],[357,13,1,.55],[517,19,-1,0],
  [723,16,1,.63],[966,21,-1,.49],[1145,12,1,0],[1599,13,-1,.59],
  [1774,10,1,0],[1909,18,-1,.68],[2018,14,1,0],[2286,17,1,.47]
]:[]
const zones=[]
for(const [s,span] of narrows){
  for(let k=s-span;k<=s+span;k++)zones[k]={s,span}
}
export function narrowing(s){
  const z=zones[Math.floor(s)]
  return z?1-smooth(.28*z.span,z.span,Math.abs(z.s-s)):0
}

// A tyre must be able to take the lip and the belly has to clear the crown.
// These limits describe the fitted tyres and chassis in the game, in metres.
export function stepLimit(v){
  const {clearance,bite}=v.setup
  if(v.setup.reduction<=1)return 0
  return Math.min(2*clearance,(.64*v.radius+.8*clearance)*Math.sqrt(bite))
}
export const approachSpeed=3.33

// One eroded dome shared by the rendered mesh and four contact patches.
// The long face lifts the axle gradually. Shoulders drop away more sharply.
// x runs across the trail, s runs forward. Heights are relative to the bed.
export function rockLift(o,x,s){
  const dx=x-o.x,ds=s-o.s
  const u=(dx*o.cos-ds*o.sin)/o.r,v=(dx*o.sin+ds*o.cos)/o.length
  if(Math.abs(u)>=1||Math.abs(v)>=1)return 0
  const grain=noise(.96*x,1.38*s)
  const edge=Math.hypot(u*u,v*v)+.06*grain+.035*u*v
  const face=1-smooth(.1,.99,edge+.16*v*v)
  return o.step*face*(.96+.07*grain-.045*u+.024*noise(4*x,4*s))
}

// Roll the circumference up to the ledge before the hub is directly above
// it. The height lost at the two outer probes is the tyre's circular sagitta.
export function wheelLift(o,x,s,a,b,radius){
  const ds=b*radius*.6,dx=a*radius*.6
  const mid=rockLift(o,x,s),fore=rockLift(o,x+dx,s+ds),aft=rockLift(o,x-dx,s-ds)
  return Math.max(mid,Math.max(fore,aft)-.2*radius)
}
