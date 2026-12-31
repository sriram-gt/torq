import * as T from 'three'
import {clamp,ground,mix} from './sim.js'
import {vehicle,trail} from './catalog.js'
const closeups={
  scorpio:[.39,1.371,-.224,-.417,32],fortuner:[.365,1.34,-.204,-.34,27],
  hilux:[.375,1.391,-.373,-.31,25],lc300:[-.435,1.38,-.163,-.267,33],
  wrangler:[-.38,1.392,.258,-.242,32],xuv:[.395,1.37,.054,-.25,33],
  polaris:[0,1.455,.016,-.635,29],roxx:[.411,1.52,.166,-.31,46],
  jay:[-.215,1.103,.05,-.43,36],willys:[-.159,1.095,.052,-.59,38],
  buggy:[0,1.551,.457,-.39,39]
}
export const closeup=closeups[vehicle.id]
export const views=['Chase','Wide','Hood','Spotter','Cabin']
if(vehicle.imported)views.push('Showcase','Dashboard')
// Orbit in the chassis frame so the underside stays accessible after a roll.
export function inspectionCamera(camera,truck,body){
  const aim=new T.Vector3(),base=new T.Quaternion(),up=new T.Vector3(0,1,0)
  const axles=[null,truck.getObjectByName('FAxle'),truck.getObjectByName('RAxle')]
  let yaw,pitch,zoom,focus,portrait
  function select(index){
    focus=index
    portrait=camera.aspect<1
    yaw=index===1?Math.PI+.32:index===2?.32:portrait?.08:1.18
    pitch=index?.55:portrait?1.35:1.02
    zoom=1
  }
  return {
    select,
    drag(x,y){yaw+=x*.008;pitch=clamp(pitch+y*.008,-.34,1.56)},
    zoom(delta){zoom=clamp(zoom*Math.exp(delta),focus?.64:.45,1.65)},
    update(){
      // Orientation changes can arrive a frame after the inspector opens.
      if(portrait!==(camera.aspect<1))select(focus)
      base.copy(truck.quaternion).multiply(body.quaternion)
      if(focus)aim.copy(axles[focus].position)
      else aim.set(0,.81,0).applyQuaternion(body.quaternion).add(body.position)
      aim.applyQuaternion(truck.quaternion).add(truck.position)
      // Allow extra horizontal space as the long side swings across a phone.
      const fit=portrait&&!focus?.49+.42*Math.abs(Math.sin(yaw)):1.15
      const range=zoom*(focus?2.36:5.65)*Math.max(1,fit/camera.aspect)
      camera.position.setFromSphericalCoords(range,Math.PI/2+pitch,yaw).applyQuaternion(base).add(aim)
      camera.up.copy(up).applyQuaternion(base)
      camera.lookAt(aim)
      camera.up.copy(up)
      camera.updateMatrixWorld()
    }
  }
}
const tau=2*Math.PI
const nearAngle=a=>Math.atan2(Math.sin(a),Math.cos(a))

// Exact critically damped response at variable display rates.
class Spring {
  constructor(){this.x=0;this.v=0}
  move(target,rate,dt,cut){
    if(cut){this.x=target;this.v=0;return target}
    const error=this.x-target,delta=(this.v+rate*error)*dt,f=Math.exp(-rate*dt)
    this.x=target+(error+delta)*f
    this.v=(this.v-rate*delta)*f
    return this.x
  }
}

