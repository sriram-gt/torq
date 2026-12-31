// Launch in a fresh process per pairing to match a new browser drive.
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const [model,route]=process.argv.slice(2)
globalThis.location={search:'?vehicle='+model+'&trail='+route}
const {vehicle,trail,winter}=await import('../src/catalog.js')
const {drive}=await import('../src/profile.js')
const {Weather}=await import('../src/moisture.js')
const {Car,offset}=await import('../src/sim.js')
const {landscape}=await import('../src/land.js')
const {createVehicle}=await import('../src/vehicle.js')
assert.equal(vehicle.id,model)
assert.equal(trail.id,route)
const bytes=await readFile('assets/'+model+'.glb')
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const rig=createVehicle(scene)
const c=new Car(landscape(new Scene()))
if(winter){
  const {surfaceAt}=await import('../src/surfaces.js')
  const found=new Set()
  for(let s=0;s<trail.gates.at(-1);s+=4)found.add(surfaceAt(trail.path.road(s),s))
  assert.ok(found.has('ice')&&found.has('snow'))
  assert.equal(new Weather(true).raining,false)
}
const {anchors}=await import('../src/recovery.js')
const trees=c.obstacles.filter(o=>o.anchor)
assert.ok(trees.length>10)
if(!vehicle.fairlead)assert.deepEqual(anchors(c),[])
let deviation=0
for(let i=0;i<120*(trail.km?1800:112)&&!c.finished;i++){
  const cmd=drive(c)
  c.step(cmd,1/120)
  if(i%12===0)rig.update(c,cmd,.1)
  deviation=Math.max(deviation,Math.abs(offset(c.x,c.s)))
}
console.log(model,route,'gates',c.gate,'at',c.s.toFixed(1),'time',c.time.toFixed(1),'deviation',deviation.toFixed(2))
assert.ok(c.finished&&c.gate===trail.gates.length&&deviation<3.5)
assert.ok(Number.isFinite(rig.body.position.y))
c.restart()
assert.equal(c.s,0)
assert.equal(c.gate,0)
if(route==='ford'&&(model==='buggy'||model==='xuv')){
  // Approach the same submerged step with the actual rig and all scenery.
  const rock=c.obstacles.find(o=>o.step)
  c.place(rock.s-5*rock.cos)
  assert.ok(c.cycleRange())
  c.locked=true
  let lift=0
  for(let i=0;i<960&&!c.blockedRock&&c.s<rock.s+5;i++){
    const turn=(Math.atan2(trail.path.road(c.s+3.5)-c.x,3.5)-c.angle)*2.8
    c.step({gas:Math.max(0,Math.min(.62,.2+(1.8-c.speed)*.41)),turn},1/120)
    lift=Math.max(lift,...c.contacts.map(w=>w.lift))
  }
  if(model==='xuv'){
    assert.equal(lift,0)
    assert.equal(c.blockedRock,rock)
    assert.ok(c.s<rock.s)
  }else{
    assert.ok(lift>.25&&c.s>rock.s+4.9)
    assert.equal(c.mount,null)
  }
}
