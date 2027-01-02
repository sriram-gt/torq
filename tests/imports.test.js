import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {PerspectiveCamera,Raycaster,Scene,Vector3} from 'three'
import {importedRig} from '../src/imported-rig.js'
import {offRoadButton,wheelButton} from '../src/meter-controls.js'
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

test('The XUV700 tailgate hides its liner and seat inserts face the passenger',async()=>{
  const rig=importedRig(await model('xuv'),vehicles.find(v=>v.id==='xuv'))
  rig.body.updateMatrixWorld(true)
  const paint=rig.parts.get('Shell_None'),liner=rig.parts.get('Shell_30')
  // Sample both bends where the seal used to break through the paint.
  for(const sign of [-1,1])for(const [x,y] of [[.694,.963],[.678,.808]]){
    const ray=new Raycaster(new Vector3(sign*x,y,3),new Vector3(0,0,-1))
    const [skin]=ray.intersectObject(paint),[rubber]=ray.intersectObject(liner)
    assert.ok(skin.distance+.004<rubber.distance)
  }
  const eye=new Vector3(.11,1.39,-.11)
  for(const point of [[.371,1.108,.254],[.208,1.235,.285],[-.347,1.131,1.132]]){
    const ray=new Raycaster(eye,new Vector3(...point).sub(eye).normalize())
    const [surface]=ray.intersectObject(rig.parts.get('Shell_39'))
    assert.ok(surface.face.normal.z<-.85)
  }
})

test('Off-road casings turn with each axle, and the yellow auxiliary beams can be overridden',async()=>{
  for(const v of vehicles){
    const truck=await model(v.id),rig=importedRig(truck,v)
    const tyres=rig.wheels.map(w=>w.getObjectByName(v.id==='roxx'?'ROXX all-terrain tyre':'Off-road tread'))
    assert.ok(tyres.every(t=>t&&t.geometry===tyres[0].geometry&&t.material.depthWrite&&!t.material.transparent))
    const p=tyres[0].geometry.attributes.position
    let radius=0
    for(let i=0;i<p.count;i++)radius=Math.max(radius,Math.hypot(p.getY(i),p.getZ(i)))
    assert.ok(Math.abs(radius-v.radius)<.0001,v.id)
    const fitted=['hilux','wrangler','willys','jay'].includes(v.id)
    assert.equal(rig.hasFog,fitted)
    if(!fitted)continue
    const lamps=rig.body.children.filter(o=>o.isSpotLight&&o.distance===15)
    assert.equal(lamps.length,2)
    rig.setNight(1)
    assert.ok(lamps.every(l=>l.intensity>0&&l.color.r>l.color.b&&l.target.position.y<l.position.y))
    rig.setFog(false)
    assert.ok(lamps.every(l=>!l.intensity))
    rig.setNight(0)
    rig.setFog(null)
    rig.update({ ...new Car(), weather:{raining:true} },{},.01)
    assert.ok(lamps.every(l=>l.intensity>0))
  }
})

test('Wrangler headlamps illuminate both original lenses without lighting the indicators',async()=>{
  const v=vehicles.find(v=>v.id==='wrangler')
  const rig=importedRig(await model(v.id),v)
  const lamp=rig.body.getObjectByName('Shell_26 head'),wing=rig.parts.get('Shell_26')
  assert.equal(lamp.material.emissiveIntensity,0)
  assert.equal(lamp.material.emissiveMap.channel,1)
  const p=lamp.geometry.attributes.position,sides=new Set()
  for(const i of lamp.geometry.index.array){
    sides.add(Math.sign(p.getX(i)))
    assert.ok(Math.hypot(Math.abs(p.getX(i))-.48068,p.getY(i)-.97678)<.1)
  }
  assert.equal(sides.size,2)
  assert.ok(wing.geometry.index.array.every(i=>Math.abs(p.getX(i))>.62))
  const off=wing.material.emissiveIntensity
  rig.setNight(.8)
  assert.ok(lamp.material.emissiveIntensity>1)
  assert.equal(wing.material.emissiveIntensity,off)
  rig.setNight(0)
  assert.equal(lamp.material.emissiveIntensity,0)
})

