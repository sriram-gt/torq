import {clamp,offset} from './world.js'
import {vehicle} from './catalog.js'

// Front fairlead offset in metres from the yaw pivot. The line can only pull.
export const nose=vehicle.nose??2.565
export function cableSpan(c,tree){
  const a=Math.sin(c.angle),b=Math.cos(c.angle)
  const dx=tree.x-c.x,ds=tree.s-c.s
  const side=dx*b-ds*a,forward=dx*a+ds*b-nose
  const rise=tree.y-c.y-vehicle.fairlead
  return {side,forward,rise,distance:Math.hypot(side,forward,rise)}
}
export function anchors(c){
  if(!vehicle.fairlead)return []
  const choices=[],bank=offset(c.x,c.s)
  const outside=Math.abs(bank)>2.1
  for(const tree of c.obstacles){
    if(!tree.anchor)continue
    if(Math.abs(tree.s-c.s)>42+nose||Math.abs(tree.x-c.x)>42+nose)continue
    const {distance,forward,side}=cableSpan(c,tree)
    // Permit a wider approach to an opposite bank on a hairpin, provided
    // the cable still exits in front of the bumper.
    const across=outside&&offset(tree.x,tree.s)*bank<0
    if(distance<2||distance>42||forward<(across?.05:.14)*distance)continue
    // Prefer a straight pull. Avoid routing the rope through another trunk or boulder.
    const a=Math.sin(c.angle),b=Math.cos(c.angle)
    const dx=tree.x-c.x-nose*a,ds=tree.s-c.s-nose*b
    if(c.obstacles.some(o=>{
      if(o===tree||Math.abs(tree.s-o.s)>distance+o.r)return false
      const u=tree.x-o.x,v=tree.s-o.s,t=clamp((u*dx+v*ds)/(dx*dx+ds*ds))
      return Math.hypot(u-dx*t,v-ds*t)<o.r
    }))continue
    // Rank the actual cable path. An opposite-bank anchor usually brings
    // a bogged vehicle back onto the road before the hook reaches the tree.
    let score=distance+Math.abs(side)*1.7
    if(outside){
      let best=Math.abs(bank)
      for(let i=1;i<=8;i++){
        const t=i/10
        best=Math.min(best,Math.abs(offset(c.x+(tree.x-c.x)*t,c.s+(tree.s-c.s)*t)))
      }
      score=best*10+distance*.44+Math.abs(side/distance)*8+(across?0:19)
    }
    choices.push({tree,distance,score})
  }
  return choices.sort((a,b)=>a.score-b.score)
}
export function attach(c,index=0){
  if(Math.abs(c.speed)>1.5||c.finished)return false
  const list=anchors(c)
  if(!list.length)return false
  const choice=list[index%list.length]
  c.recoveryBrake=0
  c.line={tree:choice.tree,length:choice.distance,load:0,rate:0,wound:0,returning:Math.abs(offset(c.x,c.s))>2.1}
  return true
}
export function winchForce(c,reel,dt){
  const line=c.line
  if(!line)return
  const {distance,forward,side,rise}=cableSpan(c,line.tree)
  if(distance<1.65||distance>44||forward<0||c.finished){c.line=null;return}
  if(line.returning&&Math.abs(offset(c.x,c.s))<1.15){
    c.recoveryBrake=1.8
    c.line=null
    return
  }
  // A braked drum holds the paid-out length when the switch is released.
  // The motor slows as line tension approaches its rated pulling force.
  const capacity=Math.min(34000,(vehicle.body+220)*17.5)
  if(reel){
    c.running=true
    line.rate+=(1.78*(1-.93*line.load/capacity)-line.rate)*(1-Math.exp(-14*dt))
    const length=Math.max(1.6,distance-.68,line.length-line.rate*dt)
    line.wound+=Math.max(0,line.length-length)
    line.length=length
  }else{
    if(line.rate)line.length=Math.max(distance+.016,line.length)
    line.rate=0
  }
  const closing=(forward*c.speed+side*(c.slide+nose*c.yaw)+rise*c.vertical)/distance
  const extension=distance-line.length
  line.load=extension>0?clamp(extension*capacity/.62-5100*closing,0,capacity):0
  const f=line.load/distance
  return {forward:f*forward,side:f*side,up:f*rise}
}
