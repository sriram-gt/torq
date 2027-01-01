import * as T from 'three'
import {features} from './lines.js'
import {boulders} from './boulders.js'
import {deadfall} from './deadfall.js'
import {formations} from './terrain-formations.js'
import {trail,forest,coast,winter} from './catalog.js'
import {road,dir,random,base} from './world.js'
import {ground} from './surfaces.js'

export function hazards(scene,obstacles,contacts,stone){
  const rng=random(642+trail.seed),obj=new T.Object3D()
  const scans=scene.userData.scans
  const rock=scans?new T.MeshStandardMaterial({map:scans.rock,normalMap:scans.normal,roughness:.73,vertexColors:true}):scene.userData.surfaces.rockMat
  const logs=deadfall(scene),geo=stone(3),groups=new Map()
  function instance(s,color){
    const tile=Math.floor(s/160)
    if(!groups.has(tile))groups.set(tile,[])
    obj.updateMatrix()
    groups.get(tile).push([obj.matrix.clone(),new T.Color(color).multiplyScalar(.74+.46*rng())])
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
      logs.log(e,front,back)
      // Preserve existing course seeds. Previously three trunk colours,
      // nine branch poses and four forks consumed these random samples.
      for(let i=0;i<3+9*5+4;i++)rng()
      for(let k=0;k<=10;k++){
        const q=front.clone().lerp(back,k/10)
        block(q,.34-.08*k/10)
      }
    }else{
      const count=e.kind==='split'?1:2+Math.floor(rng()*3)
      for(let i=0;i<count;i++){
        const radius=i?r*(.48+.51*rng()):r
        const p=pt(u-i*side*r*.83,i?e.skew*i+rng()*.71:0,.115*radius)
        obj.position.copy(p)
        obj.scale.set(radius,radius*e.rise*(1+rng()*.52),radius*(.92+.36*rng()))
        obj.rotation.set(.26*(rng()-.5),rng()*6.28,.27*(rng()-.5))
        // Reserve the original tint draw so later log positions keep their seed.
        if(trail.id==='ford'&&e.kind==='split'){rng();continue}
        instance(s,scans?0xa2aab2:winter?0xb6c2cb:forest||coast?0x787575:0xb06849)
        block(p,radius)
        if(scene.userData.riverRocks&&p.y<base(-p.z))scene.userData.riverRocks.push({x:p.x,s:-p.z,r:radius})
      }
    }
  }
  formations(scene,obstacles,contacts,logs)
  logs.build()
  boulders(scene,obstacles,contacts,rock,(x,s,y,r,h,t)=>{
    obj.position.set(x,y+.07*r,-s)
    obj.scale.set(r,h,r*(.85+.34*t))
    obj.rotation.set(.28*t-.14,t*6.28,.16-.32*t)
    instance(s,t>.4?0xb5b7b4:0x949fac)
  })
  for(const [tile,list] of groups){
    const mesh=new T.InstancedMesh(geo,rock,list.length)
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name='Rock garden'
    mesh.userData={center:tile*160+80,radius:268}
    scene.add(mesh)
  }
}
