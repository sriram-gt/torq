import {clamp} from './world.js'
import {vehicle} from './catalog.js'

// Front fairlead offset in metres from the yaw pivot. The line can only pull.
export const nose=2.565
export function cableSpan(c,tree){
  const a=Math.sin(c.angle),b=Math.cos(c.angle)
  const dx=tree.x-c.x,ds=tree.s-c.s
  const side=dx*b-ds*a,forward=dx*a+ds*b-nose
  const rise=tree.y-c.y-vehicle.fairlead
  return {side,forward,rise,distance:Math.hypot(side,forward,rise)}
}
export function anchors(c){
  if(!vehicle.fairlead)return []
  const choices=[]
  for(const tree of c.obstacles){
    if(!tree.anchor)continue
    const {distance,forward,side}=cableSpan(c,tree)
    if(distance<2||distance>42||forward<.14*distance)continue
    // Prefer a straight pull. Avoid routing the rope through another trunk or boulder.
    const a=Math.sin(c.angle),b=Math.cos(c.angle)
    const dx=tree.x-c.x-nose*a,ds=tree.s-c.s-nose*b
    if(c.obstacles.some(o=>{
      if(o===tree)return false
      const u=tree.x-o.x,v=tree.s-o.s,t=clamp((u*dx+v*ds)/(dx*dx+ds*ds))
      return Math.hypot(u-dx*t,v-ds*t)<o.r
    }))continue
    choices.push({tree,distance,score:distance+Math.abs(side)*1.7})
  }
  return choices.sort((a,b)=>a.score-b.score)
}
export function attach(c,index=0){
  if(Math.abs(c.speed)>1.5||c.finished)return false
  const list=anchors(c)
  if(!list.length)return false
  const choice=list[index%list.length]
  c.line={tree:choice.tree,length:choice.distance,load:0}
  return true
}
export function winchForce(c,reel,dt){
  const line=c.line
  if(!line)return
  const {distance,forward,side,rise}=cableSpan(c,line.tree)
  if(distance<1.65||distance>44||forward<0||c.finished){c.line=null;return}
  if(reel){
    c.running=true
    line.length=Math.max(1.6,distance-.65,line.length-1.95*dt)
  }else line.length=distance
  const closing=(forward*c.speed+side*(c.slide+nose*c.yaw)+rise*c.vertical)/distance
  line.load=reel?clamp((distance-line.length)*52000-5100*closing,0,34000):0
  const f=line.load/distance
  return {forward:f*forward,side:f*side,up:f*rise}
}