test('Wrangler keeps the instrument binnacle fixed while the wheel, switch bank and horn badge turn',async()=>{
  const v=vehicles.find(v=>v.id==='wrangler')
  const truck=await model(v.id),rig=importedRig(truck,v),car=new Car()
  const shell=rig.parts.get('Shell_16'),rim=rig.parts.get('Steering_16')
  const cap=rig.body.getObjectByName('Wrangler horn pad')
  assert.equal(rim.geometry.attributes.position.count,1490*3)
  assert.equal(rim.parent,rig.steering)
  assert.equal(cap.geometry.attributes.position.count,60)
  assert.notEqual(cap.material.map,shell.material.map)
  for(const part of [shell,rim,cap]){
    assert.equal(part.material.aoMap,null)
    assert.equal(part.material.emissiveMap,part.material.map)
    assert.ok(part.material.color.r>=1)
  }
  globalThis.document={createElement:()=>({getContext:()=>({})})}
  try{nativeCabin(rig,v)}finally{delete globalThis.document}
  const display=rig.body.getObjectByName('Wrangler Off Road Pages')
  assert.ok(display.material.map.isCanvasTexture)
  assert.ok(shell.material.dashboard&&!rim.material.dashboard)
  const pad=rig.steering.getObjectByName('Wrangler · Switch marks')
  assert.ok(pad)
  rig.update(car,{},.1);truck.updateMatrixWorld(true)
  const start=[shell,display,rim,pad].map(o=>o.matrixWorld.clone())
  car.steer=.39
  rig.update(car,{},.1);truck.updateMatrixWorld(true)
  assert.ok(shell.matrixWorld.equals(start[0])&&display.matrixWorld.equals(start[1]))
  assert.ok(!rim.matrixWorld.equals(start[2])&&!pad.matrixWorld.equals(start[3]))
  assert.equal(cap.material.map.rotation,.39*2.45)
  assert.equal(shell.material.map.rotation,0)
  const camera=new PerspectiveCamera(58,16/9,.05,100)
  camera.position.copy(rig.body.localToWorld(new Vector3(...v.eye.slice(0,3))))
  camera.lookAt(display.getWorldPosition(new Vector3()))
  camera.updateMatrixWorld()
  const rect={left:8,top:20,width:1600,height:900}
  function project(object,x,y,z){
    const p=object.localToWorld(new Vector3(x,y,z)).project(camera)
    return [rect.left+(1+p.x)*800,rect.top+(1-p.y)*450]
  }
  const key=project(rig.steering,-.113,-.023,.015)
  assert.equal(wheelButton(v.id,rig.steering,camera,rect,...key),'down')
  const ray=new Raycaster()
  for(const layer of [0,1]){
    display.layers.set(layer)
    for(let i=0;i<3;i++){
      const pt=project(display,-.09,(.5-(100+i*39)/288)*.116,0)
      assert.equal(offRoadButton(ray,display,camera,rect,...pt),'tab'+i)
    }
    assert.equal(offRoadButton(ray,display,camera,rect,...project(display,.06,0,0)),undefined)
  }
})

test('Toyota fuel and coolant needles follow separate sender values on their original pivots',async()=>{
  for(const id of ['hilux','fortuner']){
    const rig=importedRig(await model(id),vehicles.find(v=>v.id===id))
    const c=new Car()
    c.meters={coolant:63,remaining:60,capacity:80}
    const heat=rig.body.getObjectByName('Coolant temperature'),fuel=rig.body.getObjectByName('Fuel level')
    rig.update(c,{},.1)
    const before=[heat.quaternion.clone(),fuel.quaternion.clone()]
    c.meters.coolant=99
    rig.update(c,{},.1)
    assert.ok(!heat.quaternion.equals(before[0])&&fuel.quaternion.equals(before[1]))
    c.meters.remaining=8
    rig.update(c,{},.1)
    assert.ok(!fuel.quaternion.equals(before[1]))
  }
})

