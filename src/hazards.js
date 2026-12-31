import * as T from 'three'
import {features} from './lines.js'
import {trail,forest,coast,winter} from './catalog.js'
import {road,dir,random,base} from './world.js'
import {ground} from './surfaces.js'

export function hazards(scene,obstacles,contacts,stone){
  const rng=random(642+trail.seed),obj=new T.Object3D(),up=new T.Vector3(0,1,0)
  const scans=scene.userData.scans
  const rock=scans?new T.MeshStandardMaterial({map:scans.rock,normalMap:scans.normal,roughness:.73,vertexColors:true}):scene.userData.surfaces.rockMat
  const bark=new T.MeshStandardMaterial({roughness:.94})
  const heart=new T.MeshStandardMaterial({roughness:.82})
  const geo=[stone(3),new T.CylinderGeometry(.68,1,1,12,1,true),new T.CylinderGeometry(1,1,1,14)]
  const mats=[rock,bark,heart],groups=new Map()
  const names=['Rock garden','Deadfall','Exposed heartwood']
  function instance(type,s,color){
    const tile=Math.floor(s/160)
    if(!groups.has(tile))groups.set(tile,[[],[],[]])
    obj.updateMatrix()
    groups.get(tile)[type].push([obj.matrix.clone(),new T.Color(color).multiplyScalar(.74+.46*rng())])
  }
  function timber(a,b,r,s,cut=false){
    obj.position.lerpVectors(a,b,.5)
    const axis=b.clone().sub(a)
    obj.scale.set(r,axis.length(),r)
    obj.quaternion.setFromUnitVectors(up,axis.normalize())
    instance(cut?2:1,s,cut?0xc29362:winter?0x5d5043:0x49301d)
  }
  for(const e of features){
    if(!e.solid)continue
    const {s,side,u,radius:r}=e
    const yaw=dir(s),a=Math.sin(yaw),b=Math.cos(yaw)
    const pt=(right,along,height)=>{
      const x=road(s)+right*b+along*a,z=s-right*a+along*b
      return new T.Vector3(x,ground(x,z)+height,-z)
    }
    function block(p,r){
      const x=p.x,z=-p.z
      obstacles.push({x,s:z,r,hazard:e.kind})
      contacts.stamp(x,z,1.53*r,.79)
    }
    if(e.wood){
      const front=pt(u+.36*side,0,.29),back=pt(u-side*(2.8+2.6*rng()),e.skew*3,.22)
      timber(front,back,.35,s)
      const axis=back.clone().sub(front).normalize()
      timber(front.clone().addScaledVector(axis,-.012),front,.344,s,true)
      timber(back,back.clone().addScaledVector(axis,.025),.23,s,true)
      for(let k=0;k<=10;k++){
        const q=front.clone().lerp(back,k/10)
        block(q,.34-.08*k/10)
        if(k===0||k===10)continue
        const tip=q.clone().add(new T.Vector3(rng()-.5,.34+rng()*.71,rng()*1.5-.75))
        timber(q,tip,.063+rng()*.073,s)
        if(k%2===0)timber(tip.clone().lerp(q,.36),tip.clone().addScaledVector(axis,.35),.038,s)
      }
    }else{
      const count=e.kind==='split'?1:2+Math.floor(rng()*3)
      for(let i=0;i<count;i++){
        const radius=i?r*(.48+.51*rng()):r
        const p=pt(u-i*side*r*.83,i?e.skew*i+rng()*.71:0,.115*radius)
        obj.position.copy(p)
        obj.scale.set(radius,radius*e.rise*(1+rng()*.52),radius*(.92+.36*rng()))
        obj.rotation.set(.26*(rng()-.5),rng()*6.28,.27*(rng()-.5))
        instance(0,s,scans?0xa2aab2:winter?0xb6c2cb:forest||coast?0x787575:0xb06849)
        block(p,radius)
        if(scene.userData.riverRocks&&p.y<base(-p.z))scene.userData.riverRocks.push({x:p.x,s:-p.z,r:radius})
      }
    }
  }
  for(const [tile,batches] of groups)for(const [k,list] of batches.entries()){
    if(!list.length)continue
    const mesh=new T.InstancedMesh(geo[k],mats[k],list.length)
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name=names[k]
    mesh.userData={center:tile*160+80,radius:268}
    scene.add(mesh)
  }
}
