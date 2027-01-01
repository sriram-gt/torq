import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {importedRig} from '../src/imported-rig.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
globalThis.location={search:'?vehicle=scorpio&trail=mesa'}
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const {vehicle,vehicles}=await import('../src/catalog.js')
const {Car,offset}=await import('../src/sim.js')
const {landscape}=await import('../src/land.js')
const {attach,cableSpan}=await import('../src/recovery.js')
const {createVehicle}=await import('../src/vehicle.js')
const {followCamera}=await import('../src/camera.js')
const {nativeCabin}=await import('../src/cluster.js')

async function model(id){
  const data=await readFile('assets/'+id+'.glb')
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  return scene
}
test('Garage offers eleven supported models in three groups with a fairlead on each',()=>{
  assert.deepEqual([...new Set(vehicles.map(v=>v.series))],['SUVs','Trail','Open'])
  assert.equal(vehicles[0].id,'scorpio')
  assert.ok(vehicles.every(v=>v.imported))
  assert.equal(vehicles.length,11)
  assert.ok(vehicles.every(v=>v.fairlead>0&&v.id!=='thar'))
})
test('Scorpio-N instruments turn on the original pivots and the display reuses the LCD surface',async()=>{
  const truck=await model('scorpio')
  truck.userData.suspension=await model('ifs')
  const rig=createVehicle(truck),car=new Car()
  assert.ok(truck.getObjectByName('Independent suspension'))
  const [tach,speed]=rig.dial
  assert.ok(tach.children.length&&speed.children.length)
  assert.ok(rig.wheels.every(w=>w.children.length))
  const display=rig.parts.get('LCD_5')
  const before=rig.body.children.length
  globalThis.document={createElement:()=>({getContext:()=>({})})}
  try{nativeCabin(rig,vehicle)}finally{delete globalThis.document}
  assert.ok(display.material.dashboard)
  assert.equal(rig.body.children.length,before)
  rig.update(car,{},1)
  assert.ok(tach.quaternion.z<0)
  assert.equal(Math.abs(speed.quaternion.z),0)
  car.speed=110/3.6;car.rpm=3500
  rig.update(car,{},1)
  for(const dial of rig.dial)assert.ok(Math.abs(dial.quaternion.w-Math.cos(4.19/4))<.001)
  const camera=new PerspectiveCamera(55,16/9,.05,500),view=followCamera(camera,[],4)
  view.update(car,rig.body,1/60)
  assert.ok(Math.abs(rig.body.worldToLocal(camera.position.clone()).x-vehicle.eye[0])<1e-5)
  assert.equal(view.change(),'Showcase')
  assert.equal(view.change(),'Dashboard')
  assert.equal(view.change(),'Chase')
})
test('The Land Cruiser and XUV trim occlude spray without hiding the glass or instruments',async()=>{
  for(const id of ['lc300','xuv']){
    const v=vehicles.find(v=>v.id===id)
    const rig=importedRig(await model(id),v)
    const trim=id==='lc300'?['Shell_1','Shell_2','Shell_8','Shell_12','Steering_1','Steering_2']:['Shell_3']
    for(const key of trim){
      const {material}=rig.parts.get(key)
      assert.ok(material.depthWrite&&!material.transparent,key)
    }
    assert.ok(rig.glass.length&&rig.glass.every(o=>o.material.transparent&&!o.material.depthWrite))
    if(id==='lc300'){
      globalThis.document={createElement:()=>({getContext:()=>({})})}
      try{nativeCabin(rig,v)}finally{delete globalThis.document}
      const panel=rig.parts.get('Shell_8')
      assert.deepEqual(panel.material.dashboard.round,[false,true,true])
      const display=panel.geometry.attributes.display
      const pages=new Set()
      for(let i=0;i<display.count;i++){
        const z=display.getZ(i),page=Math.round(z/10)
        if(Math.abs(z-page*10)<1)pages.add(page)
      }
      for(const page of [0,1,2])assert.ok(pages.has(page),'missing gauge '+page)
    }
  }
})
test('The XUV700 rim, badges, switches and spokes turn together while the dash stays fixed',async()=>{
  const v=vehicles.find(v=>v.id==='xuv')
  const truck=await model(v.id),rig=importedRig(truck,v),car=new Car()
  const {steering,parts}=rig,center=steering.position.clone()
  const rim=parts.get('Steering_30'),dash=parts.get('Shell_15')
  assert.notEqual(dash.material,parts.get('Steering_15').material)
  const axis=new Vector3(1,0,0),p=new Vector3()
  for(const id of [4,15,16,23,29,30]){
    const layer=parts.get('Steering_'+id)
    assert.equal(layer.parent,steering)
    assert.ok(layer.geometry.attributes.uv)
    if(id===23)continue
    const g=parts.get('Shell_'+id).geometry
    for(const index of g.index.array){
      p.fromBufferAttribute(g.attributes.position,index).sub(center).applyAxisAngle(axis,v.steering[3])
      if(p.z<-.067||p.z>.05)continue
      assert.ok(Math.hypot(p.x,p.y)>.204,'stationary wheel face on Shell_'+id)
    }
  }
  const pose=turn=>{
    car.steer=turn
    rig.update(car,{},1/60)
    truck.updateMatrixWorld(true)
    return rim.matrixWorld.clone()
  }
  const straight=pose(0),screen=dash.matrixWorld.clone()
  for(const lock of [-.52,.52]){
    const rotation=pose(lock)
    assert.ok(!rotation.equals(straight))
    for(const layer of steering.children)assert.ok(layer.matrixWorld.equals(rotation))
    assert.ok(steering.position.equals(center)&&dash.matrixWorld.equals(screen))
  }
  assert.ok(pose(0).equals(straight))
})
test('Holding, pausing and resuming the winch recovers from both shoulders without a reset',()=>{
  const car=new Car(landscape(new Scene()))
  for(const station of [0,40,125])for(const side of [-6,-4,4,6]){
    car.place(station,side)
    assert.ok(attach(car))
    const line=car.line
    const initial=cableSpan(car,line.tree).distance
    for(let i=0;i<85;i++)car.step({reel:true},1/120)
    assert.ok(line.wound>.3&&line.length<initial)
    car.step({},1/120)
    const held=line.length
    for(let i=0;i<25;i++)car.step({},1/120)
    assert.equal(line.length,held)
    assert.equal(line.rate,0)
    for(let i=0;i<120*22&&car.line;i++)car.step({reel:true},1/120)
    assert.equal(car.line,null)
    for(let i=0;i<240;i++)car.step({},1/120)
    assert.ok(Math.abs(offset(car.x,car.s))<1.8)
    assert.ok(car.s>0&&car.time>2)
  }
})
