import {loadTruck} from './imported-rig.js'
import {nativeCabin} from './cluster.js'
import {Car,checkpoints} from './sim.js'
import {landscape} from './land.js'
import {graphics} from './graphics.js'
import {mirrors} from './mirrors.js'
import {buildCabin} from './cabin.js'
import {winch} from './winch.js'
import {hud,$} from './hud.js'
import {makeProfiler} from './profile.js'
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
import {vehicle,trail,vehicles,trails,winter,isWinter} from './catalog.js'

const sound=makeSound(state=>{
  const button=$('audio'),on=state==='on'
  button.dataset.state=state
  button.disabled=state==='unavailable'
  button.title={on:'Mute (M)',muted:'Enable sound (M)',waiting:'Start sound (M)',unavailable:'Sound unavailable'}[state]
  button.setAttribute('aria-label',button.title)
  button.setAttribute('aria-pressed',on)
  $('waves').setAttribute('d',on?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 4 4m0-4-4 4')
})
let canvas=$('view')
document.title='Torq — '+trail.name+' / '+vehicle.name
$('trailName').textContent=trail.name.toUpperCase()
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
const obstacles=landscape(scene)
const car=new Car(obstacles)
function useFlags(active){
  scene.userData.flags=active
  scene.userData.updateMarkers(car.s,0)
  $('flags').textContent=active?'Trail markers · Flags':'Trail markers · Posts'
  $('flags').setAttribute('aria-pressed',active)
}
let markerStyle=new URLSearchParams(location.search).get('markers')
try{markerStyle??=localStorage.getItem('torqMarkers')}catch{}
useFlags(markerStyle!=='posts')
$('flags').onclick=()=>{
  useFlags(!scene.userData.flags)
  try{localStorage.setItem('torqMarkers',scene.userData.flags?'flags':'posts')}catch{}
  idle=0
}
const params=new URLSearchParams(location.search)
car.weather=new Weather(params.get('weather')==='rain')
function rainButton(id,on){
  $(id).setAttribute('aria-pressed',on)
  $(id).textContent=on?'Rain · On':'Rain · Off'
}
$('rain').hidden=winter
rainButton('rain',car.weather.raining)
$('rainChoice').onclick=()=>rainButton('rainChoice',$('rainChoice').getAttribute('aria-pressed')!=='true')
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
const practice={halfway:checkpoints[checkpoints.length>>1],final:checkpoints.at(-2),ledges:68,climb:317,wash:22,twist:233,gravel:128}[params.get('practice')]
const profile=makeProfiler(renderer,camera)
if(Number.isFinite(practice)&&!profile?.run){
  // Local practice links start on the same physical route. Restart always
  // returns to the start of the full trail, recovery stays at the last gate.
  car.gate=checkpoints.filter(s=>s<=practice).length
  car.place(practice)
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
const cabin=vehicle.imported&&vehicle.id!=='roxx'?nativeCabin(rig,vehicle):buildCabin(rig.body)
const recovery=vehicle.fairlead?winch(scene,rig.body,car,notice):null
const lighting=light.connect(truck,rig)
const wipe=vehicle.open||vehicle.imported?null:windshield(rig.body,vehicle.id)
const precipitation=winter?snowfall(scene,trail.id==='summit'):rainfall(scene)
const refreshMirrors=vehicle.imported?()=>{}:mirrors(renderer,scene,rig.body)
const inspection=inspectionCamera(camera,truck,rig.body)
const startView=vehicle.imported?{cabin:4,front:5,dash:6}:{cabin:4,dash:4}
const selectedView=params.get('view')
const view=followCamera(camera,obstacles,Object.hasOwn(startView,selectedView)?startView[selectedView]:0)
function setCabin(){
  const inside=!inspecting&&(view.mode===4||view.mode===6)
  document.body.classList.toggle('cabin',inside)
  document.body.classList.toggle('showroom',!inspecting&&view.mode>=5)
  $('photoHint').hidden=inspecting||view.mode<5
  if(view.mode>=5){
    const name=vehicle.name+(view.mode===5?' · Exterior':' · Instruments')
    const guide=view.mode===6?'V for cabin · C for chase':matchMedia('(pointer:coarse)').matches?'Drag to look · Tap camera to switch':'Drag to look · C to switch · W to drive'
    $('photoHint').textContent=name+'    /    '+guide
  }
  gfx.cabin(inside,inspecting?0:view.mode)
  cabin(car,inside,performance.now())
  recovery?.update(inspecting)
}
await loading('Preparing vehicle and trail…')
let paused=false,idle=0,toastTimer,quality=0
let inspecting=false,night=params.get('time')==='night'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let phase=Number(night)
function timeOfDay(value,instant=false){
  night=value
  if(instant||reduced.matches){
    phase=Number(night)
    lighting.setTime(phase)
  }
  $('time').setAttribute('aria-pressed',night)
  $('time').title=night?'Switch to day (N)':'Switch to night (N)'
  $('period').textContent=night?'Night':'Day'
  idle=0
}
timeOfDay(night,true)
setCabin()
function advanceLight(dt){
  const target=Number(night)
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
let wasPaused=false
function selectCards(group,items,active){
  const parent=$(group)
  const buttons=items.map(item=>{
    const button=document.createElement('button')
    const caption=document.createElement('span')
    const detail=document.createElement('em')
    caption.textContent=item.name
    detail.textContent=item.type
    if(item.gates)button.dataset.gates=(item.km?item.km+' KM  ·  ':'')+item.gates.length+' GATES'
    button.title=item.name+' · '+item.type
    button.append(caption,detail)
    button.style.backgroundImage='linear-gradient(transparent 36%,#090d12ef), url(./assets/'+item.id+'.jpg)'
    button.onclick=()=>select(item)
    parent.appendChild(button)
    return button
  })
  function select(item){
    parent.dataset.id=item.id
    if(item.gates)$('rainChoice').hidden=isWinter(item)
    if(item.gates)$('driveNote').textContent=(item.km?item.km+' km · ':'')+item.gates.length+' checkpoints'+(car.running&&!car.finished?' · Resets current drive':'')
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',items[i]===item))
  }
  if(group==='trails'){
    function show(series,choice){
      $('trials').setAttribute('aria-pressed',series)
      $('classic').setAttribute('aria-pressed',!series)
      buttons.forEach((b,i)=>b.hidden=!!items[i].biome!==series)
      select(choice??items.find(t=>!!t.biome===series))
    }
    $('trials').onclick=()=>show(true)
    $('classic').onclick=()=>show(false)
    return ()=>show(!!active.biome,active)
  }
  const tabs=[]
  function show(series,choice){
    for(const tab of tabs)tab.setAttribute('aria-pressed',tab.textContent===series)
    buttons.forEach((b,i)=>b.hidden=items[i].series!==series)
    parent.dataset.count=buttons.filter(b=>!b.hidden).length
    select(choice??items.find(v=>v.series===series))
  }
  for(const series of ['SUVs','Trail','Open','Originals']){
    const button=document.createElement('button')
    button.textContent=series
    button.onclick=()=>show(series)
    $('fleetTabs').append(button)
    tabs.push(button)
  }
  return ()=>show(active.series,active)
}
const selectVehicle=selectCards('vehicles',vehicles,vehicle)
const selectTrail=selectCards('trails',trails,trail)
function period(dark){
  $('day').setAttribute('aria-pressed',!dark)
  $('night').setAttribute('aria-pressed',dark)
}
function setPaused(open){
  paused=open
  sound.pause(paused||inspecting)
  input.clear()
  idle=0
}
function garage(){
  if(inspecting||picker.open)return
  wasPaused=paused
  setPaused(true)
  rainButton('rainChoice',car.weather.raining)
  selectVehicle();selectTrail();period(night)
  picker.showModal()
}
$('garage').onclick=$('choose').onclick=garage
$('day').onclick=()=>period(false)
$('night').onclick=()=>period(true)
$('cancelDrive').onclick=()=>picker.close()
picker.onclose=()=>setPaused(wasPaused)
$('startDrive').onclick=()=>{
  const options=new URLSearchParams({vehicle:$('vehicles').dataset.id,trail:$('trails').dataset.id,
    time:$('night').getAttribute('aria-pressed')==='true'?'night':'day',quality:presets[quality]})
  if(gpu)options.set('blur',$('blur').getAttribute('aria-pressed')==='true'?'on':'off')
  if(params.get('renderer')==='webgl')options.set('renderer','webgl')
  if(!$('rainChoice').hidden&&$('rainChoice').getAttribute('aria-pressed')==='true')options.set('weather','rain')
  options.set('markers',scene.userData.flags?'flags':'posts')
  if(params.get('profile')==='live')options.set('profile','live')
  if(view.mode===4)options.set('view','cabin')
  else if(view.mode>=5)options.set('view',view.mode===6?'dash':'front')
  location.search=options.toString()
}
function notice(message){
  $('toast').textContent=message
  $('toast').hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').hidden=true,1760)
}
function menu(open){
  setPaused(open)
  $('menu').hidden=!open
  $('resume').hidden=$('reset').hidden=car.finished
  $('menu').querySelector('h1').textContent=car.finished?'Trail complete':'Paused'
  $('summary').textContent=car.gate+' / '+checkpoints.length+' checkpoints   ·   '+car.time.toFixed(1)+' s'
}
function reset(full){
  gpu?.cut()
  if(full)car.restart()
  else car.recover()
  effects.reset(full)
  view.reset()
  menu(false)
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
  gpu?.cut()
  inspecting=!inspecting
  setPaused(paused)
  document.body.classList.toggle('inspecting',inspecting)
  $('inspection').hidden=!inspecting
  $('menu').hidden=inspecting||!paused
  setCabin()
  lighting.inspect(inspecting)
  if(inspecting){refreshMirrors(false,0);focusPart(0)}
  else view.reset()
}
function zoom(amount){
  if(inspecting){inspection.zoom(amount);idle=0}
}
canvas.addEventListener('wheel',e=>zoom(e.deltaY*.001))
const actions={
  garage,
  pause(){if(picker.open)picker.close();else if(inspecting)inspect();else if(!car.finished)menu(!paused)},
  inspect,
  rain(){
    if(inspecting||winter)return
    const on=car.weather.raining=!car.weather.raining
    rainButton('rain',on)
    idle=0
    if(!paused)notice(on?'Rain · Ground getting wetter':'Rain off · Ground drying')
  },
  time(){
    if(inspecting)return
    timeOfDay(!night)
    if(!paused)notice(night?'Night  ·  Headlights on':'Day  ·  Headlights off')
  },
  recover(){if(!paused&&!inspecting)reset(false)},
  camera(){changeView()},
  cabin(){changeView(view.mode===4?0:4)},
  winch(){if(!paused&&!inspecting&&recovery){recovery.connect();idle=0}},
  unhook(){if(!paused&&!inspecting)recovery.release()},
  cycleAnchor(){if(!paused&&!inspecting&&recovery){recovery.connect(true);idle=0}},
  sound(){sound.toggle()},
  range(){
    if(paused||inspecting)return
    if(!car.cycleRange())return notice('Slow to 5 km/h to shift range')
    idle=0;notice(car.range+'  ·  '+(car.lowRange?'Low range':car.rearDrive?'Rear-wheel drive':'Four-wheel drive'))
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
for(const [id,action] of Object.entries({rain:'rain',time:'time',period:'time',inspect:'inspect',back:'inspect',audio:'sound',cam:'camera',pause:'pause',range:'range',lock:'lock'})){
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
addEventListener('resize',()=>{gfx.resize();idle=0})
addEventListener('blur',()=>{
  input.clear()
  if(car.running&&!profile?.run&&!inspecting&&!picker.open)menu(true)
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
    if(!idle){
      if(inspecting)inspection.update()
      else view.update(car,rig.body,0)
      gfx.render()
      idle=1
    }
    requestAnimationFrame(frame)
    return
  }
  const moving=!!(cmd.gas||cmd.turn||cmd.brake||Math.abs(car.speed)+Math.abs(car.slide)>.01||Math.abs(car.vertical)>.08||view.dragging)
  if(winter||car.weather.water||car.weather.rain||car.weather.raining||scene.userData.flags||moving||car.line||profile||scene.userData.tide||gpu)idle=0
  const previous=car.gate,rolled=car.rolled
  const simStart=performance.now()
  accumulator+=dt
  while(accumulator>=tick){
    car.step(cmd,tick)
    effects.step(car,tick)
    accumulator-=tick
  }
  const stepMs=performance.now()-simStart
  if(car.finished)menu(true)
  else if(rolled!==car.rolled&&car.rolled)notice('Rolled over  ·  R to recover')
  else if(previous!==car.gate)notice('Checkpoint '+car.gate+' cleared')
  if(idle<3.5){
    idle+=dt
    rig.update(car,cmd,dt)
    cabin(car,view.mode===4||view.mode===6,now,cmd)
    recovery?.update(false)
    effects.update(car,dt)
    scene.userData.tide?.(dt)
    wetFinish(car.weather.rain,car.weather.water)
    light.update(dt)
    wipe?.(car.weather.rain,car.speed,dt)
    view.update(car,rig.body,dt)
    precipitation(car,dt,phase,camera)
    refreshMirrors(view.mode===4||view.mode===6,now)
    hud(car,camera,now)
    const renderStart=performance.now()
    gfx.render(dt,car.speed)
    profile?.frame(now,start,renderStart,stepMs,car)
    gfx.balance(dt,moving)
    $('load').hidden=true
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
