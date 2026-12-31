import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
globalThis.location={search:'?trail=ford&vehicle=wrangler'}
const {vehicles,vehicle}=await import('../src/catalog.js')
const {Car,dir,road,offset,ground}=await import('../src/sim.js')
const {hazards}=await import('../src/hazards.js')
const {narrows,narrowing,rockLift,stepLimit}=await import('../src/crawl.js')
const scene=new T.Scene(),obstacles=[]
scene.userData.surfaces={rockMat:new T.MeshStandardMaterial()}
hazards(scene,obstacles,{stamp(){}},()=>new T.IcosahedronGeometry())
const steps=obstacles.filter(o=>o.step)

test('Boulder Run narrows leave a clear line and graded rock steps',()=>{
  assert.equal(narrows.length,12)
  for(const [s,span] of narrows){
    assert.equal(narrowing(s),1)
    assert.equal(narrowing(s+span),0)
    const edges=obstacles.filter(o=>o.hazard==='outcrop'&&Math.abs(o.s-s)<span)
    for(const side of [-1,1]){
      const gap=Math.min(...edges.filter(o=>offset(o.x,o.s)*side>0).map(o=>Math.abs(offset(o.x,o.s))-o.r))
      assert.ok(gap>1.48&&gap<2.65,'shoulder at '+s)
    }
  }
  const able=id=>steps.filter(o=>stepLimit(vehicles.find(v=>v.id===id))>=o.step)
  assert.equal(steps.length,15)
  assert.equal(able('xuv').length,0)
  assert.equal(able('polaris').length,0)
  assert.ok(able('wrangler').length>0&&able('wrangler').length<steps.length)
  assert.equal(able('buggy').length,steps.length)
})

test('Rendered rock vertices match the physical surface inside each buried rim',()=>{
  const caps=scene.children.filter(o=>o.name==='River ledge')
  assert.equal(caps.length,steps.length)
  for(const [i,mesh] of caps.entries()){
    const o=steps[i],p=mesh.geometry.attributes.position
    assert.ok(Math.abs(rockLift(o,o.x,o.s)-o.step)<.1)
    assert.equal(rockLift(o,o.x+5,o.s),0)
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),s=-p.getZ(k),lift=rockLift(o,x,s)
      if(lift>.01)assert.ok(Math.abs(ground(x,s)+lift-p.getY(k))<.002)
    }
  }
})

test('Low range takes the first rock on both axles and holds range until clear',()=>{
  const c=new Car(obstacles),o=steps[0]
  c.place(o.s-5*o.cos)
  assert.ok(c.cycleRange())
  c.locked=true
  let front=0,back=0,contact=0,pitch=0
  for(let i=0;i<1000&&c.s<o.s+6;i++){
    const s=c.s+3.5
    const turn=(Math.atan2(road(s)-c.x,3.5)-c.angle)*2.8
    c.step({gas:Math.max(0,Math.min(.62,.2+(1.8-c.speed)*.41)),turn},1/120)
    for(const w of c.contacts)if(w.lift>.015){
      assert.equal(c.mount,o)
      assert.equal(w.surface,'rock')
      assert.equal(w.mud+w.rut,0)
      assert.ok(w.grounded||w.load<=10)
      assert.equal(c.cycleRange(),false)
      if(w.v>0)front=Math.max(front,w.lift)
      else back=Math.max(back,w.lift)
      if(w.grounded)contact++
    }
    pitch=Math.max(pitch,Math.abs(c.pitch))
  }
  assert.ok(front>.31&&back>.31&&contact>75&&pitch>.1)
  assert.ok(c.s>o.s+5)
  assert.equal(c.mount,null)
  assert.equal(c.blockedRock,null)
  assert.ok(c.contacts.every(w=>w.lift===0))
})

test('High range, an excessive approach speed and a high crown each block entry',()=>{
  for(const [o,low,speed] of [[steps[0],false,1],[steps[0],true,6],[steps[1],true,1]]){
    const c=new Car([o])
    const d=vehicle.base*.4533333333333333+o.r+vehicle.track+.126
    c.place(o.s-o.cos*d)
    c.x=o.x-o.sin*d
    c.angle=dir(o.s)
    c.lowRange=low;c.speed=speed
    for(const w of c.contacts)w.omega=speed/vehicle.radius
    for(let i=0;i<8&&!c.blockedRock;i++)c.step({gas:1},1/120)
    assert.equal(c.mount,null)
    assert.equal(c.blockedRock,o)
    assert.ok(c.contacts.every(w=>!w.lift))
    c.recover()
    assert.equal(c.blockedRock,null)
  }
})

test('Snapped wood has finite fluted bark, grain, splinters and seeded branch geometry',()=>{
  const trunk=scene.getObjectByName('Deadfall'),end=scene.getObjectByName('Exposed heartwood')
  assert.ok(trunk.geometry.attributes.position.count>2500)
  assert.ok(end.geometry.attributes.position.count>180)
  for(const mesh of [trunk,end]){
    const g=mesh.geometry
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
    assert.ok(mesh.castShadow&&mesh.receiveShadow)
  }
  assert.equal(end.material.map.colorSpace,T.SRGBColorSpace)
  const duplicate=new T.Scene()
  duplicate.userData.surfaces=scene.userData.surfaces
  hazards(duplicate,[],{stamp(){}},()=>new T.IcosahedronGeometry())
  assert.deepEqual(duplicate.getObjectByName('Deadfall').geometry.attributes.position.array,trunk.geometry.attributes.position.array)
})
