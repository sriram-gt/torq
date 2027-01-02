import {loadTruck} from './imported-rig.js'
import {flashers} from './flashers.js'
import {nativeCabin} from './cluster.js'
import {MeterState,meterFamily} from './meter-state.js'
import {meterControls} from './meter-controls.js'
import {ImageLoader} from 'three'
import {Car,checkpoints} from './sim.js'
import {stepLimit} from './crawl.js'
import {scans} from './scans.js'
import {features} from './lines.js'
import {landscape} from './land.js'
import {graphics} from './graphics.js'
import {mirrors} from './mirrors.js'
import {roxxCabin} from './roxx-cabin.js'
import {winch} from './winch.js'
import {hud,$,bearing} from './hud.js'
import {makeProfiler} from './profile.js'
import {pauseShot} from './pause-camera.js'
import {followCamera,inspectionCamera} from './camera.js'
import {createVehicle} from './vehicle.js'
import {controls} from './input.js'
import {makeEffects} from './effects.js'
import {makeSound} from './sound.js'
import {applyFinishes} from './finishes.js'
import {makeTracks} from './tracks.js'
import {Weather} from './moisture.js'
import {windshield} from './windshield.js'
import {rainfall,snowfall} from './rain.js'
import {vehicle,trail,winter,scrambler} from './catalog.js'

import {createPicker,rainButton,periods,periodFor} from './picker.js'