export function followCamera(camera,obstacles,start=0){
  const yaw=new Spring(),heave=new Spring(),grade=new Spring(),back=new Spring()
  const aim=new T.Vector3(),eye=new T.Vector3(),normal=new T.Vector3()
  let mode=start,tilt=0,orbit=0,dragging=false,cut=true
  function reset(){tilt=orbit=0;dragging=false;cut=true}
  function change(next=(mode+1)%views.length){reset();mode=next;return views[mode]}
  function update(car,body,dt){
    const v=Math.abs(car.speed),cinematic=!car.running&&mode===0
    if(!dragging&&car.running&&mode<5)orbit*=Math.exp(-dt*2.65)
    if(mode===5){
      const a=(trail.terrain==='shelf'?.531:-.531)+orbit,d=vehicle.id==='polaris'?5.7:vehicle.base<2.3?8.2:11.2
      const center=vehicle.id==='polaris'?.65:vehicle.base<2.3?.894:1.06
      const height=.102+tilt
      body.updateWorldMatrix(true,false)
      aim.set(0,center,-.203).applyMatrix4(body.matrixWorld)
      camera.position.set(d*Math.sin(a)*Math.cos(height),center+d*Math.sin(height),
        -.203-d*Math.cos(a)*Math.cos(height)).applyMatrix4(body.matrixWorld)
      // Pull the camera in before an exposed rock face can hide the vehicle.
      const dx=camera.position.x-aim.x,ds=aim.z-camera.position.z
      const span=Math.hypot(dx,ds)
      let clear=span
      for(const o of obstacles){
        if(o.top===undefined||o.top<Math.min(aim.y,camera.position.y))continue
        const x=o.x-aim.x,s=o.s+aim.z
        if(Math.abs(x)>span+o.r||Math.abs(s)>span+o.r)continue
        const along=(x*dx+s*ds)/span,side=(x*ds-s*dx)/span
        const radius=o.r*1.13+.26
        if(along<=0||Math.abs(side)>=radius)continue
        const hit=along-Math.sqrt(radius*radius-side*side)
        if(hit<clear)clear=Math.max(1.5,hit-.22)
      }
      if(clear<span)camera.position.lerp(aim,1-clear/span)
      // Stop a downward drag at the hillside and clear crests between the
      // lens and the truck when looking uphill from the front.
      for(let i=1;i<=6;i++){
        const t=i/6
        eye.lerpVectors(aim,camera.position,t)
        const lift=ground(eye.x,-eye.z)+.26-eye.y
        if(lift>0)camera.position.y+=lift/t
      }
      camera.up.set(0,1,0).transformDirection(body.matrixWorld)
      camera.lookAt(aim)
      camera.up.set(0,1,0)
      camera.updateMatrixWorld()
      cut=false
      return
    }
    if(mode===4||mode===6){
      const detail=mode===6
      if(!dragging&&!detail)tilt*=Math.exp(-dt*3)
      const rock=clamp(car.accel*.0018,-.026,.026)
      // On narrow phones bias the overview toward the steering wheel.
      const seat=detail&&closeup?closeup:vehicle.eye??[-.427,1.906,.255,-.231]
      eye.set(seat[0],seat[1]+clamp(car.vertical*.004,-.014,.014),seat[2]+rock)
      eye.applyQuaternion(body.quaternion).add(body.position)
        .applyAxisAngle(normal.set(0,1,0),-car.angle)
      camera.position.set(eye.x+car.x,eye.y+car.y,eye.z-car.s)
      camera.quaternion.setFromAxisAngle(normal,-car.angle).multiply(body.quaternion)
      camera.rotateY(-orbit-(detail?0:car.steer*.15))
      camera.rotateX(seat[3]+tilt+(detail?0:rock))
      camera.updateMatrixWorld()
      cut=false
      return
    }
    const desired=car.angle+orbit+(cinematic?.39:0)+(mode===3?1.15:0)
    const heading=yaw.move(yaw.x+nearAngle(desired-yaw.x),dragging?28:11,dt,cut)
    const a=Math.sin(heading),b=Math.cos(heading)
    const y=heave.move(car.y,12.4,dt,cut)
    // Average several metres ahead and behind so the horizon doesn't follow each tread.
    const pitch=grade.move(clamp((ground(car.x+4*a,car.s+4*b)-ground(car.x-3*a,car.s-3*b))/7,-.36,.39),6.5,dt,cut)
    const wide=mode===1,spot=mode===3
    if(mode===2&&!car.rolled){
      eye.set(0,vehicle.hood??2.025,vehicle.imported?-vehicle.base*.43:-1.21).applyQuaternion(body.quaternion).add(body.position)
      eye.applyAxisAngle(normal.set(0,1,0),-car.angle)
      camera.position.set(eye.x+car.x,eye.y+car.y,eye.z-car.s)
      camera.rotation.set(car.pitch-.14,-car.angle,car.roll*.8,'YXZ')
    }else{
      const zoom=vehicle.id==='polaris'?.63:vehicle.base<2.3?.83:1
      const desiredBack=zoom*(wide?11.45:spot?5.05:7.92+clamp(v/22)*.95)*(camera.aspect<1?1.28:1)
      const extra=spot?.82:wide?2.95:2.44
      const rise=zoom*(spot?1.14:wide?5.55:3.27)
      const compensation=cinematic?0:spot?.2:.62
      let height=y+rise-pitch*desiredBack*compensation
      let distance=desiredBack
      aim.set(car.x+a*extra,y+zoom*(spot?.71:1.61)+pitch*extra*compensation,-car.s-b*extra)
      // Shorten the boom for towers, lift it above close rocks and terrain ridges.
      for(const o of obstacles){
        const dx=o.x-car.x,ds=o.s-car.s
        if(Math.abs(dx)>o.r+16||Math.abs(ds)>o.r+16)continue
        const along=-dx*a-ds*b,side=dx*b-ds*a
        if(along<=0||Math.abs(side)>o.r+.4||along>distance+o.r)continue
        if(o.r>5||o.top>height) distance=Math.min(distance,Math.max(3.85,along-Math.sqrt((o.r+.4)**2-side**2)-.55))
        else if(along>1.6)height=Math.max(height,ground(o.x,o.s)+o.r*.98+.62)
      }
      const depth=Math.min(distance,back.move(distance,6,dt,cut))
      for(let k=2;k<=6;k++){
        const f=k/6,dist=depth*f
        const clearance=ground(car.x-a*dist,car.s-b*dist)+.47
        height=Math.max(height,aim.y+(clearance-aim.y)/f)
      }
      camera.position.set(car.x-a*depth,height,-car.s+b*depth)
      camera.lookAt(aim)
    }
    camera.updateMatrixWorld()
    cut=false
  }
  return {reset,change,update,get mode(){return mode},get dragging(){return dragging},
    drag(delta,dy=0){
      dragging=true
      if(mode===5){
        orbit+=delta*.006
        tilt=clamp(tilt+dy*.005,-.22,1.21)
      }else if(mode===4||mode===6){
        orbit=clamp(orbit+delta*.004,-1.42,1.42)
        tilt=clamp(tilt-dy*.003,-.56,.43)
      }else orbit=(orbit+delta*.007)%tau
    },
    release(){dragging=false}}
}
