import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera} from 'three'

globalThis.location={search:'?trail=ford&vehicle=scorpio'}
const {vehicles,trail}=await import('../src/catalog.js')
const {road,dir,ground}=await import('../src/sim.js')
const {features,testLine}=await import('../src/lines.js')
const {flowAt,centre,halfWidth,current,depthAt}=await import('../src/expedition.js')
const {glassFilm}=await import('../src/glass-film.js')
const {panes,linkage}=await import('../src/panes.js')

test('The river crosses both banks, opens onto terraces and splits around bars',()=>{
  const depths=[],lateral=[],rates=[],widths=[]
  for(let s=0;s<trail.gates.at(-1);s+=1){
    const x=road(s)
    depths.push(depthAt(x,s,ground(x,s)))
    lateral.push(flowAt(centre(s),s,{}).flowX)
    rates.push(current(s))
    widths.push(halfWidth(s))
  }
  assert.ok(depths.filter(d=>d>.16).length>150)
  assert.ok(depths.filter(d=>!d).length>600)
  assert.ok(Math.min(...lateral)<-.75&&Math.max(...lateral)>.75)
  assert.ok(Math.max(...rates)>2*Math.min(...rates))
  assert.ok(Math.max(...widths)>2*Math.min(...widths))
  const mid=132,x=centre(mid)+.17*halfWidth(mid)
  for(const dx of [-4,0,4]){
    const d=depthAt(x+dx,mid,ground(x+dx,mid))
    assert.equal(d>0,dx!==0)
  }
})

test('Rock islands and snags require lateral input and leave a reference bypass',()=>{
  const solid=features.filter(f=>f.solid)
  assert.ok(solid.length>10)
  assert.ok(new Set(features.map(f=>f.kind)).size>=5)
  for(const e of solid){
    assert.ok(Math.abs(e.u)<e.radius+1)
    const line=(testLine(e.s)-road(e.s))*Math.cos(dir(e.s))
    assert.ok(Math.abs(line-e.u)>e.radius+1.1)
    assert.ok(trail.gates.every(s=>Math.abs(e.s-s)>=9))
  }
})

test('Ground pressure, running mass and control response distinguish the fleet',()=>{
  const vehicle=id=>vehicles.find(v=>v.id===id).setup
  assert.equal(new Set(vehicles.map(v=>v.setup.character)).size,vehicles.length)
  assert.ok(vehicle('lc300').mass>vehicle('buggy').mass)
  assert.ok(vehicle('lc300').pressure>vehicle('buggy').pressure*2)
  assert.ok(vehicle('polaris').response>vehicle('hilux').response)
  for(const v of vehicles)assert.equal(v.setup.mass,v.body+4*v.setup.hub)
})

test('Fitted arms have vehicle-specific kinematics and nominal rubber spans',()=>{
  const sizes={scorpio:[559,457],roxx:[356,356],xuv:[610,381],lc300:[600,550],
    hilux:[550,400],fortuner:[550,400],wrangler:[400,400],willys:[229,229]}
  const shapes=new Set()
  for(const v of vehicles){
    const blades=linkage(v.id)
    if(sizes[v.id])assert.deepEqual(blades.map(a=>Math.round(a.r*(1-a.from)*1000)),sizes[v.id])
    if(v.id!=='polaris')shapes.add(JSON.stringify(blades))
  }
  assert.equal(shapes.size,vehicles.filter(v=>v.id!=='polaris').length)
})

test('The refractive film moves with the pane, clears and leaves no screen overlay',()=>{
  const camera=new PerspectiveCamera(65,16/9,.09,1400),body=new Group()
  camera.position.y=1.45
  camera.updateMatrixWorld()
  const g=panes.scorpio,water=[{x:0,s:g.height/2,r:.003,tail:0,life:2,age:0}]
  const {texture,project}=glassFilm()
  project({body,g,water},camera)
  const before=texture.image.data.findIndex(v=>v>0)
  assert.ok(before>=0)
  body.position.x=.2
  project({body,g,water},camera)
  assert.notEqual(texture.image.data.findIndex(v=>v>0),before)
  project(null,camera)
  assert.ok(!texture.image.data.some(v=>v))
})