const sound=makeSound(state=>{
  const button=$('audio'),on=state==='on'
  button.dataset.state=state
  button.disabled=state==='unavailable'
  button.title={on:'Mute (M)',muted:'Enable sound (M)',waiting:'Start sound (M)',unavailable:'Sound unavailable'}[state]
  button.setAttribute('aria-label',button.title)
  button.setAttribute('aria-pressed',on)
  $('menuSound').textContent='Sound · '+(on?'On':state==='unavailable'?'Unavailable':'Off')
  $('menuSound').disabled=button.disabled
  $('waves').setAttribute('d',on?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 4 4m0-4-4 4')
})
let canvas=$('view')
document.title='Torq — '+trail.name+' / '+vehicle.name
$('trailName').textContent=trail.name
$('load').style.setProperty('--scene','url("./assets/'+trail.id+'.jpg")')
$('runName').textContent=trail.name+'  /  '+vehicle.name
$('modelName').textContent=vehicle.name+'  /  '+vehicle.type
canvas.setAttribute('aria-label',vehicle.name+' on '+trail.name)
let gpu
if(navigator.gpu&&new URLSearchParams(location.search).get('renderer')!=='webgl'){
  const {initGPU}=await import('./gpu.js')
  try{
    gpu=await initGPU(canvas)
  }catch(error){
    console.warn('WebGPU unavailable, switching to WebGL 2',error)
    // An initialized canvas cannot change its graphics context in place.
    const fresh=canvas.cloneNode(false)
    canvas.replaceWith(fresh)
    canvas=fresh
  }
}
canvas.dataset.backend=gpu?'WebGPU':'WebGL 2'
const gfx=graphics(canvas,gpu)
const {scene,camera,renderer}=gfx
const asset=loadTruck(vehicle).catch(error=>({error}))
if(trail.terrain){
  $('load').textContent='Preparing '+trail.name+'…'
  scene.userData.scans=await scans()
}
if(features.some(e=>e.wood)){
  scene.userData.bark=scene.userData.scans?.bark??await new ImageLoader().loadAsync('./assets/bark_willow_diff_1k.jpg')
}
const obstacles=landscape(scene)
const car=new Car(obstacles)
if(meterFamily(vehicle.id)){
  let storage
  try{storage=window.localStorage}catch{}
  car.meters=new MeterState(vehicle.id,storage)
  addEventListener('pagehide',()=>car.meters.save())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)car.meters.save()})
}
const params=new URLSearchParams(location.search)
car.weather=new Weather(params.get('weather')==='rain')
if(scrambler){
  for(const id of ['range','rangeText','rangeGuide'])$(id).hidden=true
}
$('rain').hidden=winter
rainButton('rain',car.weather.raining)
if(gpu){
  $('gpuSettings').hidden=false
  function blur(value){
    gpu.setBlur(value)
    $('blur').setAttribute('aria-pressed',value)
    $('blur').textContent='Motion blur · '+(value?'On':'Off')
  }
  blur(params.has('blur')?params.get('blur')!=='off':!matchMedia('(prefers-reduced-motion: reduce)').matches)
  $('blur').onclick=()=>blur($('blur').getAttribute('aria-pressed')!=='true')
  renderer.onDeviceLost=()=>{
    $('load').hidden=false
    $('load').textContent='WebGPU connection lost. Reload to restart the drive.'
  }
}
const practice={halfway:checkpoints[checkpoints.length>>1],final:checkpoints.at(-2),ledges:68,climb:317,wash:22,twist:233,gravel:128,boulders:trail.id==='ford'?40:undefined}[params.get('practice')]
const profile=makeProfiler(renderer,camera)
if(Number.isFinite(practice)&&!profile?.run){
  // Local practice links start on the same physical route. Restart always
  // returns to the start of the full trail, recovery stays at the last gate.
  car.gate=checkpoints.filter(s=>s<=practice).length
  car.place(practice,0,true)
}
async function loading(message){
  $('load').textContent=message
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
}
await loading('Capturing day and night lighting…')
const tracks=gpu?makeTracks(scene):undefined
const light=gfx.prepare(car)
const {scene:truck,error}=await asset
if(error){
  $('load').textContent='Could not load '+vehicle.name+'. '
  const retry=document.createElement('button')
  retry.textContent='Retry';retry.onclick=()=>location.reload()
  $('load').append(retry)
  throw error
}
const rig=createVehicle(truck)
scene.add(truck)
const effects=makeEffects(scene,truck,tracks)
const wetFinish=applyFinishes(truck)
const cabin=vehicle.id==='roxx'?roxxCabin(rig.body):nativeCabin(rig,vehicle)
const recovery=vehicle.fairlead?winch(scene,rig.body,car,notice):null
const lighting=light.connect(truck,rig)
const signals=flashers(rig.body,vehicle.id)
const hazardButton=$('hazards')
const fogButton=$('fog')
fogButton.hidden=!rig.hasFog
hazardButton.hidden=!signals
car.hazards=car.hazardLit=false
const wipe=windshield(rig.body,vehicle.id,undefined,!!gfx.refraction)
scene.userData.windshield=wipe?.film
const precipitation=winter?snowfall(scene,trail.id==='summit'):rainfall(scene)
const snowOnGlass=winter ? (trail.id==='summit' ? .38 : .16) : 0
const refreshMirrors=mirrors(renderer,scene,rig,camera,vehicle,wetFinish.glass,gpu?.wingGlass)
const inspection=inspectionCamera(camera,truck,rig.body)
const startView={cabin:4,front:5,dash:6}
const selectedView=params.get('view')
const view=followCamera(camera,obstacles,Object.hasOwn(startView,selectedView)?startView[selectedView]:0)
const meterKeys=car.meters&&meterControls(canvas,camera,rig,car.meters,()=>changeView(6),notice,()=>actions.hazards())
function setCabin(){
  const inside=!inspecting&&(view.mode===4||view.mode===6)
  meterKeys?.view(view.mode,!paused&&!inspecting)
  document.body.classList.toggle('cabin',inside)
  document.body.classList.toggle('showroom',!inspecting&&view.mode>=5)
  $('photoHint').hidden=inspecting||view.mode<5
  if(view.mode>=5){
    const name=vehicle.name+(view.mode===5?' · Exterior':' · Instruments')
    const guide=view.mode===6?'V for cabin · C for chase':matchMedia('(pointer:coarse)').matches?'Drag to look · Tap camera to switch':'Drag to look · C to switch · W to drive'
    $('photoHint').textContent=name+'    /    '+guide
  }
  gfx.cabin(inside,inspecting?0:view.mode)
  cabin(car,inside,performance.now(),{},phase)
  recovery?.update(inspecting)
}
await loading('Preparing vehicle and trail…')
let paused=false,idle=0,toastTimer,quality=0
let inspecting=false,period=periodFor(params.get('time'))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let phase,targetPhase
function timeOfDay(value,instant=false){
  period=value
  targetPhase=periods.indexOf(period)/2
  if(instant||reduced.matches){
    phase=targetPhase
    lighting.setTime(phase)
  }
  const name=period[0].toUpperCase()+period.slice(1)
  $('time').dataset.period=period
  $('time').title=name+' · Switch to '+(period==='night'?'day':'night')+' (N) · Sunset (Shift+N)'
  $('time').setAttribute('aria-label',$('time').title)
  $('period').textContent=name
  idle=0
}
timeOfDay(period,true)
setCabin()
function advanceLight(dt){
  const target=targetPhase
  if(phase===target)return
  phase+=Math.sign(target-phase)*Math.min(Math.abs(target-phase),dt/2.6)
  if(Math.abs(target-phase)<1e-6)phase=target
  lighting.setTime(phase*phase*(3-2*phase))
  idle=0
}
const presets=['Auto','Quality','Performance']
quality=Math.max(0,presets.indexOf(params.get('quality')))
if(quality){
  gfx.quality(presets[quality])
  $('quality').textContent='Graphics · '+presets[quality]
}
const picker=$('selection')
const chooser=createPicker(()=>car.running&&!car.finished,options=>{
  options.set('quality',presets[quality])
  if(gpu)options.set('blur',$('blur').getAttribute('aria-pressed')==='true'?'on':'off')
  if(params.get('profile')==='live')options.set('profile','live')
  if(view.mode===4)options.set('view','cabin')
  else if(view.mode>=5)options.set('view',view.mode===6?'dash':'front')
})
function setPaused(open,clear=true){
  paused=open
  meterKeys?.view(view.mode,!paused&&!inspecting)
  if(open)car.meters?.save()
  sound.pause(paused||inspecting)
  if(clear)input.clear()
  idle=0
}
function garage(){
  if(inspecting||picker.open||returning)return
  setPaused(true)
  chooser.open(trail,vehicle,period,car.weather.raining)
}
$('garage').onclick=$('choose').onclick=garage
// The dialog close event is queued. A rapid Escape or a second garage open
// may already have changed which overlay owns the pause.
picker.onclose=()=>{if(!picker.open)setPaused(!!shot)}
function notice(message){
  $('toast').textContent=message
  $('toast').hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').hidden=true,1760)
}
const panel=$('pausePanel'),still=$('pauseFrame')
let shot=null,progress=0,returning=false,stillPhase
function fitPause(resized=false){
  if(!shot||inspecting)return
  const rect=panel.getBoundingClientRect()
  const portrait=matchMedia('(orientation: portrait)').matches
  shot.fit(portrait?0:rect.right/innerWidth,portrait?panel.offsetHeight/innerHeight:0,
    resized?gfx.fieldOfView():undefined)
  gpu?.cut()
  idle=0
}
function outside(){
  cabin(car,false,performance.now(),{},phase)
  refreshMirrors(false,0)
  wipe?.(car.weather.rain,car.speed,0,snowOnGlass,car.roll,false)
}
function captureSource(){
  // WebGL can clear the drawing buffer between frames. Copy immediately
  // after rendering and release this single frame when the drive resumes.
  gpu?.cut()
  gfx.render()
  still.width=canvas.width;still.height=canvas.height
  still.getContext('2d').drawImage(canvas,0,0)
  stillPhase=phase
}
function startPause(){
  if(!$('load').hidden)view.update(car,rig.body,0)
  shot=pauseShot(camera,rig.body,car,vehicle,obstacles,view.mode)
  progress=0
  document.body.classList.add('pauseShot')
  if(shot.dissolve&&!reduced.matches){
    captureSource()
    still.style.opacity=1
    still.hidden=false
  }
  outside()
  fitPause()
}
function endPause(){
  shot?.restore()
  shot=null;returning=false
  still.hidden=true
  still.width=still.height=0
  document.body.classList.remove('pauseShot')
  gpu?.cut()
  setPaused(false,false)
  setCabin()
  gfx.reframe()
  wipe?.(car.weather.rain,car.speed,0,snowOnGlass,car.roll,view.mode===4||view.mode===6)
  refreshMirrors(view.mode===4,performance.now())
}
function movePause(dt){
  if(idle&&!returning&&progress===1)return
  const leaving=returning&&progress===1
  const step=reduced.matches?1:dt/(returning?.52:shot.duration)
  progress=returning?Math.max(0,progress-step):Math.min(1,progress+step)
  if(returning&&progress===0){
    endPause()
    gfx.render()
    return
  }
  // The settings panel can change the lighting or render size. Refresh a
  // stale cabin frame before dissolving back into it, never every tick.
  if(leaving&&shot.dissolve&&
    (stillPhase!==phase||still.width!==canvas.width||still.height!==canvas.height)){
    shot.restore()
    gfx.reframe()
    setCabin()
    refreshMirrors(view.mode===4,performance.now())
    captureSource()
    outside()
  }
  const opacity=shot.draw(progress)
  if(shot.dissolve){
    still.hidden=opacity===0||!still.width
    still.style.opacity=opacity
  }
  gfx.reframe()
  gfx.render(0,0,true)
  idle=1
}
function pausePage(settings){
  $('driveTab').setAttribute('aria-pressed',!settings)
  $('settingsTab').setAttribute('aria-pressed',settings)
  $('settingsPanel').hidden=!settings
  $('drivePanel').hidden=settings
  const page=$(settings?'settingsPanel':'drivePanel')
  page.scrollTop=0
  page.querySelector('button:not([hidden])').focus({preventScroll:true})
}
$('driveTab').onclick=()=>pausePage(false)
$('settingsTab').onclick=()=>pausePage(true)
function menu(open,cut=false){
  $('menu').hidden=!open
  if(!open){
    input.clear()
    if(cut||!shot||reduced.matches)endPause()
    else returning=true
    return
  }
  setPaused(true)
  $('resume').hidden=$('reset').hidden=car.finished
  $('menu').querySelector('h1').textContent=car.finished?'Trail complete':'Paused'
  $('summary').textContent=car.gate+' / '+checkpoints.length+' checkpoints   ·   '+car.time.toFixed(1)+' s'
  pausePage(false)
  returning=false
  if(!shot)startPause()
}
$('menu').addEventListener('keydown',event=>{
  if(!event.key.startsWith('Arrow')||picker.open||inspecting)return
  event.preventDefault()
  event.stopPropagation()
  const step={ArrowUp:-1,ArrowDown:1}[event.key]
  if(!step)return pausePage($('settingsPanel').hidden)
  const group=[...$('menu').querySelectorAll('.pauseList button,.pauseList a,.tuning button')]
    .filter(el=>el.offsetHeight&&!el.disabled)
  const i=group.indexOf(event.target)
  group[i<0?0:(i+step+group.length)%group.length]?.focus()
})
function reset(full){
  gpu?.cut()
  if(full)car.restart()
  else car.recover()
  effects.reset(full)
  view.reset()
  menu(false,true)
  notice(full?'Trail restarted':'Vehicle recovered')
}
const focusButtons=[...document.querySelectorAll('#focus button')]
function focusPart(index){
  focusButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
  inspection.select(index)
  idle=0
}
focusButtons.forEach((b,i)=>b.onclick=()=>focusPart(i))
function inspect(){
  if(returning||picker.open)return
  gpu?.cut()
  if(shot){shot.restore();gfx.reframe();still.hidden=true}
  inspecting=!inspecting
  setPaused(paused)
  document.body.classList.toggle('inspecting',inspecting)
  $('inspection').hidden=!inspecting
  $('menu').hidden=inspecting||!paused
  setCabin()
  lighting.inspect(inspecting)
  if(inspecting){refreshMirrors(false,0);focusPart(0)}
  else if(shot){outside();fitPause(true);$('inspect').focus({preventScroll:true})}
  else view.reset()
}
function zoom(amount){
  if(inspecting){inspection.zoom(amount);idle=0}
}
canvas.addEventListener('wheel',e=>zoom(e.deltaY*.001))
const actions={
  fog(){
    if(paused||inspecting||!rig.hasFog)return
    rig.setFog(!rig.fogOn())
    notice('Fog lamps · '+(rig.fogOn()?'On':'Off'))
  },
  garage,
  hazards(){
    if(!signals||paused||inspecting)return
    signals.toggle(car)
    hazardButton.setAttribute('aria-pressed',String(car.hazards))
    hazardButton.title=car.hazards?'Switch hazards off (J)':'Switch hazards on (J)'
    idle=0
  },
  bearing(){if(trail.km&&!paused&&!inspecting)bearing()},
  pause(){if(picker.open)picker.close();else if(inspecting)inspect();else if(!car.finished)menu($('menu').hidden)},
  inspect,
  rain(){
    if(inspecting||winter)return
    const on=car.weather.raining=!car.weather.raining
    rainButton('rain',on)
    idle=0
    if(!paused)notice(on?'Rain · Ground getting wetter':'Rain off · Ground drying')
  },
  time(event){
    if(inspecting)return
    timeOfDay(event?.shiftKey?'sunset':period==='night'?'day':'night')
    if(!paused)notice($('period').textContent+'  ·  Headlights '+(period==='day'?'off':'on'))
  },
  recover(){if(!paused&&!inspecting)reset(false)},
  camera(){changeView()},
  cabin(){changeView(view.mode===4?0:4)},
  winch(){if(!paused&&!inspecting&&recovery){recovery.connect();idle=0}},
  unhook(){if(!paused&&!inspecting)recovery.release()},
  cycleAnchor(){if(!paused&&!inspecting&&recovery){recovery.connect(true);idle=0}},
  sound(){sound.toggle()},
  range(request){
    if(scrambler||paused||inspecting)return
    const target=typeof request==='string'?request:car.nextRange
    if(!car.selectRange(target))return notice(car.rangeBlock(target))
    idle=0;notice(car.range+'  ·  '+(car.lowRange?vehicle.setup.reduction.toFixed(2)+'× reduction':car.rearDrive?'Rear-wheel drive':'Four-wheel drive'))
  },
  lock(){
    if(paused||inspecting)return
    if(!car.locked&&Math.abs(car.speed)>5.55)return notice('Slow to 20 km/h to lock')
    car.locked=!car.locked
    idle=0;notice(car.locked?(car.rearDrive?'Rear differential locked':'Differentials locked'):'Differentials open')
  },
  drag(dx,dy=0){
    if(inspecting){idle=0;inspection.drag(dx,dy)}
    else if(!paused){idle=0;view.drag(dx,dy)}
  },
  release(){view.release()}
}
function changeView(mode){
  if(paused||inspecting)return
  gpu?.cut();idle=0
  notice(view.change(mode)+' camera')
  setCabin()
}
$('unhook').onclick=actions.unhook
$('anchor').onclick=actions.cycleAnchor
const input=controls(canvas,actions)
hazardButton.onclick=actions.hazards
fogButton.onclick=actions.fog
$('more').onclick=()=>{
  const open=$('more').parentElement.classList.toggle('expanded')
  $('more').setAttribute('aria-expanded',open)
}
$('menuSound').onclick=actions.sound
for(const button of document.querySelectorAll('[data-range]')){
  button.onclick=()=>actions.range(button.dataset.range)
}
$('period').onclick=()=>timeOfDay(periods[(periods.indexOf(period)+1)%periods.length])
for(const [id,action] of Object.entries({rain:'rain',time:'time',inspect:'inspect',back:'inspect',audio:'sound',cam:'camera',pause:'pause',lock:'lock'})){
  $(id).onclick=actions[action]
}
$('closer').onclick=()=>zoom(-.22)
$('farther').onclick=()=>zoom(.22)
$('resume').onclick=()=>menu(false)
$('reset').onclick=()=>reset(false)
$('restart').onclick=()=>reset(true)
$('quality').onclick=()=>{
  quality=(quality+1)%presets.length
  gfx.quality(presets[quality])
  idle=0
  $('quality').textContent='Graphics · '+presets[quality]
}
addEventListener('resize',()=>{gfx.resize();fitPause(true);idle=0})
addEventListener('blur',()=>{
  input.clear()
  if(car.running&&!profile?.run&&!inspecting&&!picker.open&&(!paused||returning))menu(true)
})
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  $('load').textContent='Graphics interrupted. Restoring the trail…'
  $('load').hidden=false
})
canvas.addEventListener('webglcontextrestored',()=>location.reload())

