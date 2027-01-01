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
  const c=new Car()
  c.gear=3;c.speed=15;c.steer=.37;c.hazardLit=true
  update(c,true,1000,{gas:.55})
  assert.equal(front.geometry.index.count,original-36)
  assert.ok(front.visible&&parts.get('Shell_24').visible)
  assert.equal(parts.get('Shell_5').visible,false)
  assert.ok(Math.abs(wheel.position.x-vehicle.eye[0])<.001)
  assert.equal(wheel.rotation.z,-.37*2.45)
  assert.ok(labels.includes(54)&&labels.includes('PINE DIVIDE')&&labels.includes('D3   4H'))
  assert.ok(lamp.material.emissiveIntensity>1)
  const version=driver.material.map.version
  update(c,true,1010)
  assert.equal(driver.material.map.version,version)
  c.hazardLit=false
  update(c,false,1015)
  assert.ok(driver.material.map.version>version)
  assert.ok(lamp.material.emissiveIntensity<.1)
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
