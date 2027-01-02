import * as T from 'three'

import {moulds} from './handling.js'

export function trailRubber(id,radius){
  const [bead,section,count,depth]=moulds[id],half=section/2
  const outer=radius*1000,height=outer-bead,step=2*Math.PI/count
  const xyz=[],indices=[],shade=[]
  function vertex(x,a,r,tone){
    xyz.push(x*half/1000,r*Math.cos(a)/1000,r*Math.sin(a)/1000)
    shade.push(tone,tone,tone)
    return xyz.length/3-1
  }
  // One watertight annulus with a raised bead protector, two moulding
  // seams and a darker channel floor. The rim seats inside the bead.
  const side=[[.77,0],[.91,0],[.94,.03],[.94,.07],[.925,.09],[.957,.14],
    [.984,.28],[.997,.32],[.986,.34],[1,.45],[1,.6],[.987,.61],[.997,.63],
    [.963,.72],[.905,.8],[.81,.84]]
  const left=side.map(([x,h])=>[-x,Math.min(outer-depth-4,bead+height*h)])
  const profile=[...left,[-.45,outer-depth],[0,outer-depth],[.45,outer-depth],...left.reverse().map(([x,r])=>[-x,r])]
  const n=count*3
  for(let k=0;k<profile.length;k++){
    const [x,r]=profile[k]
    for(let i=0;i<n;i++){
      const a=vertex(x,step*i/3,r,r>=outer-depth-5?.28:.72)
      const b=k*n+(i+1)%n,c=(b+n)%(profile.length*n),d=(a+n)%(profile.length*n)
      indices.push(a,b,d,b,c,d)
    }
  }
  function face(p,q,r,s,t){
    const a=vertex(...p,t),b=vertex(...q,t),c=vertex(...r,t),d=vertex(...s,t)
    indices.push(a,b,c,a,c,d)
  }
  // Two staggered chevrons separated by a thin cut. Bevel the leading
  // edge and wrap alternating shoulder teeth down over the sidewall.
  for(let i=0;i<count;i++)for(const sign of [-1,1]){
    const large=(i+(sign===1?1:0))%2===0
    const phase=(i+(sign>0?.48:0))*step
    function block(from,to,lead,slope,width,drop=0){
      const ring=(h,shrink)=>{
        const pts=[]
        for(const [u,t] of [[from,-1],[from,1],[to,1],[to,-1]]){
          const x=sign*(u+(u===from?1:-1)*shrink)
          const a=phase+step*(lead+t*(width-shrink*.95)+slope*u)
          const shoulder=Math.max(0,u-.77)
          const r=outer-shoulder*height*.52-drop-h
          pts.push([x,a,r])
        }
        return sign<0?pts.reverse():pts
      }
      const cap=ring(0,.026),lip=ring(1.9,.008),root=ring(depth+4,0)
      face(...cap,large?1:.91)
      for(let k=0;k<4;k++){
        const j=(k+1)%4
        face(lip[k],lip[j],cap[j],cap[k],.82)
        face(root[k],root[j],lip[j],lip[k],.48)
      }
    }
    const atv=id==='polaris'||id==='buggy',bend=atv?.88:.57
    const split=large?.51:.38
    block(.014,split,.04,bend,.305)
    block(split+.043,large?.88:.94,.54,atv?.23:-.34,large?.32:.36)
    // A radial cleat tapers towards the shoulder. Lower endpoints are
    // buried in the sidewall, leaving the concentric bead ribs intact.
    const x=large?1.018:1.003,y=outer-(large?.33:.25)*height
    const a=phase+step*.22,b=a+step*(large?.26:.20)
    const strip=[[.82,outer-6],[.953,outer-13],[x,y],[.93,y-8]]
    for(let k=0;k<3;k++){
      const [u,r]=strip[k],[v,s]=strip[k+1]
      const corners=[[sign*u,a,r],[sign*u,b,r],[sign*v,b,s],[sign*v,a,s]]
      if(sign<0)corners.reverse()
      face(...corners,.74)
      for(const j of [a,b]){
        const wall=[[sign*u,j,r],[sign*v,j,s],[sign*.79,j,s-12],[sign*.79,j,r-12]]
        if((sign>0)===(j===b))wall.reverse()
        face(...wall,.47)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  g.setIndex(indices)
  g.computeVertexNormals();g.computeBoundingBox()
  return g
}

export function fitTrailTyres(v,parts,wheels){
  if(v.id==='roxx')return // Its replacement casing also serves as the spare.
  const geom=trailRubber(v.id,v.radius)
  const mat=new T.MeshStandardMaterial({name:'Tread',color:0x38393b,roughness:.88,vertexColors:true})
  const fit=parent=>{
    const mesh=new T.Mesh(geom,mat)
    mesh.name='Off-road tread'
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  for(const wheel of wheels){
    // Some imports combine spokes and tyre into one primitive. Leave the
    // brakes and rim UVs alone and discard only faces outside the bead.
    for(const o of wheel.children){
      if(!o.isMesh)continue
      const g=o.geometry,p=g.attributes.position,idx=g.index
      const threshold=(moulds[v.id][0]+9)/1000
      const keep=[],size=idx?.count??p.count
      const inRim=i=>p.getY(i)**2+p.getZ(i)**2<=threshold**2
      for(let t=0;t<size;t+=3){
        const a=idx?idx.getX(t):t,b=idx?idx.getX(t+1):t+1,c=idx?idx.getX(t+2):t+2
        if(inRim(a)||inRim(b)||inRim(c))keep.push(a,b,c)
      }
      if(!keep.length)o.visible=false
      else if(keep.length<size)g.setIndex(keep)
    }
    fit(wheel)
  }
  const spare=parts.get({wrangler:'Shell_43',jay:'Shell_49'}[v.id])
  if(spare){
    spare.geometry.computeBoundingBox()
    const tyre=fit(spare.parent)
    spare.geometry.boundingBox.getCenter(tyre.position)
    tyre.rotation.y=-Math.PI/2
    spare.visible=false
  }
}
