import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {PerspectiveCamera,Scene} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
globalThis.location={search:'?vehicle=scorpio&trail=mesa'}
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const {vehicle,vehicles}=await import('../src/catalog.js')
const {Car,offset}=await import('../src/sim.js')
const {landscape}=await import('../src/land.js')
const {attach,cableSpan}=await import('../src/recovery.js')
const {createVehicle}=await import('../src/vehicle.js')
const {followCamera}=await import('../src/camera.js')
const {nativeCabin}=await import('../src/cluster.js')

async function model(id){
  const data=await readFile('assets/'+id+'.glb')
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  return scene
}
test('Garage retains the original three, adds eleven vehicles and provides a fairlead on every model',()=>{
  assert.deepEqual(vehicles.filter(v=>!v.imported).map(v=>v.id),['kestrel','gannet','viper'])
  assert.equal(vehicles.length,14)
  assert.ok(vehicles.every(v=>v.fairlead>0&&v.id!=='thar'))
})
test('Scorpio-N instruments turn on the original pivots and the display reuses the LCD surface',async()=>{
  const truck=await model('scorpio')
  truck.userData.suspension=await model('ifs')
  const rig=createVehicle(truck),car=new Car()
  assert.ok(truck.getObjectByName('Independent suspension'))
  const [tach,speed]=rig.dial
  assert.ok(tach.children.length&&speed.children.length)
  assert.ok(rig.wheels.every(w=>w.children.length))
  const display=rig.parts.get('LCD_5')
  const before=rig.body.children.length
  globalThis.document={createElement:()=>({getContext:()=>({})})}
  try{nativeCabin(rig,vehicle)}finally{delete globalThis.document}
  assert.ok(display.material.dashboard)
  assert.equal(rig.body.children.length,before)
  rig.update(car,{},1)
  assert.ok(tach.quaternion.z<0)
  assert.equal(Math.abs(speed.quaternion.z),0)
  car.speed=110/3.6;car.rpm=3500
  rig.update(car,{},1)
  for(const dial of rig.dial)assert.ok(Math.abs(dial.quaternion.w-Math.cos(4.19/4))<.001)
  const camera=new PerspectiveCamera(55,16/9,.05,500),view=followCamera(camera,[],4)
  view.update(car,rig.body,1/60)
  assert.ok(Math.abs(rig.body.worldToLocal(camera.position.clone()).x-vehicle.eye[0])<1e-5)
  assert.equal(view.change(),'Showcase')
  assert.equal(view.change(),'Dashboard')
  assert.equal(view.change(),'Chase')
})
test('Holding, pausing and resuming the winch recovers from both shoulders without a reset',()=>{
  const car=new Car(landscape(new Scene()))
  for(const station of [0,40,125])for(const side of [-6,-4,4,6]){
    car.place(station,side)
    assert.ok(attach(car))
    const line=car.line
    const initial=cableSpan(car,line.tree).distance
    for(let i=0;i<85;i++)car.step({reel:true},1/120)
    assert.ok(line.wound>.3&&line.length<initial)
    car.step({},1/120)
    const held=line.length
    for(let i=0;i<25;i++)car.step({},1/120)
    assert.equal(line.length,held)
    assert.equal(line.rate,0)
    for(let i=0;i<120*22&&car.line;i++)car.step({reel:true},1/120)
    assert.equal(car.line,null)
    for(let i=0;i<240;i++)car.step({},1/120)
    assert.ok(Math.abs(offset(car.x,car.s))<1.8)
    assert.ok(car.s>0&&car.time>2)
  }
})
