import {readFile} from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'

globalThis.self=globalThis
globalThis.location={search:'?vehicle=roxx&trail=pine'}
globalThis.createImageBitmap=async()=>({width:1,height:1})
const {roxxCabin}=await import('../src/roxx-cabin.js')
const {importedRig}=await import('../src/imported-rig.js')
const {vehicle}=await import('../src/catalog.js')
const {Car}=await import('../src/sim.js')

test('ROXX tyres cover both shoulders through a full revolution and follow the correct pivots',async()=>{
  const data=await readFile('assets/roxx.glb')
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  const rig=importedRig(scene,vehicle)
  const tyres=scene.getObjectsByProperty('name','ROXX all-terrain tyre')
  assert.equal(tyres.length,5)
  const tyre=tyres[0]
  assert.ok(tyres.every(t=>t.geometry===tyre.geometry&&t.material.depthWrite&&!t.material.transparent))
  const ray=new T.Raycaster(),normal=new T.Vector3()
  // Test the shared casing in isolation. A wheel arch must never hide a gap.
  const rubber=new T.Mesh(tyre.geometry,tyre.material)
  for(let i=0;i<72;i++)for(const x of [-.113,0,.113]){
    const angle=2*Math.PI*i/72
    normal.set(0,Math.cos(angle),Math.sin(angle))
    ray.ray.origin.copy(normal).multiplyScalar(.50).setX(x)
    ray.ray.direction.copy(normal).negate()
    const hit=ray.intersectObject(rubber,false)[0]
    assert.ok(hit&&hit.distance<.13&&hit.distance>=.105,'Missing tread at '+x+' / '+i)
  }
  const c=new Car()
  c.contacts.forEach((w,i)=>{w.compression=.04*i;w.spin=i+1;w.steer=i<2?.37:0})
  rig.update(c,{},1/60)
  scene.updateMatrixWorld()
  for(const wheel of rig.wheels){
    assert.equal(wheel.getObjectByName(tyre.name).parent,wheel)
    assert.equal(wheel.parent.getObjectByName('ROXX axle end').parent,wheel.parent)
    assert.equal(wheel.parent.getObjectByName(wheel.name+'_9').parent,wheel.parent)
    const center=wheel.getObjectByName(wheel.name+'_16').geometry.boundingBox.getCenter(new T.Vector3())
    assert.ok(Math.hypot(center.y,center.z)<.0001)
  }
  assert.ok(rig.body.getObjectByName(tyre.name))
})

test('ROXX brake, running and reverse lights stay independent through rollback',async()=>{
  const data=await readFile('assets/roxx.glb')
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  const rig=importedRig(scene,vehicle),car=new Car(),lamps=new Map()
  rig.body.traverse(o=>{if(o.isMesh)lamps.set(o.material.name,o)})
  const intensity=name=>lamps.get(name).material.emissiveIntensity
  rig.body.updateWorldMatrix(true,true)
  for(const x of [-.484,.482]){
    const ray=new T.Raycaster(new T.Vector3(x,.998,-3),new T.Vector3(0,0,1))
    const hit=ray.intersectObject(rig.body,true).find(h=>!h.object.material.transparent)
    assert.equal(hit?.object,lamps.get('Lamp'),'headlight hidden behind housing')
  }
  for(const [name,faces] of [['Brake',444],['Stop strip',154],['ROXX reflectors',14]]){
    assert.equal(lamps.get(name).geometry.index.count,faces*3)
  }
  car.gear=1;car.speed=-1
  rig.update(car,{},1/60)
  assert.equal(intensity('Reverse'),0)
  assert.equal(intensity('Brake'),0)
  rig.setNight(1)
  assert.ok(intensity('Lamp')>1)
  const running=intensity('Brake')
  assert.ok(running>0)
  assert.equal(intensity('Stop strip'),0)
  rig.update(car,{brake:true},1/60)
  assert.ok(intensity('Brake')>running&&intensity('Stop strip')>running)
  assert.equal(lamps.get('ROXX reflectors').material.emissive.getHex(),0)
  car.gear=-1
  rig.update(car,{},1/60)
  assert.ok(intensity('Reverse')>1)
  assert.equal(intensity('Brake'),running)
  assert.equal(intensity('Stop strip'),0)
})

test('ROXX glass, wheel, displays and hazard control share a single fitted cabin',async()=>{
  const data=await readFile('assets/roxx.glb')
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  const {body,parts}=importedRig(scene,vehicle)
  const front=parts.get('Shell_2'),original=front.geometry.index.count
  const labels=[]
  const context=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    createRadialGradient:()=>({addColorStop(){}}),
    fillText(value){labels.push(value)}
  },{get:(o,k)=>o[k]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  let update
  try{update=roxxCabin(body)}finally{delete globalThis.document}
  const cabin=body.getObjectByName('Thar ROXX cabin')
  const wheel=cabin.getObjectByName('ROXX steering wheel')
  const driver=cabin.getObjectByName('ROXX · Driver display')
  const screen=cabin.getObjectByName('ROXX · Terrain monitor')
  const lamp=cabin.getObjectByName('ROXX · Hazard switch')
  const lighting=cabin.getObjectByName('ROXX · Light guides')
  const buckle=cabin.getObjectByName('ROXX · Belt release')
  assert.ok(cabin.getObjectByName('ROXX · Perforated hide').material.bumpMap)
  assert.notEqual(lamp.material,buckle.material)
  const c=new Car()
  c.gear=3;c.speed=15;c.steer=.37;c.hazardLit=true
  update(c,true,1000,{gas:.55})
  assert.equal(front.geometry.index.count,original-36)
  assert.ok(front.visible&&parts.get('Shell_24').visible)
  assert.equal(parts.get('Shell_5').visible,false)
  assert.ok(Math.abs(wheel.position.x-vehicle.eye[0])<.001)
  assert.equal(wheel.rotation.z,-.37*2.45)
  assert.ok(labels.includes(54)&&labels.includes('PINE DIVIDE')&&labels.includes('D3')&&labels.includes('4H'))
  assert.ok(labels.includes('Drive Info')&&labels.includes('Trip A'))
  assert.ok(lamp.material.emissiveIntensity>1)
  const day=lighting.material.emissiveIntensity,belt=buckle.material.emissiveIntensity
  const version=driver.material.map.version
  update(c,true,1010)
  assert.equal(driver.material.map.version,version)
  c.hazardLit=false
  update(c,false,1015)
  assert.ok(driver.material.map.version>version)
  assert.ok(lamp.material.emissiveIntensity<.1)
  assert.equal(buckle.material.emissiveIntensity,belt)
  update(c,false,1020,{brake:true},1)
  assert.ok(labels.includes('P'))
  assert.ok(lighting.material.emissiveIntensity>day)
  assert.equal(parts.get('Shell_5').visible,true)
  assert.equal(driver.material.map.colorSpace,T.SRGBColorSpace)
  assert.equal(screen.material.map.colorSpace,T.SRGBColorSpace)
  let calls=0
  cabin.traverse(o=>{
    if(!o.isMesh)return
    calls++
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.ok(calls<=40)
  body.updateMatrixWorld(true)
  update(c,true,2000)
  const eye=new T.Vector3().fromArray(vehicle.eye)
  const ray=new T.Raycaster(eye,new T.Vector3(0,0,-1),.01,1)
  assert.equal(ray.intersectObject(front,false).length,0)
})
