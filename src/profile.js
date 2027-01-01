import {testLine} from './lines.js'
import {reachAt} from './terrain-reaches.js'
// Optional, read-only counters except for the explicitly requested repeatable drive.
// ?profile=run fixes the drawing buffer and samples 360 frames after a warmup.
// ?profile=live keeps player control and the normal viewport.
import {trail,winter,vehicle} from './catalog.js'
import {dir,clamp} from './sim.js'
// Service brake (opposite pedal) keeps all four wheels steering on ice.
// The handbrake locks the rears and will swing the pickup on a descent.
export function drive(car){
  const atv=vehicle.id==='polaris',short=vehicle.base<2.3
  const look=(atv?4.3:5.3)*Math.cos(dir(car.s))
  // Brake before corrugated shingle, particularly where loose banks
  // coincide with a detour. This controls the unattended driver only.
  const shingle=trail.id==='ebb'&&reachAt(car.s+look)?.kind==='shingle'
  const target=shingle?5.6:atv?6.2:winter?5.9:short?6.2:trail.km?7:8
  const turn=clamp((Math.atan2(testLine(car.s+look)-car.x,look)-car.angle)*(atv?1.65:short?2.35:2.9)-(short?car.yaw*.17:0),-1,1)
  const gas=winter||short||shingle?clamp(.21+(target-car.speed)*.55,-.4,.8):car.speed<target?1:0
  return {turn,gas,brake:!winter&&!shingle&&car.speed>target+1.5}
}
export function makeProfiler(renderer, camera){
  const params=new URLSearchParams(location.search)
  const mode=params.get('profile')
  if(mode!=='run'&&mode!=='live')return null
  const run=mode==='run'
  const full=run&&params.get('full')==='1'
  if(run){
    renderer.setPixelRatio(1)
    renderer.setSize(1920,1080,false)
    camera.aspect=16/9; camera.fov=53; camera.updateProjectionMatrix()
  }
  const readout=document.createElement('output')
  readout.style.cssText='position:fixed;z-index:10;left:18px;top:27%;font:13px/1.5 Consolas,monospace;background:#0c1319e6;padding:12px;color:white;white-space:pre;pointer-events:none'
  document.body.append(readout)
  const frames=[], draw=[], cpu=[], sim=[]
  let last=0,count=0,done=false,calls=0,tris=0
  const stats=(arr,q)=>arr.slice().sort((a,b)=>a-b)[Math.floor(arr.length*q)]?.toFixed(2)
  function frame(now,start,renderStart,physicsMs,car){
    if(done)return
    const end=performance.now()
    if(count++>=48){
      frames.push(now-last);draw.push(end-renderStart);cpu.push(end-start);sim.push(physicsMs)
      calls+=renderer.info.render.drawCalls??renderer.info.render.calls;tris+=renderer.info.render.triangles
    }
    last=now
    const n=frames.length
    if(!n)return
    done=run&&(full?car.finished:n>=360)
    if(!done&&n%(full?300:30))return
    const fps=1000*n/frames.reduce((a,b)=>a+b,0)
    readout.textContent=[
      (done?'Complete':run?'Drive':'Live')+' · '+n+' frames · '+renderer.domElement.width+'×'+renderer.domElement.height,
      fps.toFixed(1)+' fps · p50 '+stats(frames,.5)+' · p95 '+stats(frames,.95)+' ms',
      'CPU p50 '+stats(cpu,.5)+' · submit '+stats(draw,.5)+' · sim '+stats(sim,.5)+' ms',
      Math.round(calls/n)+' draws · '+Math.round(tris/n).toLocaleString('en-US')+' triangles',
      's '+car.s.toFixed(1)+' m · '+Math.round(Math.abs(car.speed)*3.6)+' km/h',
      renderer.domElement.dataset.backend
    ].join('\n')
    if(!run&&n>=360){frames.length=draw.length=cpu.length=sim.length=0;calls=tris=0}
  }
  return {frame,run,drive,get done(){return done}}
}
