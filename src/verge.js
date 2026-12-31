import {stream,channel,wheelLine} from './expedition.js'
import * as T from 'three'
import {random,noise,road,dir,offset,clamp,smooth} from './world.js'
import {ground} from './sim.js'
import {forest,coast,trail,winter} from './catalog.js'

// A single tuft of individually arched blades. The narrow bases share a
// buried root, with longer inner leaves and lower, wider outside leaves.
function tufts(){
  const p=[],c=[],index=[],normals=[],rng=random(31)
  for(let j=0;j<14;j++){
    const phi=j*2.4,u=Math.cos(phi),v=Math.sin(phi),k=p.length/3
    const reach=.17+.39*rng(),height=(1.24-reach)*(.63+.46*rng())
    const width=.012+.023*rng(),shade=.84+.32*rng()
    for(const t of [0,.57,1]){
      for(const side of t===1?[0]:[-1,1]){
        const w=width*side*(1-.46*t),lean=reach*(.16+.84*t*t)
        p.push(v*w+u*lean,height*t-.096*(1-t),v*lean-u*w)
        const b=(.31+1.09*t)*shade
        c.push(b,b,b*(1-.35*t))
        normals.push(-u*.36,.93,-v*.36)
      }
    }
    index.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
  const g=new T.BufferGeometry()
  for(const [a,b,n] of [['position',p,3],['color',c,3],['normal',normals,3]])
    g.setAttribute(a,new T.Float32BufferAttribute(b,n))
  g.setIndex(index)
  return g
}

export function verge(scene){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  material.name='Desert foliage'
  const geometry=tufts(),object=new T.Object3D(),width=16
  const patches=Array.from({length:12},()=>{
    const mesh=new T.InstancedMesh(geometry,material,winter?150:forest||coast?1060:440)
    mesh.name='Verge'
    mesh.receiveShadow=true
    scene.add(mesh)
    return mesh
  })
  const base=new T.Color(winter?0x79644b:forest?0x687c31:coast?0x90803e:0xbc8943)
  const light=new T.Color(winter?0xd9c89f:forest?0xb1b650:coast?0xdacc69:0xe3b766)
  const tint=new T.Color()
  function populate(mesh,sector){
    const rng=random(561+trail.seed+Math.imul(sector,7937))
    const count=mesh.instanceMatrix.count
    mesh.count=0
    // Bias the clumps towards the shoulder. Leave wheel ruts and the ocean clear.
    for(let i=0;i<count*.44&&mesh.count<count;i++){
      const s=width*(sector+rng()),side=i%2?1:-1
      const d=(trail.terrain?1.96:3.18)+Math.pow(rng(),1.55)*17
      const x=road(s)+side*d/Math.cos(dir(s))
      const patch=noise(x*.24,s*.22)*.71+noise(x*.73,s*.52)*.29
      if(patch<(winter?.12:forest||coast?-.29:-.09))continue
      const height=(winter?.26:forest?.44:coast?.55:.41)*(.45+.94*rng())*(1+.52*patch)
      const blend=clamp(.42+.53*noise(x*.12,s*.09)+.34*patch)
      const group=2+Math.floor(rng()*6)
      for(let j=0;j<group&&mesh.count<count;j++){
        const X=x+(rng()-.5)*1.92,S=s+(rng()-.5)*1.26
        const bank=Math.abs(offset(X,S))
        if(trail.terrain){
          if(Math.abs(wheelLine(X,S,offset(X,S)))<1.73||stream&&channel(X,S)<1.05)continue
        }else if(bank<3.06)continue
        const y=ground(X,S)
        if(coast&&y<.63)continue
        const h=height*(.54+.74*rng())*(.26+.74*smooth(trail.terrain?1.72:3.06,4.6,bank))
        object.position.set(X,y-.024,-S)
        object.rotation.set(0,rng()*6.28,0)
        object.scale.set(h*1.1,h,h*1.1)
        object.updateMatrix()
        tint.copy(base).lerp(light,clamp(blend+rng()*.23)).multiplyScalar(.74+.48*rng())
        mesh.setColorAt(mesh.count,tint)
        mesh.setMatrixAt(mesh.count++,object.matrix)
      }
    }
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    mesh.computeBoundingSphere()
    mesh.userData.sector=sector
  }
  scene.userData.updateVerge=(s,low=false)=>{
    const center=Math.floor(s/width)
    for(let i=-6;i<6;i++){
      const tile=center+i,mesh=patches[(tile%12+12)%12]
      mesh.visible=!low||Math.abs(i+.5)<3
      if(mesh.visible&&mesh.userData.sector!==tile)populate(mesh,tile)
    }
  }
  scene.userData.updateVerge(0)
}
