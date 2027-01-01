import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {Scene,Matrix4} from 'three'

globalThis.location={search:'?trail=summit&vehicle=wrangler'}
const {Car,road,offset,dir,ground}=await import('../src/sim.js')
const {landscape}=await import('../src/land.js')
const {frost}=await import('../src/surfaces.js')
const {trails}=await import('../src/catalog.js')
const {sectors,reachHeight,snowDepth}=await import('../src/terrain-reaches.js')

test('Each renovated route has its own landforms and the two river routes retain their channels',()=>{
  const names=new Set()
  for(const {id} of trails){
    // A fresh game URL chooses the route before module initialisation.
    const probe=`
      globalThis.location={search:'?trail=${id}'}
      const {sectors,reachHeight}=await import('./src/terrain-reaches.js')
      const {road}=await import('./src/world.js')
      const {ground}=await import('./src/surfaces.js')
      const forms=[]
      for(const z of sectors){
        const s=(z.start+z.end)*.5,x=road(s)
        const row=[-2,0,2].map(u=>reachHeight(x+u,s,u))
        if(!row.every(Number.isFinite)||Math.max(...row)-Math.min(...row)<.00001)continue
        forms.push(z.kind)
      }
      if('${id}'==='ebb'){
        const {start,end}=sectors[0],s=(start+end)*.5,x=road(s)
        if(ground(x,s)<.28||ground(x+8,s)>0||ground(x-8,s)>0)throw Error('Causeway waterline')
      }
      console.log(JSON.stringify([...new Set(forms)]))
    `
    const forms=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',probe],{encoding:'utf8'}))
    if(id==='ford'||id==='ravine')assert.deepEqual(forms,[])
    else{
      assert.equal(forms.length,3,id)
      for(const kind of forms){
        assert.ok(!names.has(kind),kind)
        names.add(kind)
      }
    }
  }
  assert.equal(names.size,30)
})

test('Lateral drifts cross the track, fade across breaks, and compress only under snow tyres',()=>{
  assert.ok(sectors.length>35)
  const car=new Car()
  let deep=0,ice=0,crossings=0,sink=0
  for(let s=4;s<1650;s+=2){
    const x=road(s),side=1.26/Math.cos(dir(s))
    const l=snowDepth(x-side,s,-1.26),r=snowDepth(x+side,s,1.26)
    if(Math.abs(l-r)>.13)crossings++
    if(snowDepth(x,s,0)>.33)deep++
    if(frost(x,s,0)>1.5){
      assert.equal(snowDepth(x,s,0),0)
      ice++
    }
    car.place(s)
    for(const wheel of car.contacts){
      assert.ok(Number.isFinite(wheel.sink)&&wheel.sink>=0&&wheel.sink<=.08)
      if(wheel.surface!=='snow')assert.equal(wheel.sink,0)
      if(wheel.sink>.015)sink++
    }
  }
  assert.ok(deep>20&&ice>25&&crossings>35&&sink>50)
  for(const z of sectors)for(const s of [z.start,z.end])assert.equal(Math.abs(reachHeight(road(s),s,0)),0)
})

test('Streamed snow depth and each visible fractured wall match the physical surface',()=>{
  const scene=new Scene(),obstacles=landscape(scene)
  const {position,deposit}=scene.getObjectByName('Trail 20').geometry.attributes
  assert.equal(position.count,deposit.count)
  for(let i=0;i<position.count;i+=11){
    const x=position.getX(i),s=-position.getZ(i)
    assert.ok(Math.abs(deposit.getX(i)-snowDepth(x,s,offset(x,s)))<.0002)
  }
  const matrix=new Matrix4()
  let count=0
  for(const mesh of scene.children.filter(m=>m.name.startsWith('Fractured '))){
    assert.ok(mesh.castShadow&&mesh.receiveShadow)
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      const x=matrix.elements[12],y=matrix.elements[13],s=-matrix.elements[14]
      assert.ok(Math.abs(ground(x,s)-y)<.003)
      assert.ok(obstacles.some(o=>o.hazard===mesh.name.slice(10)&&Math.abs(x-o.x)+Math.abs(s-o.s)<.001))
      count++
    }
  }
  assert.ok(count>250)
})
