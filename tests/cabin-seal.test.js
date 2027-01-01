import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Scene,ShaderLib,Vector3,Matrix4} from 'three'
import {cabinSeal} from '../src/cabin-seal.js'

globalThis.location={search:'?trail=ford&vehicle=roxx'}
const {vehicles,vehicle}=await import('../src/catalog.js')
const {watercourse}=await import('../src/watercourse.js')
const {makeEffects}=await import('../src/effects.js')
const {Car}=await import('../src/sim.js')

test('Cabin limits follow each enclosed body through pitch, roll and yaw',()=>{
  const sealed=vehicles.filter(v=>cabinSeal(v))
  assert.deepEqual(sealed.map(v=>v.id),['scorpio','roxx','xuv','lc300','fortuner','hilux','wrangler'])
  const truck=new Group(),body=new Group()
  truck.add(body)
  for(const v of sealed){
    const seal=cabinSeal(v)
    const at=(x,y,z)=>{
      const p=body.localToWorld(new Vector3(x,y,z))
      return seal.clearance({x:p.x,y:p.y,s:-p.z})
    }
    for(const [yaw,pitch,roll] of [[0,0,0],[1.6,.29,-.36],[-2.78,-.41,.28]]){
      truck.position.set(24,8,-2176)
      truck.rotation.y=yaw
      body.rotation.set(pitch,0,roll,'ZXY')
      body.position.set(0,-v.radius,0).applyQuaternion(body.quaternion).add(new Vector3(0,v.radius,0))
      seal.update(body)
      assert.ok(at(...v.eye)<0,v.id+' driver')
      assert.ok(at(-v.eye[0],.65,v.eye[2]-.38)<0,v.id+' passenger feet')
      assert.ok(at(.35,.85,.8)<0,v.id+' second row')
      assert.ok(at(0,.18,.1)>0&&at(0,2.1,.1)>0,v.id+' below floor and above roof')
      assert.ok(at(v.track+.17,.52,0)>0&&at(-v.track-.17,.52,0)>0,v.id+' outside doors')
      if(v.id==='hilux')assert.ok(at(0,.95,1.57)>0,'pickup bed stays exposed')
    }
  }
})

test('Even the stretched corners of mist from wet tyres stay outside the footwells',()=>{
  const scene=new Scene(),body=new Group(),car=new Car()
  body.name='Body_mesh'
  car.place(20)
  car.speed=8
  body.position.set(car.x,car.y,-car.s)
  body.rotation.y=-car.angle
  const seal=scene.userData.cabinSeal=cabinSeal(vehicle)
  seal.update(body)
  const effects=makeEffects(scene,body,{stamp(){}})
  const mist=scene.getObjectByName('Windblown dust').geometry
  const a=mist.attributes.centerSize
  let active=0
  for(const w of car.contacts)w.wet=1
  for(let i=0;i<30;i++){
    effects.step(car,1/30)
    effects.update(car,1/30)
    for(let j=0;j<mist.instanceCount;j++){
      const clearance=seal.clearance({x:a.getX(j),y:a.getY(j),s:-a.getZ(j)})
      assert.ok(clearance>=a.getW(j)*1.09/Math.SQRT2-.00001)
      active++
    }
  }
  assert.ok(active>0)
})

test('Stream tiles share the moving exclusion and active droplets remain outside it',()=>{
  const scene=new Scene(),car=new Car(),body=new Group()
  const seal=scene.userData.cabinSeal=cabinSeal(vehicle)
  watercourse(scene)
  const drops=scene.getObjectByName('Ford spray')
  const shader={...ShaderLib.standard,uniforms:{}}
  scene.userData.riverMaterial.onBeforeCompile(shader)
  assert.match(shader.vertexShader,/cabinSpace\*modelMatrix/)
  assert.match(shader.fragmentShader,/lessThan\(abs\(cabinPoint\),cabinHalf\)\)\) discard/)
  assert.equal(shader.uniforms.cabinSpace.value,seal.inverse)
  const matrix=new Matrix4(),p=new Vector3(),height=new Vector3()
  for(const station of [20,305,20]){
    car.place(station)
    car.speed=8
    // Lower the body into its wake to stress the footwell and both sills.
    body.position.set(car.x,car.y-.24,-car.s)
    body.rotation.set(.17,-car.angle,-.09,'YZX')
    seal.update(body)
    for(let n=0;n<4;n++)scene.userData.updateRiver(car,1/30)
    assert.ok(drops.count>0)
    for(let i=0;i<drops.count;i++){
      drops.getMatrixAt(i,matrix)
      p.setFromMatrixPosition(matrix)
      const r=height.setFromMatrixColumn(matrix,1).length()
      assert.ok(seal.clearance({x:p.x,y:p.y,s:-p.z})>=r-.00004)
    }
    const tiles=scene.children.filter(o=>o.name==='Mountain stream')
    assert.equal(tiles.length,25)
    assert.ok(tiles.every(t=>t.material===scene.userData.riverMaterial))
  }
})
