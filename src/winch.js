import * as T from 'three'
import {attach,anchors,cableSpan,nose} from './recovery.js'
import {vehicle} from './catalog.js'
import {ground} from './sim.js'

export function winch(scene,body,c,notice){
  const $=id=>document.getElementById(id)
  $('recovery').hidden=false
  const rope=new T.InstancedMesh(new T.CylinderGeometry(.021,.021,1,8),
    new T.MeshStandardMaterial({color:0xfc8b16,emissive:0x7d3107}),24)
  rope.frustumCulled=false
  rope.castShadow=true
  rope.name='Synthetic winch rope'
  const hook=new T.Mesh(new T.TorusGeometry(.064,.018,10,24),
    new T.MeshStandardMaterial({color:0xff680d,metalness:.48,roughness:.45,emissive:0x802500}))
  if(vehicle.id==='polaris')hook.scale.setScalar(.65)
  scene.add(rope,hook)
  const start=new T.Vector3(),end=new T.Vector3(),p=new T.Vector3(),last=new T.Vector3()
  const temp=new T.Object3D(),axis=new T.Vector3(),up=new T.Vector3(0,1,0)
  const drum=new T.Group()
  const steel=new T.MeshStandardMaterial({color:0x363c41,metalness:.68,roughness:.34})
  const fairlead=new T.MeshStandardMaterial({color:0xb2b7ba,metalness:.78,roughness:.27})
  const mount=new T.Group()
  mount.position.set(0,vehicle.fairlead,-nose)
  if(vehicle.id==='polaris')mount.scale.setScalar(.65)
  body.add(mount)
  function housing(x,y,z,w,h,d,material){
    const box=new T.Mesh(new T.BoxGeometry(w,h,d),material)
    box.position.set(x,y,z);box.castShadow=true;mount.add(box)
  }
  if(!['kestrel','buggy'].includes(vehicle.id)){
    housing(0,-.077,.223,.56,.086,.263,steel)
    housing(0,-.081,.106,.65,.061,.306,steel)
    for(const side of [-1,1]){
      housing(side*.204,.028,.119,.093,.206,.192,steel)
      housing(side*.13,0,0,.025,.094,.032,fairlead)
      housing(0,side*.04,0,.259,.018,.034,fairlead)
    }
    mount.add(drum)
    drum.position.set(0,.025,.114)
    const core=new T.Mesh(new T.CylinderGeometry(.082,.082,.329,32),steel)
    core.rotation.z=Math.PI/2
    drum.add(core)
    const coils=new T.InstancedMesh(new T.TorusGeometry(.081,.008,6,26),rope.material,19)
    for(let i=0;i<19;i++)coils.setMatrixAt(i,new T.Matrix4().makeRotationY(Math.PI/2).setPosition((i-9)*.016,0,0))
    drum.add(coils)
    const band=new T.Mesh(new T.BoxGeometry(.068,.008,.008),fairlead)
    band.position.set(.05,.087,0);drum.add(band)
  }
  function release(){
    if(!c.line)return
    c.line=null
    notice('Winch released')
  }
  function connect(cycle=false){
    if(c.line&&!cycle)return
    if(Math.abs(c.speed)>1.5)return notice('Slow to 5 km/h to attach')
    const choices=anchors(c)
    const i=cycle?choices.findIndex(t=>t.tree===c.line?.tree)+1:0
    if(!attach(c,i))return notice('Face a striped tree within 42 m')
    notice('Tree '+(i%choices.length+1)+' of '+choices.length+'  ·  Hold F to pull')
  }
  let connected,returning=false
  function update(inspecting){
    const active=!!c.line
    if(active!==connected){
      if(!active&&returning&&c.recoveryBrake>0)notice('Back on trail · Winch released')
      connected=active
      $('hook').setAttribute('aria-pressed',active)
      $('hook').lastElementChild.textContent=active?'Hold to reel':'Hold to winch'
      $('unhook').hidden=$('anchor').hidden=$('reel').hidden=!active
    }
    rope.visible=active&&!inspecting
    hook.visible=!inspecting
    if(inspecting)return
    body.updateWorldMatrix(true,false)
    start.set(0,vehicle.fairlead,-nose).applyMatrix4(body.matrixWorld)
    if(!active){
      hook.position.set(0,vehicle.fairlead-.043,-nose-.031).applyMatrix4(body.matrixWorld)
      body.getWorldQuaternion(hook.quaternion)
      return
    }
    returning=c.line.returning
    const {tree,load}=c.line
    const {distance}=cableSpan(c,tree)
    drum.rotation.x=-c.line.wound/.081
    $('reel').textContent=(c.line.rate?'Reeling':'Held')+' · '+c.line.length.toFixed(1)+' m · '+(load/1000).toFixed(1)+' kN'
    end.set(tree.x,tree.y,-tree.s)
    end.addScaledVector(axis.subVectors(start,end).normalize(),.31)
    hook.position.copy(end);hook.lookAt(start)
    last.copy(start)
    for(let i=0;i<rope.count;i++){
      const t=(i+1)/rope.count
      p.lerpVectors(start,end,t)
      p.y-=Math.sin(Math.PI*t)*Math.min(1.6,distance*.033+Math.max(0,c.line.length-distance)*.66)/(1+load/1500)
      p.y=Math.max(p.y,ground(p.x,-p.z)+.047)
      axis.subVectors(p,last)
      temp.scale.y=axis.length()+.006
      temp.position.lerpVectors(p,last,.5)
      temp.quaternion.setFromUnitVectors(up,axis.normalize())
      temp.updateMatrix()
      rope.setMatrixAt(i,temp.matrix)
      last.copy(p)
    }
    rope.instanceMatrix.needsUpdate=true
  }
  return {connect,release,update}
}
