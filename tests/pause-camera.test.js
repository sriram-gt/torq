import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,PerspectiveCamera,Vector3} from 'three'

globalThis.location={search:'?vehicle=hilux&trail=ford'}
const {pauseShot}=await import('../src/pause-camera.js')
const {Car}=await import('../src/sim.js')
const {vehicle,vehicles}=await import('../src/catalog.js')
const {followCamera,views}=await import('../src/camera.js')

function setup(mode){
  const car=new Car(),body=new Object3D(),truck=new Object3D()
  truck.add(body)
  truck.position.set(car.x,car.y,-car.s)
  truck.rotation.y=-car.angle
  body.rotation.set(car.pitch,0,car.roll,'ZXY')
  const camera=new PerspectiveCamera(mode===6?29:53,16/9,.09,1400)
  const view=followCamera(camera,[],mode)
  view.update(car,body,0)
  return {car,body,camera,view}
}

test('Esc and resume preserve all seven camera poses, including interrupted transitions',()=>{
  for(const [mode,name] of views.entries()){
    const {car,camera,body,view}=setup(mode)
    const eye=camera.position.clone(),orientation=camera.quaternion.clone(),lens=camera.projectionMatrix.clone()
    const shot=pauseShot(camera,body,car,vehicle,[],mode)
    shot.fit(.3,0)
    if([2,4,6].includes(mode))assert.ok(shot.dissolve,name)
    const fade=shot.draw(0)
    if(shot.dissolve)assert.equal(fade,1)
    else{
      assert.ok(eye.distanceTo(camera.position)<1e-8,name)
      assert.ok(1-Math.abs(orientation.dot(camera.quaternion))<1e-8,name)
    }
    shot.draw(.36)
    const mid=camera.position.clone()
    for(let f=1;f<=60;f++)shot.draw(f/60)
    const end=camera.position.clone()
    assert.equal(shot.draw(1),0)
    shot.draw(.36)
    assert.ok(mid.equals(camera.position),name)
    for(let f=1;f<=24;f++)shot.draw(f/24)
    assert.ok(end.equals(camera.position),name)
    shot.restore()
    assert.ok(camera.position.equals(eye)&&camera.quaternion.equals(orientation),name)
    assert.ok(lens.equals(camera.projectionMatrix),name)
    assert.equal(view.mode,mode)
  }
})

test('The front shot fits the fleet in the clear region on desktop, phone and tablet',()=>{
  const {camera,car,body}=setup(0)
  for(const v of vehicles){
    const shot=pauseShot(camera,body,car,v,[],0)
    for(const [aspect,left,bottom] of [[21/9,.22,0],[16/9,.3,0],[568/320,.39,0],[1.05,.44,0],[.75,0,.51],[.46,0,.51]]){
      camera.aspect=aspect
      shot.fit(left,bottom)
      shot.draw(1)
      const nose=body.worldToLocal(camera.position.clone())
      assert.ok(nose.z<0,v.id)
      for(const x of [-v.track-.2,v.track+.2])for(const y of [0,v.roof])for(const z of [-v.nose,v.back]){
        const point=body.localToWorld(new Vector3(x,y,z)).project(camera)
        assert.ok(point.x>2*left-1&&point.x<1&&point.y>2*bottom-1&&point.y<1&&Math.abs(point.z)<1,v.id)
      }
    }
    shot.restore()
  }
})

test('The camera switches shoulders when a rock blocks the first front angle',()=>{
  const {camera,car,body}=setup(0)
  const snapshot=obstacles=>{
    const shot=pauseShot(camera,body,car,vehicle,obstacles,0)
    shot.fit(.3,0)
    shot.draw(1)
    const p=camera.position.clone()
    shot.restore()
    return p
  }
  const a=snapshot([])
  const b=snapshot([{x:a.x*.6,s:-a.z*.6,r:1.7,top:a.y+5}])
  assert.ok(a.distanceTo(b)>3)
  assert.ok(b.y<a.y+2)
})
