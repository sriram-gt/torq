import {fir} from './biomes.js'
import {shelf,stream,channel} from './expedition.js'
import * as T from 'three'
import {sprayMap} from './sprays.js'
import {road,dir,ground,random,checkpoints} from './sim.js'
import {forest,coast,trail,winter} from './catalog.js'

// Batch the standing timber into a single mesh. Each anchor owns the same
// station, trunk radius and strap elevation used by collision and recovery.
export function recoveryTrees(scene,obstacles,contacts){
  const shade=random(319),rand=random(529+trail.seed),p=[],colors=[],indices=[],uv=[]
  const trunk=new T.CylinderGeometry(1,1.28,1,9)
  const twig=new T.CylinderGeometry(.62,1,1,4,1,true)
  const shoots=random(trail.seed+763)
  const v=new T.Vector3(),up=new T.Vector3(0,1,0),axis=new T.Vector3(),q=new T.Quaternion()
  const tint=new T.Color()
  function stamp(g,point,scale,color){
    const first=p.length/3
    tint.set(color)
    for(let i=0;i<g.attributes.position.count;i++){
      v.fromBufferAttribute(g.attributes.position,i)
      // Bark has longitudinal fissures. Woven straps keep their bright finish.
      const bark=scale.y>.22
      const f=bark?.69+.16*v.y+shade()*.24+.22*Math.sin(24*v.x+15*v.z):1.16
      uv.push(.018,.026)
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
    stamp(r<.05?twig:trunk,a.clone().lerp(b,.5),vec(r,length,r),color)
  }
  // Each shoot unfolds around a branch node. A curved ridge catches sky
  // light and keeps the separate sprays readable when seen from below.
  function spray(start,azimuth,length,rise){
    const ca=Math.cos(azimuth),sa=Math.sin(azimuth),width=length*(.35+.23*shoots())
    const roll=shoots()-.5
    const hue=shoots()
    tint.set(winter?0x97aeb8:forest?0x3d672c:coast?0x657843:0x938536)
      .lerp(new T.Color(winter?0xf8fcff:forest?0x90aa45:coast?0xb2af55:0xd2b855),hue*hue)
    const k=p.length/3
    for(const d of [0,1])for(const side of [-1,0,1]){
      const w=side*width
      const f=(.83+1.06*d)*(.82+.19*shoots())*(side?1:1.22)
      p.push(start.x+length*d*ca-w*sa,start.y+rise*d+w*roll-.47*Math.abs(w),start.z+length*d*sa+w*ca)
      uv.push((side+1)*.5,d)
      colors.push(tint.r*f,tint.g*f,tint.b*f)
    }
    for(const i of [k,k+1])indices.push(i,i+1,i+3,i+3,i+1,i+4)
  }
  const stands=new Map()
  let template
  function broadleaf(pt,h){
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
        for(let t=0;t<6;t++){
          const a=theta+2.4*t+shoots()*.6
          const node=tip.clone().lerp(joint,t===0?.65:shoots()*.28)
          const elbow=node.clone().add(vec(.25*Math.cos(a),.07+.14*shoots(),.25*Math.sin(a)))
          limb(node,elbow,.017)
          const lift=forest?.75:coast?.49:.35
          spray(elbow,a,.61+.46*shoots(),lift*(.52+shoots()))
          spray(elbow,a+1.56,.43+.34*shoots(),lift*(.26+shoots()))
        }
      }
    }
  }
  for(let i=0,s=13;s<checkpoints.at(-1)+18;s+=8+Math.floor(rand()*4),i++){
    const side=i%2?1:-1
    let x
    for(const spread of [6.7,8.4,10.1,-6.7]){
      const test=road(s)+side*(spread+rand()*.55)/Math.cos(dir(s))
      if(stream&&channel(test,s)<1.14)continue
      if(coast&&ground(test,s)<1.4||obstacles.some(o=>Math.hypot(test-o.x,s-o.s)<o.r+.85))continue
      x=test;break
    }
    if(x===undefined)continue
    plant(x,s)
  }
  // The first right-bank tree beyond Red Mesa's slot is screened by the
  // sandstone wall. Give the opposite shoulder a clear pull before the bend.
  if(trail.id==='mesa')plant(road(10)+6.85/Math.cos(dir(10)),10)
  function plant(x,s){
    const y=ground(x,s),h=forest?4.1:coast?3.3:2.7
    const pt=(a,b,c)=>vec(x+a,y+b,-s+c)
    obstacles.push({x,s,y:y+1.01,r:.33,anchor:true})
    contacts.stamp(x,s,1.6,.95)
    const tile=Math.floor(s/128)
    if(!stands.has(tile))stands.set(tile,[])
    stands.get(tile).push([x,y,-s])
    if(template)return
    template=vec(x,y,-s)
    if(!shelf)broadleaf(pt,h)
    for(const [level,width,r,color] of [[1,.21,.29,0x202427],[1,.13,.298,0xff950c],[1.04,.021,.303,0xffedba]]){
      limb(pt(0,level-width/2,0),pt(0,level+width/2,0),r,color)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  if(!template)return
  g.translate(-template.x,-template.y,-template.z)
  // Turn leaf normals away from the heart of the crown, independent of card winding.
  const n=g.attributes.normal
  for(let i=0;i<n.count;i++)if(uv[i*2]!==.018){
    v.set(p[3*i]-template.x,1.9,p[3*i+2]-template.z).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,map:sprayMap('leaf'),side:T.DoubleSide,alphaTest:.39})
  material.name='Recovery canopy'
  // Alpine anchors use the same fir boughs as the adjacent stand. Keep
  // strap height and trunk girth fixed as the tree height varies.
  const atlas=scene.userData.scans?.foliage
  const pine=shelf&&fir(shoots,true,atlas)
  const needles=shelf&&new T.MeshLambertMaterial({vertexColors:true,map:atlas??sprayMap('fir'),side:T.DoubleSide,alphaTest:.235})
  if(needles)needles.name='Silver fir'
  for(const [tile,locations] of stands){
    const mesh=new T.InstancedMesh(g,material,locations.length)
    locations.forEach(([x,y,z],i)=>{
      mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(z*1.13).scale(vec(1+.067*Math.sin(z),1,1+.07*Math.cos(z))).setPosition(x,y,z))
    })
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name='Recovery trees'
    mesh.userData={center:tile*128+64,radius:385}
    scene.add(mesh)
    if(shelf){
      const trees=new T.InstancedMesh(pine,needles,locations.length)
      locations.forEach(([x,y,z],i)=>{
        trees.setMatrixAt(i,new T.Matrix4().makeRotationY(z*1.13).scale(vec(10.9,8+4*shoots(),10.9)).setPosition(x,y,z))
      })
      trees.castShadow=trees.receiveShadow=true
      trees.name='Recovery firs'
      trees.userData=mesh.userData
      scene.add(trees)
    }
  }
  trunk.dispose();twig.dispose()
}
