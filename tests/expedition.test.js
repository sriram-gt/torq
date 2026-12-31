import test from 'node:test'
import assert from 'node:assert/strict'
import {stat} from 'node:fs/promises'
import {Scene} from 'three'

globalThis.location={search:'?trail=ford&vehicle=polaris'}
const {mapsFor,trails,vehicle}=await import('../src/catalog.js')
const {Car}=await import('../src/sim.js')
const {watercourse}=await import('../src/watercourse.js')

test('The two driving modes partition the catalogue and retain the six long routes',async()=>{
  const classics=mapsFor('trails'),offroad=mapsFor('offroad')
  assert.deepEqual(classics.map(t=>t.id),['mesa','pine','coast'])
  assert.equal(offroad.length,9)
  assert.equal(new Set([...classics,...offroad].map(t=>t.id)).size,trails.length)
  assert.deepEqual(offroad.filter(t=>t.km>=8).map(t=>t.id),['flint','cedar','cape','kiln','summit','ebb'])
  const newMaps=offroad.filter(t=>t.terrain)
  assert.deepEqual(newMaps.map(t=>[t.id,t.gates.length]),[['granite',22],['ford',20],['ravine',18]])
  for(const t of newMaps){
    assert.ok(Math.abs(t.path.distance(t.gates.at(-1))-t.km*1000)<.5)
    assert.ok(t.gates.every((s,i)=>s>(t.gates[i-1]||0)+12))
    assert.ok((await stat('assets/'+t.id+'.jpg')).size>5000)
  }
})

test('Parked Scrambler rejects range changes before and after a restart',()=>{
  const c=new Car()
  assert.equal(vehicle.id,'polaris')
  for(let i=0;i<2;i++){
    assert.equal(c.cycleRange(),false)
    assert.equal(c.range,'')
    assert.equal(c.lowRange||c.rearDrive,false)
    c.restart()
  }
})

test('Ford depth follows the four individual contacts and adds drag',()=>{
  const c=new Car(),control=new Car()
  for(const car of [c,control]){
    car.place(20)
    car.speed=6
    assert.ok(car.contacts.every(w=>w.depth>.1&&w.wet===1))
    assert.ok(Math.abs(car.contacts[0].depth-car.contacts[1].depth)>.05)
  }
  // Hold terrain, suspension and wet grip constant to isolate pressure drag.
  control.contacts.forEach(w=>w.depth=0)
  for(const car of [c,control])car.step({},1/120)
  assert.ok(c.speed<control.speed)
  c.place(60)
  assert.ok(c.contacts.every(w=>w.depth===0&&w.wet===0))
})

test('Moving tyres throw spray in water only, and recovery clears the wake',()=>{
  const scene=new Scene(),c=new Car()
  watercourse(scene)
  const drops=scene.getObjectByName('Ford spray')
  const update=()=>scene.userData.updateRiver(c,1/30)
  c.place(6)
  update()
  assert.equal(drops.count,0)
  c.speed=7
  update()
  assert.ok(drops.count>0)
  c.place(60)
  c.speed=7
  update()
  assert.equal(drops.count,0)
  c.place(6)
  c.speed=7
  c.contacts.forEach(w=>w.grounded=false)
  update()
  assert.equal(drops.count,0)
  const tiles=scene.children.filter(o=>o.name==='Mountain stream')
  assert.equal(tiles.length,25)
  assert.ok(tiles.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)))
})
