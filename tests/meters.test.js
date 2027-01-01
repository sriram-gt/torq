import assert from 'node:assert/strict'
import test from 'node:test'
import {meterFamily,MeterState,meterReading} from '../src/meter-state.js'
import {vehicles} from '../src/catalog.js'
import {Car} from '../src/sim.js'
import {digitalMahindra,scorpioMID} from '../src/mahindra-meters.js'
import {jeepCluster,toyotaMID,landCruiserDial,fortunerFace} from '../src/trail-meters.js'

function memory(){
  const items=new Map()
  return {getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)}
}

test('The seven closed vehicles have instrument controls, the open vehicles keep their own gauges',()=>{
  for(const v of vehicles)assert.equal(!!meterFamily(v.id),v.series!=='Open',v.id)
})

test('Trip distance follows the physics clock in both directions, and ignores recovery and practice jumps',()=>{
  const c=new Car(),db=memory(),s=c.meters=new MeterState('xuv',db)
  c.step({},.1)
  assert.equal(s.odo.seconds,0)
  c.step({gas:1},1)
  assert.ok(s.a.km>0&&Math.abs(s.odo.seconds-1)<1e-8)
  const initial=s.odo.km
  c.place(400);c.recover()
  assert.equal(s.a.km,initial)
  c.speed=-4;c.slide=3;s.step(c,2)
  assert.ok(Math.abs(s.b.km-initial-.01)<1e-8)
  assert.ok(s.a.litres>0&&s.remaining<s.capacity*.82)
  s.save()
  assert.deepEqual(new MeterState('xuv',db).odo,s.odo)
  assert.equal(new MeterState('roxx',db).odo.km,0)
  c.restart()
  assert.deepEqual(s.a,s.odo)
})

test('Mahindra page, favourite, reset and layout shortcuts respect the panel type',()=>{
  for(const id of ['roxx','xuv','scorpio']){
    const db=memory(),s=new MeterState(id,db)
    s.a.km=6;s.b.km=8;s.odo.km=14
    s.press('down');s.press('ok')
    assert.equal(s.b.km,8)
    s.press('ok',true)
    assert.deepEqual([s.odo.km,s.a.km,s.b.km],[14,6,0])
    s.press('right');s.press('star',true)
    s.press('right');s.press('star')
    assert.equal(s.page,'fuel')
    assert.equal(new MeterState(id,db).favourite,'fuel')
    s.press('right',true)
    if(id==='scorpio'){
      assert.equal(s.page,'drive')
      continue
    }
    assert.equal(s.page,'layout')
    s.press('down');s.press('ok')
    assert.equal(s.page,'fuel')
    assert.equal(new MeterState(id,db).layout,'Information')
    s.press('right',true);s.press('down');s.press('back')
    assert.equal(s.layout,'Information')
    s.select('speed');s.press('ok',true)
    assert.ok(s.minimal)
    s.press('star')
    assert.ok(!s.minimal)
  }
})

test('Toyota ODO switch cannot reset total distance. Trip selector and display brightness work independently',()=>{
  for(const id of ['fortuner','hilux','lc300']){
    const db=memory(),s=new MeterState(id,db)
    s.odo.km=411;s.a.km=25;s.b.km=8
    s.press('odo',true)
    assert.equal(s.counterValue,'411')
    s.press('odo');s.press('odo')
    assert.equal(s.counterLabel,'TRIP B')
    s.press('odo',true)
    assert.deepEqual([s.a.km,s.b.km,s.odo.km],[25,0,411])
    s.press('left');s.press('down')
    assert.equal(s.brightness,.8)
    s.press('ok')
    assert.equal(s.page,'speed')
    assert.equal(new MeterState(id,db).brightness,.8)
    s.press('down');s.press('back')
    assert.equal(s.page,'speed')
  }
})

test('Wrangler uses vertical menus, lateral subpages, a two-second reset and selectable speed units',()=>{
  const s=new MeterState('wrangler')
  assert.equal(s.holdTime,2000)
  s.press('ok');assert.ok(s.imperial)
  s.press('down');s.press('down');s.press('right')
  assert.equal(s.page,'tilt')
  s.press('up');s.press('up');s.press('up')
  s.a.km=13;s.b.km=33
  s.press('right');s.press('ok',true)
  assert.deepEqual([s.page,s.a.km,s.b.km],['b',13,0])
})

test('Storage denial and incomplete saves leave clean, working meters',()=>{
  const denied=()=>{throw new Error('blocked')}
  const s=new MeterState('hilux',{getItem:denied,setItem:denied})
  s.press('odo');s.press('odo',true)
  assert.equal(s.counterValue,'0.0')
  const data={getItem:()=>JSON.stringify({odo:{km:-45},a:{litres:'oops'},layout:'broken'})}
  const loaded=new MeterState('xuv',data)
  assert.equal(loaded.odo.km,0);assert.equal(loaded.a.litres,0)
  assert.equal(loaded.layout,'Normal')
})

test('Gear follows the selector during rollback and the cluster receives live lamps, lock, range and wheel slip',()=>{
  const c=new Car(),s=new MeterState('wrangler')
  assert.equal(meterReading(c,s,0,false).gear,'P')
  c.parked=false
  assert.equal(meterReading(c,s,0,false).gear,'N')
  c.locked=c.hazardLit=true;c.cycleRange()
  c.gear=1;c.speed=-5
  c.contacts[0].grounded=true;c.contacts[0].slip=.6
  const d=meterReading(c,s,1,true)
  assert.ok(d.flash&&d.slip&&d.brake&&d.locked)
  assert.deepEqual([d.speed,d.gear,d.range],[18,'D1','4L'])
  c.gear=-1
  assert.equal(meterReading(c,s,0,false).gear,'R')
})

test('All instrument pages render finite coordinates with balanced canvas transforms',()=>{
  const c=new Car()
  let depth=0
  const gradient=()=>({addColorStop(){}})
  const g=new Proxy({
    save(){depth++},restore(){depth--},
    createLinearGradient:gradient,createRadialGradient:gradient
  },{get:(o,k)=>o[k]??((...args)=>{
    for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),k)
  })})
  const draw={scorpio:scorpioMID,xuv:digitalMahindra,roxx:digitalMahindra,wrangler:jeepCluster,
    fortuner:toyotaMID,hilux:toyotaMID,lc300:toyotaMID}
  for(const [id,render] of Object.entries(draw)){
    const s=new MeterState(id),d=meterReading(c,s,1,true)
    d.flash=d.locked=d.slip=true;d.fuel=.08
    for(const [, ...pages] of s.groups)for(const page of pages){
      s.select(page)
      render(g,c,d)
      assert.equal(depth,0,id+' '+page)
    }
    for(const tach of [true,false]){
      if(id==='lc300')landCruiserDial(g,d,tach)
      if(id==='fortuner')fortunerFace(g,d,tach)
      assert.equal(depth,0)
    }
  }
})
