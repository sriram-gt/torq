import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {Object3D,PerspectiveCamera,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {followCamera} from '../src/camera.js'
import {updateVehicle} from '../src/dynamics.js'
import {controls} from '../src/input.js'
import {Car,checkpoints,clamp,dir,ground,offset,road} from '../src/sim.js'
import {createVehicle} from '../src/vehicle.js'

const dt=1/120
function ticks(car,count,cmd={}){
  for(let i=0;i<count;i++)car.step(cmd,dt)
}

test('Three loads the truck and its steering and suspension links keep both mounting points',async()=>{
  const bytes=await readFile(new URL('../assets/kestrel.glb',import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  const get=name=>scene.getObjectByName(name)
  const rig=createVehicle(scene)
  const ends=[]
  // Measure in the mounting frame so the checks survive simultaneous yaw, roll and wheel travel.
  function link(name,start,end){
    const part=get(name)
    for(const [frame,y] of [[get(start),0],[get(end),part.userData.span]]){
      const eye=()=>frame.worldToLocal(part.localToWorld(new Vector3(0,y,0)))
      ends.push({name,eye,rest:eye()})
    }
  }
  link('TieRod','FLKnuckle','FRKnuckle')
  link('DragLink','Body','FRKnuckle')
  for(const axle of ['F','R']){
    link(axle+'Shaft',axle+'Axle','Body')
    for(const side of ['L','R'])for(const part of ['Spring','Upper','Lower']){
      link(axle+side+part,axle+'Axle','Body')
    }
  }
  const c=new Car(),cmd={gas:1,turn:.5}
  ticks(c,60,cmd)
  rig.update(c,cmd,dt)
  assert.ok(c.contacts[1].steer>c.contacts[0].steer&&c.contacts[0].steer>0)
  assert.ok(Math.abs(get('FLSpring').scale.y-get('FRSpring').scale.y)>.02)
  for(const {name,eye,rest} of ends)assert.ok(eye().distanceTo(rest)<1e-5,name+' detached')
  for(const wheel of rig.wheels){
    const id=wheel.name,spring=get(id+'Spring')
    assert.ok(wheel.position.equals(get(id+'Knuckle').position))
    assert.ok(get(id+'Damper').position.equals(spring.position))
    const top=spring.localToWorld(new Vector3(0,spring.userData.span,0))
    assert.ok(top.distanceTo(get(id+'Piston').getWorldPosition(new Vector3()))<1e-5)
  }
})

test('Camera recentres after orbit, avoids a tower and leaves the hood during a rollover',()=>{
  const c=new Car(),body=new Object3D(),camera=new PerspectiveCamera(53,16/9,.1,500)
  const obstacles=[],view=followCamera(camera,obstacles)
  c.running=true
  const update=()=>view.update(c,body,1/60)
  const depth=()=>Math.hypot(camera.position.x-c.x,camera.position.z+c.s)
  update()
  const chase=camera.position.clone()
  view.drag(160)
  for(let i=0;i<30;i++)update()
  assert.ok(camera.position.distanceTo(chase)>4)
  view.release()
  for(let i=0;i<240;i++)update()
  assert.ok(camera.position.distanceTo(chase)<.01)
  obstacles.push({x:chase.x*1.4,s:-chase.z*1.4,r:6})
  update()
  assert.ok(depth()<5&&camera.position.y>ground(camera.position.x,-camera.position.z))
  obstacles.length=0
  assert.equal(view.change(),'Wide');update();assert.ok(depth()>10)
  assert.equal(view.change(),'Hood');update();assert.ok(depth()<2)
  c.rolled=true
  update()
  assert.ok(depth()>5)
  c.rolled=false
  assert.equal(view.change(),'Spotter');update();assert.ok(depth()>4&&depth()<6)
  assert.equal(view.change(),'Cabin');update();assert.ok(depth()<1)
  assert.equal(view.change(),'Chase');update();assert.ok(camera.position.distanceTo(chase)<1e-5)
})

test('Coarse control frames give the same turn, grip and braking as fixed ticks',()=>{
  const a=new Car(),b=new Car()
  for(const cmd of [{gas:1,turn:1},{gas:1,turn:-1},{brake:true},{gas:-1,turn:.5}]){
    for(let i=0;i<15;i++){
      a.step(cmd,1/20)
      ticks(b,6,cmd)
    }
    assert.ok([a.x,a.y,a.s,a.pitch,a.roll,a.speed].every(Number.isFinite))
    assert.deepEqual(a,b)
  }
})

test('Keyboard, touch and gamepad inputs release cleanly across focus changes and reconnects',t=>{
  const listeners=new EventTarget()
  const dispatch=(name,props)=>listeners.dispatchEvent(Object.assign(new Event(name),props))
  const button={dataset:{code:'KeyW'},setPointerCapture(){}}
  const pad={index:0,mapping:'standard',connected:true,axes:[.1,0,0,0],
    buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
  const globals={document:{hidden:false,querySelectorAll:()=>[button]},
    navigator:{getGamepads:()=>[null,pad]},addEventListener:listeners.addEventListener.bind(listeners)}
  for(const [name,value] of Object.entries(globals)){
    const original=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{configurable:true,value})
    t.after(()=>{
      if(original)Object.defineProperty(globalThis,name,original)
      else delete globalThis[name]
    })
  }
  const presses=[]
  const input=controls({},{
    lock:()=>presses.push('lock'),range:()=>presses.push('range'),release(){},
    pause(){presses.push('pause');input.clear()}
  })
  const idle={turn:0,gas:0,brake:false}
  pad.buttons[2].pressed=true
  pad.buttons[7].value=.03
  assert.deepEqual(input.read(),idle)
  assert.deepEqual(presses,[])
  dispatch('keydown',{code:'KeyL'})
  dispatch('keydown',{code:'KeyL',repeat:true})
  dispatch('keydown',{code:'ArrowLeft'})
  button.onpointerdown({pointerId:1})
  assert.deepEqual(input.read(),{turn:-1,gas:1,brake:false})
  button.onlostpointercapture()
  assert.equal(input.read().gas,0)
  dispatch('blur')
  pad.axes[0]=.575
  pad.buttons[7].value=1
  assert.deepEqual(input.read(),idle)
  dispatch('focus')
  assert.ok(Math.abs(input.read().turn-.5)<1e-6)
  assert.equal(input.read().gas,1)
  pad.buttons[2].pressed=false
  input.read()
  pad.buttons[2].pressed=true
  input.read()
  pad.connected=false
  assert.deepEqual(input.read(),idle)
  pad.connected=true
  input.read()
  // Start takes priority over a simultaneous range change, even if pausing clears inputs.
  pad.buttons[9].pressed=pad.buttons[4].pressed=true
  input.read()
  input.read()
  assert.deepEqual(presses,['range','lock','pause'])
})

test('All four route surfaces affect tire slip and acceleration on otherwise identical ground',()=>{
  const result={}
  for(const [surface,s] of Object.entries({dirt:10,sand:30,gravel:55,rock:78})){
    const c=new Car()
    c.place(s)
    assert.ok(c.contacts.every(w=>w.surface===surface))
    // Keep the sampled material but remove grades and bumps for the tire comparison.
    c.y=c.pitch=c.roll=c.bank=c.incline=0
    for(const w of c.contacts)Object.assign(w,{height:0,terrain:0,rise:0,right:w.u,forward:w.v})
    for(let i=0;i<120;i++)updateVehicle(c,{gas:1},dt)
    result[surface]={speed:c.speed,slip:c.contacts[0].slip}
  }
  const {rock,dirt,gravel,sand}=result
  assert.ok(rock.speed>dirt.speed&&dirt.speed>gravel.speed&&gravel.speed>sand.speed)
  assert.ok(rock.slip<dirt.slip&&dirt.slip<gravel.slip&&gravel.slip<sand.slip)
})

test('Low range increases launch torque and limits speed while high range upshifts',()=>{
  const high=new Car(),low=new Car()
  high.locked=low.locked=true
  low.lowRange=true
  for(const c of [high,low])ticks(c,60,{gas:1})
  assert.ok(low.speed>high.speed+.5)
  for(const c of [high,low])ticks(c,300,{gas:1})
  assert.ok(high.gear>=2&&high.speed>10)
  assert.ok(low.speed>4&&low.speed<6.5&&low.gear<=2)
})

function crawl(start,end,locked){
  const c=new Car()
  c.place(start)
  c.lowRange=true
  c.locked=locked
  const initial=c.y
  let flex=0,spread=0,lifted=false,pitch=0
  for(let n=0;n<1200&&c.s<end;n++){
    const look=4*Math.cos(dir(c.s))
    const turn=clamp((Math.atan2(road(c.s+look)-c.x,look)-c.angle)*2.7,-1,1)
    c.step({turn,gas:1},dt)
    assert.ok(!c.rolled&&Math.abs(offset(c.x,c.s))<1.5)
    const omega=c.contacts.map(w=>w.omega)
    spread=Math.max(spread,Math.max(...omega)-Math.min(...omega))
    for(const i of [0,2])flex=Math.max(flex,Math.abs(c.contacts[i].compression-c.contacts[i+1].compression))
    lifted||=c.contacts.some(w=>!w.grounded)&&c.contacts.some(w=>w.grounded)
    pitch=Math.max(pitch,c.pitch)
  }
  assert.ok(c.s>=end,'stalled before '+end+' m')
  return {flex,spread,lifted,pitch,gain:c.y-initial}
}
test('Rock shelves lift individual tires and locking eliminates wheel speed differences',()=>{
  const open=crawl(68,95,false),locked=crawl(68,95,true)
  assert.ok(open.lifted&&locked.lifted&&locked.flex>.2)
  assert.ok(open.spread>5)
  assert.equal(locked.spread,0)
})
test('The sandstone climb is driveable from rest in locked low range',()=>{
  const climb=crawl(317,345,true)
  assert.ok(climb.gain>7&&climb.pitch>.35)
})

test('A 1.2 m drop unloads the tires, compresses the suspension and settles',()=>{
  const c=new Car(),weight=c.normal
  c.y+=1.2
  for(const w of c.contacts)w.height+=1.2
  ticks(c,30)
  assert.ok(c.normal===0&&c.vertical< -1)
  let peak=0
  for(let i=0;i<330;i++){
    c.step({},dt)
    peak=Math.max(peak,c.normal)
    for(const w of c.contacts)assert.ok(w.compression>=-.25&&w.compression<=.19&&w.load>=0)
  }
  assert.ok(peak>2*weight)
  assert.ok(Math.abs(c.normal-weight)<.05*weight&&Math.abs(c.vertical)<.03)
})

test('Roof impacts settle on the shell and recovery preserves the run and transfer case',()=>{
  const c=new Car()
  c.place(checkpoints[0])
  c.locked=c.lowRange=true
  ticks(c,60,{gas:1})
  c.roll=Math.PI;c.y+=1.25;c.rollVelocity=1.2
  c.sample()
  ticks(c,600)
  assert.ok(c.rolled&&c.skid>0&&c.normal===0)
  assert.ok(Math.abs(c.vertical)<.02&&Math.abs(c.rollVelocity)<.02)
  const time=c.time
  c.recover()
  assert.ok(!c.rolled&&c.running&&c.locked&&c.lowRange)
  assert.ok(c.contacts.every(w=>w.grounded&&w.omega===0))
  assert.equal(c.s,checkpoints[0])
  assert.equal(c.time,time)
  c.restart()
  assert.ok(!c.lowRange&&!c.locked)
})
