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
  scene.add(rope,hook)
  const start=new T.Vector3(),end=new T.Vector3(),p=new T.Vector3(),last=new T.Vector3()
  const temp=new T.Object3D(),axis=new T.Vector3(),up=new T.Vector3(0,1,0)
  function toggle(cycle=false){
    if(c.line&&!cycle){c.line=null;return notice('Winch released')}
    if(Math.abs(c.speed)>1.5)return notice('Slow to 5 km/h to attach')
    const choices=anchors(c)
    const i=cycle?choices.findIndex(t=>t.tree===c.line?.tree)+1:0
    if(!attach(c,i))return notice('Face a striped tree within 42 m')
    notice('Tree '+(i%choices.length+1)+' of '+choices.length+'  ·  Hold E to pull')
  }
  let connected
  function update(inspecting){
    const active=!!c.line
    if(active!==connected){
      connected=active
      $('hook').setAttribute('aria-pressed',active)
      $('hook').lastElementChild.textContent=active?'Release':'Winch'
      $('anchor').hidden=$('reel').hidden=!active
    }
    rope.visible=active&&!inspecting
    hook.visible=!inspecting
    if(inspecting)return
    body.updateWorldMatrix(true,false)
    start.set(0,vehicle.fairlead,-nose).applyMatrix4(body.matrixWorld)
    if(!active){
      hook.position.set(.08,vehicle.fairlead-.043,-2.596).applyMatrix4(body.matrixWorld)
      body.getWorldQuaternion(hook.quaternion)
      return
    }
    const {tree,load}=c.line
    const {distance}=cableSpan(c,tree)
    $('reel').textContent='E  ·  Pull   '+distance.toFixed(1)+' m   '+(load/1000).toFixed(1)+' kN'
    end.set(tree.x,tree.y,-tree.s)
    end.addScaledVector(axis.subVectors(start,end).normalize(),.31)
    hook.position.copy(end);hook.lookAt(start)
    last.copy(start)
    for(let i=0;i<rope.count;i++){
      const t=(i+1)/rope.count
      p.lerpVectors(start,end,t)
      p.y-=Math.sin(Math.PI*t)*Math.min(.8,distance*.035)/(1+load/1500)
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
  return {toggle,update}
}