const tick=1/120
let then=performance.now(),accumulator=0
function frame(now){
  if(profile?.done)return
  const start=performance.now()
  const dt=profile?.run?1/60:Math.min(.12,Math.max(0,(now-then)/1000))
  then=now
  const cmd=profile?.run?profile.drive(car):input.read()
  if(!inspecting)advanceLight(dt)
  if(view.mode===5&&cmd.gas&&!paused&&!inspecting)changeView(0)
  sound.update(car,cmd,dt,view.mode)
  if(inspecting||paused){
    if(shot&&!inspecting&&!picker.open)movePause(dt)
    else if(!idle&&!picker.open){
      if(inspecting)inspection.update()
      else view.update(car,rig.body,0)
      gfx.render()
      idle=1
    }
    requestAnimationFrame(frame)
    return
  }
  const moving=!!(cmd.gas||cmd.turn||cmd.brake||Math.abs(car.speed)+Math.abs(car.slide)>.01||Math.abs(car.vertical)>.08||view.dragging)
  // The route pennants keep moving even when the vehicle is parked.
  idle=0
  const previous=car.gate,rolled=car.rolled,blocked=car.blockedRock
  const simStart=performance.now()
  accumulator+=dt
  while(accumulator>=tick){
    car.step(cmd,tick)
    effects.step(car,tick)
    accumulator-=tick
  }
  const stepMs=performance.now()-simStart
  if(rolled!==car.rolled&&car.rolled)notice('Rolled over  ·  R to recover')
  else if(previous!==car.gate&&(!trail.km||car.gate%5===0))notice('Checkpoint '+car.gate+' cleared')
  if(car.blockedRock&&blocked!==car.blockedRock&&!car.mount){
    notice(scrambler||car.blockedRock.step>stepLimit(vehicle)?'Step too high for this vehicle':car.lowRange?'Approach below 12 km/h':'Select 4L for rock crawling')
  }
  if(signals){
    signals.update(car,dt)
    hazardButton.classList.toggle('lit',car.hazardLit)
  }
  rig.update(car,cmd,dt)
  if(rig.hasFog&&fogButton.getAttribute('aria-pressed')!==String(rig.fogOn()))fogButton.setAttribute('aria-pressed',rig.fogOn())
  meterKeys?.advance(now)
  scene.userData.cabinSeal?.update(rig.body)
  cabin(car,view.mode===4||view.mode===6,now,cmd,phase)
  recovery?.update(false)
  effects.update(car,dt)
  scene.userData.tide?.(dt)
  wetFinish(car.weather.rain,car.weather.water)
  light.update(dt)
  wipe?.(car.weather.rain,car.speed,dt,snowOnGlass,car.roll,view.mode===4||view.mode===6)
  view.update(car,rig.body,dt)
  precipitation(car,dt,phase,camera)
  refreshMirrors(view.mode===4,now)
  hud(car,camera,now)
  const renderStart=performance.now()
  gfx.render(dt,car.speed)
  profile?.frame(now,start,renderStart,stepMs,car)
  gfx.balance(dt,moving)
  $('load').hidden=true
  if(car.finished)menu(true)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
