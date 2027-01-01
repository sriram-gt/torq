import test from 'node:test'
import assert from 'node:assert/strict'
import {trails,vehicles} from '../src/catalog.js'
import {Car,road,dir,ground} from '../src/sim.js'
import {attach,anchors,cableSpan} from '../src/recovery.js'
import {Scene} from 'three'
import {landscape} from '../src/land.js'

test('Trial courses have unique stations and every course and vehicle has garage artwork',async()=>{
  const {stat}=await import('node:fs/promises')
  const trials=trails.filter(t=>t.biome&&!t.terrain)
  assert.equal(trials.length,6)
  assert.equal(new Set(vehicles.map(v=>v.id)).size,vehicles.length)
  for(const t of trials){
    assert.ok(t.gates.length>=60)
    assert.ok(t.km>=8&&t.km<=10)
    assert.ok(Math.abs(t.path.distance(t.gates.at(-1))-1000*t.km)<.5)
    assert.ok(t.gates.every((s,i)=>s>(t.gates[i-1]||0)+12&&s<=10000))
    assert.ok((await stat('assets/'+t.id+'.jpg')).size>5000)
  }
  for(const v of vehicles)assert.ok((await stat('assets/'+v.id+'.jpg')).size>5000)
})
test('A stationary Scorpio-N can reel toward a marked tree without engine torque',()=>{
  const c=new Car(landscape(new Scene()))
  const list=anchors(c)
  assert.ok(list.length)
  assert.ok(attach(c))
  const {tree,length}=c.line
  assert.equal(c.line.tree,list[0].tree)
  assert.ok(tree.anchor&&length<=42)
  let peak=0
  for(let i=0;i<150;i++){
    c.step({reel:true},1/120)
    peak=Math.max(peak,c.line.load)
  }
  assert.ok(peak>0&&peak<=34000)
  assert.ok(cableSpan(c,tree).distance<length-1)
  assert.ok(c.time>1&&c.running)
  c.step({},1/120)
  assert.equal(c.line.load,0)
  c.recover()
  assert.equal(c.line,null)
  assert.ok(c.time>1)
})
test('Tree selection excludes obstacles, blocked pulls, high speed and rearward anchors',()=>{
  const a=dir(0)
  function point(d){
    const x=road(0)+d*Math.sin(a),s=d*Math.cos(a)
    return {x,s,y:ground(x,s)+1,r:.3,anchor:true}
  }
  const c=new Car([point(-12),point(52),point(17),{...point(11),anchor:false}])
  assert.equal(attach(c),false)
  c.obstacles.pop()
  c.speed=7
  assert.equal(attach(c),false)
  c.speed=0
  assert.ok(attach(c))
  c.angle+=Math.PI
  c.step({reel:true},1/120)
  assert.equal(c.line,null)
})
