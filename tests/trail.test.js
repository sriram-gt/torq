import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Car,dir,road,checkpoints,clamp,offset} from '../src/sim.js'
import {landscape} from '../src/land.js'
import {Scene} from 'three'
const dt=1/120
function drive(car,seconds,gas,turn=0,brake=false){
  for(let i=0;i<seconds*120;i++)car.step({gas,turn,brake},dt)
}

test('Parked at spawn, engine off, no drift',()=>{
  const c=new Car()
  drive(c,5,0)
  assert.equal(c.time,0)
  assert.equal(c.s,0)
  assert.equal(c.x,0)
})
test('Forward, steering, handbrake and reverse',()=>{
  const c=new Car()
  drive(c,1.25,1,.35)
  assert.ok(c.speed>4&&c.angle>dir(0)&&c.s>2)
  drive(c,1,0,0,true)
  assert.ok(Math.abs(c.speed)<.01)
  drive(c,1,-1)
  assert.ok(c.speed< -1)
  assert.ok(new Set(c.wheels).size===4)
})
test('Impact, gate order, recovery and restart',()=>{
  const c=new Car([{x:2,s:4,r:1}])
  drive(c,1,1)
  assert.ok(c.s<3)
  c.s=checkpoints[1];c.x=road(c.s);drive(c,.1,0)
  assert.equal(c.gate,0)
  c.s=checkpoints[0];c.x=road(c.s);drive(c,.1,0)
  assert.equal(c.gate,1)
  c.s+=10;c.recover()
  assert.equal(c.s,checkpoints[0])
  assert.equal(c.speed,0)
  c.restart()
  assert.equal(c.gate,0);assert.equal(c.time,0)
})
test('All six gates can be driven through against generated rocks with continuous steering and throttle',t=>{
  const c=new Car(landscape(new Scene()))
  let maxDeviation=0
  for(let i=0;i<120*110&&!c.finished;i++){
    const look=5.3/Math.hypot(1,Math.tan(dir(c.s)))
    const error=Math.atan2(road(c.s+look)-c.x,look)-c.angle
    const turn=clamp(error*2.9,-1,1)
    c.step({gas:c.speed<8?1:0,turn,brake:c.speed>10},dt)
    maxDeviation=Math.max(maxDeviation,Math.abs(offset(c.x,c.s)))
  }
  t.diagnostic(`Gate ${c.gate} at ${c.s.toFixed(1)} m in ${c.time.toFixed(1)} s, maximum lateral deviation ${maxDeviation.toFixed(2)} m`)
  assert.ok(c.finished)
  assert.equal(c.gate,6)
  assert.ok(maxDeviation<3.5)
  const before=c.time
  drive(c,1,1);assert.equal(c.time,before)
})
test('GLB has independent wheels, spare, body and matching Blender source',()=>{
  const b=readFileSync('assets/kestrel.glb')
  assert.equal(b.toString('ascii',0,4),'glTF')
  const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
  const named=n=>gltf.nodes.find(node=>node.name===n)
  for(let n of ['FL','FR','RL','RR']){
    const [x,y,z]=named(n).translation
    assert.ok(Math.abs(Math.abs(x)-1.017)<.001&&Math.abs(y-.521)<.001)
    assert.equal(z,n[0]==='F'?-1.5:1.5)
  }
  assert.ok(named('Body').children.includes(gltf.nodes.indexOf(named('Spare'))))
  assert.equal(readFileSync('blender/Kestrel.blend').toString('ascii',0,7),'BLENDER')
})
