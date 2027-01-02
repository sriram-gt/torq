import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
globalThis.location={search:'?trail=kiln'}
const {Car,road,dir,clamp}=await import('../src/sim.js')
const {Weather}=await import('../src/moisture.js')
const {edgeFlags}=await import('../src/flags.js')

test('Saturation builds after rain begins, soil ruts when slipping and dries slowly',()=>{
  const weather=new Weather()
  const w={grounded:true,load:6000,slip:.85}
  const sample=(weights,dt=0)=>weather.sample(w,1,0,1,weights,dt)
  sample([0,0,0])
  assert.equal(w.mud,0)
  weather.raining=true
  weather.advance(.5)
  assert.ok(weather.rain>0&&weather.rain<1)
  for(let i=0;i<3600;i++)weather.advance(1/120)
  sample([0,0,0])
  const mud=w.mud,wet=w.wet
  assert.ok(mud>.65)
  sample([0,1,0])
  assert.ok(w.mud<mud*.25&&w.wet<wet)
  sample([0,0,1])
  assert.equal(w.mud,0)
  assert.ok(w.wet>0)
  for(let i=0;i<100;i++)sample([0,0,0],1/120)
  assert.ok(w.rut>.018&&w.rut<=.06)
  weather.raining=false
  for(let i=0;i<600;i++)weather.advance(1/120)
  sample([0,0,0])
  assert.equal(weather.rain,0)
  assert.ok(w.mud>0&&weather.water<1)
  weather.advance(120)
  sample([0,0,0])
  assert.equal(w.mud+w.wet+w.rut,0)
  assert.equal(weather.ruts.size,0)
})

test('Rear drive excludes both front hubs even with the axle locked',()=>{
  const c=new Car()
  assert.equal(c.range,'4H')
  c.cycleRange()
  assert.equal(c.range,'4L')
  c.cycleRange()
  assert.equal(c.range,'2H')
  c.locked=true
  c.step({gas:1},1/120)
  assert.ok(c.contacts.every(w=>w.v>0?w.driveTorque===0:w.driveTorque>0))
  c.speed=6
  assert.equal(c.cycleRange(),false)
  c.recover()
  assert.equal(c.range,'2H')
  c.cycleRange()
  c.step({gas:1},1/120)
  assert.ok(c.contacts.every(w=>w.driveTorque>0))
})

test('High range can couple moving axles but low range and spinning wheels are interlocked',()=>{
  const c=new Car()
  c.gear=3;c.speed=10
  for(const w of c.contacts)w.omega=26
  assert.equal(c.selectRange('2H'),true)
  assert.equal(c.gear,3)
  c.step({gas:.6},1/120)
  assert.ok(c.contacts.every(w=>w.v>0?w.driveTorque===0:w.driveTorque>0))
  assert.equal(c.selectRange('4L'),false)
  c.contacts[2].omega+=35
  assert.equal(c.selectRange('4H'),false)
  c.contacts[2].omega-=35
  assert.ok(c.cycleRange())
  assert.equal(c.range,'4H')
  c.step({gas:.6},1/120)
  const [a,b,d,e]=c.contacts
  assert.ok(c.contacts.every(w=>w.driveTorque>0))
  assert.ok(Math.abs(a.omega+b.omega-d.omega-e.omega)<1e-8)
  assert.ok(c.cycleRange())
  assert.equal(c.range,'2H')
  c.speed=20
  assert.equal(c.selectRange('4H'),false)
  c.recover()
  assert.ok(c.selectRange('4L'))
  c.slide=2
  assert.equal(c.selectRange('2H'),false)
  assert.equal(c.range,'4L')
})

test('Rolling back under forward throttle keeps first gear until reverse is requested',()=>{
  const car=new Car()
  car.step({gas:1},1/120)
  car.speed=-2
  car.step({gas:1},1/120)
  assert.equal(car.gear,1)
  car.step({},1/120)
  assert.equal(car.gear,1)
  car.step({gas:-1},1/120)
  assert.equal(car.gear,-1)
  car.step({gas:1},1/120)
  assert.equal(car.gear,-1)
  for(let i=0;i<240&&car.speed<.5;i++)car.step({gas:1},1/120)
  assert.ok(car.speed>=.5&&car.gear===1)
})

test('Sunken Kiln acceleration uses all five gears and falls off in saturated dirt',()=>{
  function run(wet){
    const c=new Car(),gears=new Set()
    c.weather=new Weather(wet)
    if(wet)c.weather.water=1
    let launch
    for(let i=0;i<1200;i++){
      const look=Math.max(6,c.speed*.53)*Math.cos(dir(c.s))
      const turn=clamp((Math.atan2(road(c.s+look)-c.x,look)-c.angle)*2.6,-1,1)
      c.step({gas:1,turn},1/120)
      gears.add(c.gear)
      if(i===359)launch=c.speed
    }
    return {launch,gears,c}
  }
  const dry=run(false),wet=run(true)
  assert.deepEqual([...dry.gears],[1,2,3,4,5])
  assert.ok(wet.launch<dry.launch*.8&&wet.c.weather.ruts.size>0)
  const c=dry.c
  for(let i=0;i<600&&c.speed>6;i++)c.step({gas:-1},1/120)
  assert.ok(c.gear>0&&c.gear<4)
})
test('Edge flags keep their 1.20 m height, animate and stream with the route',()=>{
  const scene=new Scene()
  const update=edgeFlags(scene)
  const mesh=scene.getObjectByName('Route pennants')
  mesh.geometry.computeBoundingBox()
  assert.ok(Math.abs(mesh.geometry.boundingBox.max.y-1.2)<.001)
  const initial=mesh.geometry.attributes.position.array.slice()
  update(0,1/60)
  assert.equal(mesh.visible,true)
  assert.notDeepEqual(initial,mesh.geometry.attributes.position.array)
  update(-500,1/60)
  assert.ok(scene.children.every(m=>!m.visible))
})
