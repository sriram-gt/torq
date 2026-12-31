// Launch in a fresh process per pairing to match a new browser drive.
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const [model,route]=process.argv.slice(2)
globalThis.location={search:'?vehicle='+model+'&trail='+route}
const {vehicle,trail}=await import('../src/catalog.js')
const {Car,dir,road,offset,clamp}=await import('../src/sim.js')
const {landscape}=await import('../src/land.js')
const {createVehicle}=await import('../src/vehicle.js')
assert.equal(vehicle.id,model)
assert.equal(trail.id,route)
const bytes=await readFile('assets/'+model+'.glb')
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const rig=createVehicle(scene)
const c=new Car(landscape(new Scene()))
const {anchors}=await import('../src/recovery.js')
const trees=c.obstacles.filter(o=>o.anchor)
assert.ok(trees.length>10)
if(vehicle.id!=='kestrel')assert.deepEqual(anchors(c),[])
let deviation=0
for(let i=0;i<120*112&&!c.finished;i++){
  const look=5.3*Math.cos(dir(c.s))
  const turn=clamp((Math.atan2(road(c.s+look)-c.x,look)-c.angle)*2.9,-1,1)
  const cmd={gas:c.speed<8?1:0,turn,brake:c.speed>10}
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
