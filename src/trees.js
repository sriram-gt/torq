import * as T from 'three'
import {road,dir,ground,random,checkpoints} from './sim.js'
import {forest,coast,trail,winter} from './catalog.js'

// Batch the standing timber into a single mesh. Each anchor owns the same
// station, trunk radius and strap elevation used by collision and recovery.
export function recoveryTrees(scene,obstacles,contacts){
  const shade=random(319),rand=random(529+trail.seed),p=[],colors=[],indices=[]
  const trunk=new T.CylinderGeometry(1,1.28,1,9)
  const leaves=new T.IcosahedronGeometry(1,1),sprig=new T.IcosahedronGeometry(1,0)
  const v=new T.Vector3(),up=new T.Vector3(0,1,0),axis=new T.Vector3(),q=new T.Quaternion()
  const tint=new T.Color()
  function stamp(g,point,scale,color,rough=0){
    const first=p.length/3
    tint.set(color)
    for(let i=0;i<g.attributes.position.count;i++){
      v.fromBufferAttribute(g.attributes.position,i)
      const f=.76+.21*v.y+shade()*.2
      if(rough){
        // Displace shared corners identically to keep the canopy closed.
        const edge=Math.sin(v.x*14+v.z*13+v.y*6)
        v.multiplyScalar(1+rough*edge*.31)
      }
      v.multiply(scale).applyQuaternion(q).add(point)
      p.push(v.x,v.y,v.z)
      colors.push(tint.r*f,tint.g*f,tint.b*f)
    }
    if(g.index)for(const i of g.index.array)indices.push(first+i)
    else for(let i=0;i<g.attributes.position.count;i++)indices.push(first+i)
  }
  const vec=(x,y,z)=>new T.Vector3(x,y,z)
  function limb(a,b,r,color=0x695043){
    axis.subVectors(b,a)
    const length=axis.length()
    q.setFromUnitVectors(up,axis.normalize())
    stamp(trunk,a.clone().lerp(b,.5),vec(r,length,r),color)
  }
  const stands=new Map()
  let template
  for(let i=0,s=13;s<checkpoints.at(-1)+18;s+=16+Math.floor(rand()*4),i++){
    const side=coast?-1:i%2?1:-1
    let x
    for(const flank of [side,-side]){
      const test=road(s)+flank*(6.6+rand()*.75)/Math.cos(dir(s))
      if(coast&&ground(test,s)<1.4||obstacles.some(o=>Math.hypot(test-o.x,s-o.s)<o.r+.85))continue
      x=test;break
    }
    if(x===undefined)continue
    const y=ground(x,s),h=forest?4.1:coast?3.3:2.7
    const pt=(a,b,c)=>vec(x+a,y+b,-s+c)
    obstacles.push({x,s,y:y+1.01,r:.33,anchor:true})
    contacts.stamp(x,s,1.6,.95)
    const tile=Math.floor(s/128)
    if(!stands.has(tile))stands.set(tile,[])
    stands.get(tile).push([x,y,-s])
    if(template)continue
    template=vec(x,y,-s)
    limb(pt(0,-.55,0),pt(0,1.63,0),.236)
    const crown=pt(rand()*.54-.27,h,rand()*.46-.23)
    limb(pt(0,1.55,0),crown,.18)
    for(let j=0;j<9;j++){
      const theta=j*2.4+rand()*.4,a=Math.cos(theta),b=Math.sin(theta)
      const reach=.9+rand()*1.48
      limb(pt(a*.12,.51,b*.12),pt(a*.85,-.31,b*.85),.078)
      const joint=pt(a*.74,h+rand()-.53,b*.74)
      limb(crown.clone().lerp(pt(0,1.51,0),rand()*.7),joint,.076)
      for(let k=-1;k<=1;k++){
        const tip=pt(a*reach+b*k*.46,h+.28+rand()*(forest?2.6:1.3),b*reach-a*k*.46)
        limb(joint,tip,.039)
        q.identity()
        stamp(leaves,tip,vec(.81,forest?1.21:.48,.78),winter?0x768995:forest?0x385134:coast?0x626948:0x797436,.72)
        for(let n=0;n<3;n++){
          const angle=theta+2.1*n
          const bud=tip.clone().add(vec(Math.cos(angle)*.74,.17,Math.sin(angle)*.71))
          stamp(sprig,bud,vec(.285,.22,.36),winter?0xe0e9f2:forest?0x537047:coast?0x839156:0x979549,.92)
        }
      }
    }
    for(const [level,width,r,color] of [[1,.21,.29,0x202427],[1,.13,.298,0xff950c],[1.04,.021,.303,0xffedba]]){
      limb(pt(0,level-width/2,0),pt(0,level+width/2,0),r,color)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeVertexNormals()
  if(!template)return
  g.translate(-template.x,-template.y,-template.z)
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
  for(const [tile,locations] of stands){
    const mesh=new T.InstancedMesh(g,material,locations.length)
    locations.forEach(([x,y,z],i)=>{
      mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(z*1.13).setPosition(x,y,z))
    })
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name='Recovery trees'
    mesh.userData={center:tile*128+64,radius:385}
    scene.add(mesh)
  }
  trunk.dispose();leaves.dispose();sprig.dispose()
}
