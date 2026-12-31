import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {vehicles} from '../src/catalog.js'
import {importedRig} from '../src/imported-rig.js'
import {mirrors} from '../src/mirrors.js'
import {panes,linkage,motor,onGlass} from '../src/panes.js'
import {swept,windshield} from '../src/windshield.js'

globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

test('Each swept sector stays inside its glass and clears water on both passes',()=>{
  for(const {id} of vehicles){
    const pane=panes[id]
    for(const arm of linkage(id)){
      for(let i=0;i<=100;i++){
        const angle=arm.park+arm.sweep*i/100
        const x=arm.x+arm.r*arm.dir*Math.cos(angle)
        const s=arm.s+arm.r*arm.vertical*Math.sin(angle)
        assert.ok(Math.abs(x)<=pane.width/2&&s>=0&&s<=pane.height,id+' blade hits surround')
        if(id==='willys'||id==='jay')assert.ok(x*arm.x>0,id+' crosses split screen')
        const point=onGlass(pane,x,s,0,new T.Vector3())
        assert.ok(point.toArray().every(Number.isFinite))
        arm.angle=angle+.01;arm.last=angle-.01
        assert.ok(swept(arm,(x+arm.x)/2,(s+arm.s)/2))
        arm.angle=angle-.01;arm.last=angle+.01
        assert.ok(swept(arm,(x+arm.x)/2,(s+arm.s)/2))
        assert.equal(swept(arm,arm.x,arm.s),false)
      }
    }
  }
})
test('Wiper motor changes duty with rain and completes its return when the rain stops',()=>{
  function active(rain,speed){
    const step=motor()
    let moving=0
    for(let i=0;i<1200;i++)if(step(rain,speed,1/60))moving++
    return moving
  }
  assert.equal(active(0,0),0)
  assert.ok(active(.26,0)<active(.26,20))
  assert.ok(active(.26,20)<active(1,0))
  const step=motor()
  for(let i=0;i<21;i++)step(1,0,1/60)
  assert.ok(step(0,0,1/60)>.5)
  for(let i=0;i<100;i++)step(0,0,1/60)
  assert.equal(step(0,0,1/60),0)
})
test('Droplets drain and both carriers return to the original parked position',()=>{
  const body=new T.Group()
  const update=windshield(body,'scorpio',new T.Texture())
  const blades=body.getObjectByName('Wiper rubber')
  const atRest=blades.instanceMatrix.array.slice()
  for(let i=0;i<22;i++)update(1,8,1/60)
  assert.ok(update.state.drops>0)
  assert.notDeepEqual(blades.instanceMatrix.array,atRest)
  for(let i=0;i<66;i++)update(0,0,.1)
  assert.equal(update.state.drops,0)
  assert.deepEqual(blades.instanceMatrix.array,atRest)
})
for(const v of vehicles)test(v.id+' rear views fit their mounts and restore the main pass',async()=>{
  let rig
  if(v.imported){
    const bytes=await readFile('assets/'+v.id+'.glb')
    const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
    rig=importedRig(scene,v)
  }else rig={body:new T.Group()}
  const camera=new T.PerspectiveCamera(74,1.6,.09,1400)
  camera.position.fromArray(v.eye??[-.427,1.906,.255])
  const scene=new T.Scene()
  let target='main',draws=0
  const renderer={getRenderTarget:()=>target,setRenderTarget:t=>target=t,shadowMap:{autoUpdate:true},
    render(scene,eye){
      assert.notEqual(target,'main')
      assert.ok(eye.getWorldDirection(new T.Vector3()).z>.8)
      assert.ok(refresh.panels.every(p=>!p.lens.visible))
      draws++
    }}
  const refresh=mirrors(renderer,scene,rig,camera,v)
  assert.deepEqual(refresh.panels.slice(0,2).map(p=>p.side),[-1,1])
  let now=0
  for(const p of refresh.panels){
    const c=p.lens.getWorldPosition(new T.Vector3())
    // A crawler can have outboard wheels beyond its cage and mirrors.
    if(p.side)assert.ok(c.x*p.side>panes[v.id].width/2)
    else assert.ok(Math.abs(c.x)<.03)
    assert.ok(c.y>1&&c.y<2.2)
    const uv=p.lens.geometry.attributes.uv
    assert.ok(uv.array.every(a=>a>=0&&a<=1))
    camera.lookAt(c);camera.updateMatrixWorld()
    for(let i=0;i<4;i++)refresh(true,now+=35)
    assert.equal(p.ready,true)
    if(p.backing)assert.equal(p.backing.visible,false)
    // A bump changes incidence relative to the mirror, even with fixed steering.
    const before=p.eye.getWorldDirection(new T.Vector3())
    camera.position.y+=.014
    camera.updateMatrixWorld()
    for(let i=0;i<4;i++)refresh(true,now+=35)
    const after=p.eye.getWorldDirection(new T.Vector3())
    assert.ok(after.y<before.y,'a higher eye should reveal more ground')
    camera.position.y-=.014
    camera.updateMatrixWorld()
    if(v.id==='polaris'){
      rig.steering.rotation.y=.07
      for(let i=0;i<4;i++)refresh(true,now+=35)
      const turned=p.eye.getWorldDirection(new T.Vector3())
      assert.ok(turned.angleTo(before)>.01)
      rig.steering.rotation.y=0
    }
  }
  assert.ok(draws>=2)
  assert.equal(target,'main')
  assert.equal(renderer.shadowMap.autoUpdate,true)
  refresh(false,now)
  assert.ok(refresh.panels.every(p=>!p.lens.visible&&(!p.backing||p.backing.visible)))
})