test('SUV wheels run concentric and the brakes steer without spinning with the rim',async()=>{
  for(const id of ['xuv','lc300','scorpio']){
    const v=vehicles.find(v=>v.id===id),truck=await model(id),rig=importedRig(truck,v)
    const car=new Car(),belts=new Set()
    for(const wheel of rig.wheels){
      const part=n=>wheel.getObjectByName(wheel.name+'_'+n)
      const tyre=id==='scorpio'?wheel.getObjectByName('Scorpio casing'):part(id==='xuv'?46:15)
      const center=tyre.geometry.boundingBox.getCenter(new Vector3())
      assert.ok(center.length()<.001,id+' '+wheel.name+' off centre')
      const tread=wheel.getObjectByName('Off-road tread').geometry
      belts.add(tread)
      const p=tread.attributes.position
      let radius=0
      for(let i=0;i<p.count;i++)radius=Math.max(radius,Math.hypot(p.getY(i),p.getZ(i)))
      assert.ok(Math.abs(radius-v.radius)<.0001)
      const brake=wheel.parent.getObjectByName(id==='xuv'?'XUV caliper':id==='lc300'?'LC300 caliper':wheel.name+'_0')
      assert.equal(brake.parent,wheel.parent)
      brake.geometry.computeBoundingBox()
      const pad=brake.geometry.boundingBox.getCenter(new Vector3())
      assert.ok(pad.length()>.055&&pad.length()<.2)
      if(id==='xuv'){
        const disk=wheel.getObjectByName('XUV rotor')
        assert.ok(disk.geometry.boundingBox.getCenter(new Vector3()).length()<.025)
      }
      const contact=car.contacts[rig.wheels.indexOf(wheel)]
      contact.steer=.35;contact.compression=.07
      rig.update(car,{},1/60);truck.updateMatrixWorld(true)
      const fixed=brake.matrixWorld.clone(),before=wheel.matrixWorld.clone()
      contact.spin=2.7
      rig.update(car,{},1/60);truck.updateMatrixWorld(true)
      assert.ok(brake.matrixWorld.equals(fixed)&&!wheel.matrixWorld.equals(before))
    }
    assert.equal(belts.size,1)
  }
})

test('SUV lenses follow the selected gear and brakes without lighting the body or cabin',async()=>{
  for(const v of vehicles.filter(v=>v.series==='SUVs')){
    const truck=await model(v.id),rig=importedRig(truck,v),car=new Car(),lamps={}
    rig.body.traverse(o=>{
      if(!o.isMesh)return
      const {material:m,geometry:g}=o
      if(['Brake','Lamp','Reverse','Stop strip'].includes(m.name)){
        const a=g.index.array,p=g.attributes.position
        assert.ok(a.length>0)
        for(const i of a){
          assert.ok(p.getZ(i)*(m.name==='Lamp'?-1:1)>1.55,v.id+' interior light leak')
          if(v.id==='scorpio'&&m.name==='Brake')assert.ok(p.getY(i)>.6,'Lit bumper reflector')
        }
        if(m.emissiveMap)assert.equal(g.attributes.uv1.count,p.count)
        lamps[m.name]=m
      }
    })
    car.gear=1;car.speed=-1
    rig.update(car,{},1/60);rig.setNight(1)
    assert.ok(lamps.Lamp.emissiveIntensity>1&&lamps.Brake.emissiveIntensity>0)
    assert.equal(lamps.Reverse.emissiveIntensity,0)
    assert.equal(lamps['Stop strip'].emissiveIntensity,0)
    car.gear=-1
    rig.update(car,{brake:true},1/60)
    assert.ok(lamps.Reverse.emissiveIntensity>1&&lamps['Stop strip'].emissiveIntensity>1)
    const paint=rig.parts.get(v.id==='xuv'?'Shell_None':'Shell_'+v.paint)
    assert.equal(paint.material.map.name,'Door seals')
    assert.equal(paint.material.emissive.getHex(),0)
    if(v.id==='lc300'){
      const media=rig.body.getObjectByName('Shell_8 media')
      assert.equal(media.geometry.index.count,16*3)
      assert.equal(media.material.emissiveMap,rig.parts.get('Shell_8').material.map)
      const {position,uv}=media.geometry.attributes
      for(const i of media.geometry.index.array)assert.ok((uv.getX(i)-.5)*position.getX(i)>0)
    }
  }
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
