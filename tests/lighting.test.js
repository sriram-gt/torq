import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {PerspectiveCamera,ShaderLib,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
import {inspectionCamera} from '../src/camera.js'
import {applyFinishes} from '../src/finishes.js'
import {createVehicle} from '../src/vehicle.js'
import {Car} from '../src/sim.js'

async function load(){
  const data=await readFile(new URL('../assets/scorpio.glb',import.meta.url))
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  const rig=createVehicle(scene),car=new Car()
  rig.update(car,{},1/60)
  const materials={}
  scene.traverse(o=>{if(o.isMesh)materials[o.material.name]=o.material})
  return {scene,rig,car,materials}
}

test('Headlights follow the body and rear signals respond independently of time of day',async()=>{
  const {rig,materials:m,car}=await load()
  const beams=rig.body.children.filter(o=>o.isSpotLight&&o.position.z<0)
  assert.equal(beams.length,2)
  assert.ok(beams.every(o=>!o.intensity&&o.target.parent===rig.body))
  rig.setNight(true)
  assert.ok(beams.every(o=>o.intensity>0&&o.target.position.y<o.position.y))
  assert.ok(m.Lamp.emissiveIntensity>1)
  const normal=m.Brake.emissiveIntensity
  rig.update(car,{brake:true},1/60)
  assert.ok(m.Brake.emissiveIntensity>normal)
  assert.equal(m.Reverse.emissiveIntensity,0)
  car.speed=-.6
  car.step({gas:1},1/120)
  rig.update(car,{gas:1},1/60)
  assert.equal(m.Reverse.emissiveIntensity,0)
  car.step({gas:-1},1/120)
  rig.update(car,{gas:-1},1/60)
  assert.ok(m.Reverse.emissiveIntensity>1)
  rig.setNight(false)
  assert.ok(beams.every(o=>o.intensity===0))
  assert.ok(m.Reverse.emissiveIntensity>1)
})

test('Scorpio-N paint and glazing retain their surface and rain shaders',async()=>{
  const {scene,materials:m}=await load()
  applyFinishes(scene)
  const enamel=m['Body enamel']
  assert.ok(enamel.roughness<.3&&enamel.metalness>.3)
  assert.ok(m.Tint.transparent&&!m.Tint.depthWrite)
  assert.ok(enamel.surfaceDetail.beads&&m.Tint.surfaceDetail.glass)
  const shader={...ShaderLib.standard,uniforms:{}}
  enamel.onBeforeCompile(shader)
  assert.ok(shader.uniforms.finishMap)
  assert.equal(shader.fragmentShader.match(/uniform sampler2D finishMap/g).length,1)
})

test('Road wheels spin independently of their steering knuckles',async()=>{
  const {scene,rig,car}=await load()
  const before=rig.wheels.map(w=>{
    const rotor=w.children.find(o=>o.isMesh)
    const upright=scene.getObjectByName(w.name+'Knuckle')
    assert.equal(rotor.parent,w)
    return {rotor,upright,point:rotor.localToWorld(new Vector3(0,.15,0)),q:upright.quaternion.clone()}
  })
  for(const contact of car.contacts)contact.spin+=Math.PI/2
  rig.update(car,{},1/60)
  for(const {rotor,upright,point,q} of before){
    assert.ok(Math.abs(point.distanceTo(rotor.localToWorld(new Vector3(0,.15,0)))-.15*Math.SQRT2)<1e-5)
    assert.ok(q.equals(upright.quaternion))
  }
})

test('Full chassis stays framed after switching to a portrait viewport',async()=>{
  const {scene,rig}=await load()
  const camera=new PerspectiveCamera(53,16/9,.09,1400)
  const inspector=inspectionCamera(camera,scene,rig.body)
  inspector.select(0)
  inspector.update()
  camera.aspect=390/844
  camera.fov=66
  camera.updateProjectionMatrix()
  inspector.update()
  for(const wheel of rig.wheels){
    const p=wheel.getWorldPosition(new Vector3()).project(camera)
    assert.ok(Math.abs(p.x)<.8&&Math.abs(p.y)<.8)
  }
})

test('Inspection targets both axle centres without moving a rolled vehicle',async()=>{
  const {scene,rig,car}=await load()
  car.roll=Math.PI
  car.angle=.8
  rig.update(car,{},1/60)
  const camera=new PerspectiveCamera(53,16/9,.09,1400)
  const before=rig.body.quaternion.clone()
  const view=inspectionCamera(camera,scene,rig.body)
  for(const [index,name] of [[1,'FAxle'],[2,'RAxle']]){
    view.select(index)
    view.drag(30,14)
    view.zoom(-.1)
    view.update()
    const p=scene.getObjectByName(name).getWorldPosition(new Vector3()).project(camera)
    assert.ok(Math.hypot(p.x,p.y)<1e-5&&Math.abs(p.z)<1)
  }
  assert.ok(rig.body.quaternion.equals(before))
})
