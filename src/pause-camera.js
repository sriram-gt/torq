import {MathUtils,Quaternion,Vector3} from 'three'
import {ground} from './surfaces.js'
import {depthAt} from './expedition.js'

// Torq uses metres, +Y up, and trail distance s = -Z. Freeze the driving
// camera once and evaluate the same path in either direction, even if Esc
// interrupts the move. The follow springs and the player's look stay intact.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const {lerp,clamp}=MathUtils
export function pauseShot(camera,body,car,vehicle,obstacles,mode){
  body.updateWorldMatrix(true,false)
  const center=new Vector3(0,vehicle.roof*.52,(vehicle.back-vehicle.front)*.5).applyMatrix4(body.matrixWorld)
  const half=vehicle.track+vehicle.setup.section/2000+.09
  const corners=[]
  for(const x of [-half,half])for(const y of [0,vehicle.roof+.12])for(const z of [-vehicle.nose,vehicle.back+.12]){
    corners.push(new Vector3(x,y,z).applyMatrix4(body.matrixWorld))
  }
  const start=camera.position.clone(),rotation=camera.quaternion.clone()
  const offset=start.clone().sub(center),radius=Math.hypot(offset.x,offset.z)
  const yaw=Math.atan2(offset.x,-offset.z)
  const inside=[2,4,6].includes(mode)||radius<vehicle.front+.4
  const length=vehicle.front+vehicle.back
  const distance=Math.max(4,length*1.51)
  const near=[]
  for(const o of obstacles){
    const x=o.x-center.x,s=o.s+center.z
    if(Math.abs(x)>16+o.r||Math.abs(s)>16+o.r)continue
    const top=o.top??(ground(o.x,o.s)+(o.anchor?6:Math.max(.6,o.r*1.65)))
    near.push({x,s,r:o.r+.34,top:top-center.y})
  }

  // Solve the sightline, including the water surface and rock steps, at
  // several front angles. A wall to one side favours the opposite shoulder.
  function clearance(angle,d){
    const a=Math.sin(angle),b=Math.cos(angle)
    let height=.12*d
    for(let i=1;i<=14;i++){
      const t=i/14,x=center.x+d*t*a,s=-center.z+d*t*b
      const floor=ground(x,s)
      height=Math.max(height,(floor+depthAt(x,s,floor)+.38-center.y)/t)
    }
    for(const o of near){
      const along=o.x*a+o.s*b,side=o.x*b-o.s*a
      if(along<=0||along>d+o.r||Math.abs(side)>=o.r||o.top<0)continue
      const edge=along-Math.sqrt(o.r**2-side**2)
      if(edge<d)height=Math.max(height,(o.top+.23)*d/Math.max(1.2,edge))
    }
    return height
  }
  let best
  for(const turn of [-.59,.59,-.33,.33,-.83,.83,0]){
    for(const d of [distance,distance*.79]){
      const angle=car.angle+turn,delta=wrap(angle-yaw),rise=clearance(angle,d)
      const score=rise/d+Math.abs(Math.abs(turn)-.59)*.35+(d<distance?.13:0)+(inside?0:Math.abs(delta)*.06)
      if(!best||score<best.score)best={angle,delta,d,rise,score}
    }
  }
  const {angle,delta,d,rise}=best
  let arc=0
  if(!inside){
    for(let i=1;i<20;i++){
      const t=i/20
      const lift=clearance(yaw+delta*t,lerp(radius,d,t))-lerp(offset.y,rise,t)
      arc=Math.max(arc,lift/(4*t*(1-t)))
    }
  }
  // A continuous orbit through a windscreen or a cliff isn't possible.
  // In these cases blend the actual last frame into a shorter dolly.
  const dissolve=inside||arc>distance*.85
  const duration=dissolve?.84:.65+.23*Math.abs(delta)
  const zero=new Quaternion(),adjust=new Quaternion()
  const natural=camera.clone()
  natural.lookAt(center)
  const initial=natural.quaternion.invert().multiply(rotation)
  const relative=new Vector3(),inverse=new Quaternion()
  let fov=camera.fov,finalFov,shiftX,shiftY

  function pose(t){
    const angleNow=dissolve?angle:yaw+delta*t
    const r=dissolve?d*(1.16-.16*t):lerp(radius,d,t)
    const h=dissolve?rise+.55*(1-t):lerp(offset.y,rise,t)+4*t*(1-t)*arc
    camera.position.set(r*Math.sin(angleNow),h,-r*Math.cos(angleNow)).add(center)
    camera.lookAt(center)
    if(!dissolve)camera.quaternion.multiply(adjust.slerpQuaternions(initial,zero,t))
  }

  // Fit the eight corners in the clear portion of the screen. Lens shift
  // keeps the horizon level without angling the car away from the viewer.
  function fit(left,bottom,startFov=fov){
    fov=startFov
    pose(1)
    inverse.copy(camera.quaternion).invert()
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
    for(const corner of corners){
      relative.copy(corner).sub(camera.position).applyQuaternion(inverse)
      const x=-relative.x/relative.z/camera.aspect,y=-relative.y/relative.z
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
    }
    const tan=Math.max(.206,(x1-x0)/(1.52*(1-left)),(y1-y0)/(1.36*(1-bottom)))
    finalFov=2*MathUtils.radToDeg(Math.atan(tan))
    shiftX=left-(x0+x1)/(2*tan)
    shiftY=bottom-(y0+y1)/(2*tan)
  }
  function restore(){
    camera.position.copy(start)
    camera.quaternion.copy(rotation)
    camera.fov=fov
    camera.clearViewOffset()
    camera.updateMatrixWorld()
  }
  function draw(progress){
    const t=MathUtils.smoothstep(progress,0,1)
    pose(t)
    camera.fov=dissolve?finalFov:lerp(fov,finalFov,t)
    const a=camera.aspect,b=dissolve?1:t
    camera.setViewOffset(a,1,-shiftX*a*b/2,shiftY*b/2,a,1)
    camera.updateMatrixWorld()
    return dissolve?1-MathUtils.smoothstep(t,0,.82):0
  }
  return {fit,draw,restore,dissolve,duration}
}
