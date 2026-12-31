import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {PerspectiveCamera,ShaderLib,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {inspectionCamera} from '../src/camera.js'
import {applyFinishes} from '../src/finishes.js'
import {createVehicle} from '../src/vehicle.js'
import {Car} from '../src/sim.js'

async function load(){
  const data=await readFile(new URL('../assets/kestrel.glb',import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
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
  assert.equal(m['Stop strip'].emissiveIntensity,0)
  const normal=m.Brake.emissiveIntensity
  rig.update(car,{brake:true},1/60)
  assert.ok(m.Brake.emissiveIntensity>normal&&m['Stop strip'].emissiveIntensity>1)
  assert.equal(m.Reverse.emissiveIntensity,0)
  rig.update(car,{gas:-1},1/60)
  assert.ok(m.Reverse.emissiveIntensity>1)
  rig.setNight(false)
  assert.ok(beams.every(o=>o.intensity===0))
  assert.ok(m.Reverse.emissiveIntensity>1)
})

test('Clearcoat and surface detail survive glTF export and tire deformation',async()=>{
  const {scene,materials:m,rig}=await load()
  applyFinishes(scene)
  assert.ok(m['Saffron enamel'].clearcoat>.8)
  assert.ok(m['Brushed skid alloy'].metalness>.8)
  assert.ok(m['Heat stained stainless'].roughness<m['Cast iron'].roughness)
  let tread
  rig.wheels[0].traverse(o=>{if(o.material?.name==='Tread')tread=o.material})
  const shader={...ShaderLib.standard,uniforms:{}}
  tread.onBeforeCompile(shader)
  assert.ok(shader.uniforms.tireLoad&&shader.uniforms.finishMap)
  assert.equal(shader.fragmentShader.match(/uniform sampler2D finishMap/g).length,1)
})

test('Road wheel rotors spin independently of the calipers and the spare',async()=>{
  const {scene,rig,car}=await load()
  const before=rig.wheels.map(w=>{
    const rotor=scene.getObjectByName(w.name+'Rotor')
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
  assert.equal(scene.getObjectByName('Spare').children.length,1)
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
