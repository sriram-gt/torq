import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

globalThis.location={search:'?vehicle=thar&trail=kiln'}
const {vehicle}=await import('../src/catalog.js')
const {Car}=await import('../src/sim.js')
const {createVehicle}=await import('../src/vehicle.js')
const {followCamera}=await import('../src/camera.js')
const {attach,cableSpan,nose}=await import('../src/recovery.js')

test('Thar camera sits on the right and the springs meet the pistons through axle articulation',async()=>{
  const data=await readFile(new URL('../assets/thar.glb',import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  const rig=createVehicle(scene),car=new Car(),camera=new PerspectiveCamera(55,16/9,.05,500)
  const view=followCamera(camera,[],4)
  car.pitch=.21;car.roll=-.18
  for(const travel of [-.16,0,.16]){
    car.contacts.forEach((wheel,i)=>wheel.compression=(i===0||i===3)?travel:-travel)
    rig.update(car,{},1/60)
    view.update(car,rig.body,1/60)
    const eye=rig.body.worldToLocal(camera.position.clone())
    assert.ok(Math.abs(eye.x-.402)<1e-5)
    for(const wheel of rig.wheels){
      const spring=scene.getObjectByName(wheel.name+'Spring')
      const top=spring.localToWorld(new Vector3(0,spring.userData.span,0))
      const piston=scene.getObjectByName(wheel.name+'Piston')
      assert.ok(top.distanceTo(piston.getWorldPosition(new Vector3()))<1e-5)
    }
  }
  assert.equal(view.change(),'Showcase')
  assert.equal(view.change(),'Dashboard')
  view.update(car,rig.body,1/60)
  assert.ok(Math.abs(rig.body.worldToLocal(camera.position.clone()).x)<.03)
  assert.equal(view.change(),'Chase')
})

test('Thar winch pulls from the raised fairlead at idle',()=>{
  const car=new Car([])
  assert.equal(vehicle.id,'thar')
  const tree={x:car.x+14*Math.sin(car.angle),s:car.s+14*Math.cos(car.angle),y:car.y+1.092,r:.28,anchor:true}
  car.obstacles.push(tree)
  const span=cableSpan(car,tree)
  assert.ok(Math.abs(span.rise)<1e-6)
  assert.ok(Math.abs(span.distance-(14-nose))<1e-6)
  assert.ok(attach(car))
  for(let i=0;i<120;i++)car.step({reel:true},1/120)
  assert.ok(cableSpan(car,tree).distance<span.distance-.8)
})
