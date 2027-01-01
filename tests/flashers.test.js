import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {vehicles} from '../src/catalog.js'
import {flashers} from '../src/flashers.js'

test('Four-way flashers only mount on the seven fitted vehicles and cover all four corners',()=>{
  const fitted=['scorpio','roxx','xuv','lc300','hilux','fortuner','wrangler']
  for(const v of vehicles){
    const body=new T.Group(),unit=flashers(body,v.id)
    if(!fitted.includes(v.id)){
      assert.equal(unit,null)
      assert.equal(body.children.length,0)
      continue
    }
    const {lights}=unit
    assert.equal(lights.parent,body)
    assert.equal(lights.visible,false)
    const p=lights.geometry.attributes.position,quadrants=new Set()
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      quadrants.add(Math.sign(x)+','+Math.sign(z))
      assert.ok(Math.abs(x)>.39&&Math.abs(x)<1.02)
      assert.ok(y>.78&&y<1.3)
      assert.ok(Math.abs(z)>(z<0?v.front:v.back)-.62)
    }
    assert.equal(quadrants.size,4)
  }
})

test('Flashers start together, pulse at 90 cycles/minute, and switch off cleanly',()=>{
  const car={},unit=flashers(new T.Group(),'roxx')
  unit.toggle(car)
  assert.equal(car.hazardLit,true)
  let edges=0
  for(let i=0;i<240;i++){
    const was=car.hazardLit
    unit.update(car,1/60)
    assert.equal(car.hazardLit,unit.lights.visible)
    if(was!==car.hazardLit)edges++
  }
  assert.ok(edges>=11&&edges<=12)
  unit.toggle(car)
  unit.update(car,.28)
  assert.equal(car.hazardLit,false)
  assert.equal(unit.lights.visible,false)
})
