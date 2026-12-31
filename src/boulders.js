import * as T from 'three'
import {road,dir,random,noise,smooth,base} from './world.js'
import {ground} from './surfaces.js'
import {narrows,narrowing,rockLift} from './crawl.js'
import {features} from './lines.js'

// A low crown, a worn upstream face and a darker band at the waterline.
// Sample the same rock in world space as the tyres. A buried outer ring
// closes the seam against the coarser, streamed riverbed triangles.
function crown(o){
  const positions=[],colors=[],uv=[],indices=[],n=26
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=2*i/n-1,v=2*j/n-1
    const right=u*o.r,along=v*o.length
    const x=o.x+o.cos*right+o.sin*along,s=o.s+o.cos*along-o.sin*right
    const lift=rockLift(o,x,s),y=ground(x,s)+lift
    const rim=i===0||i===n||j===0||j===n
    const worn=smooth(.04,.32,lift)
    const wet=1-smooth(-.01,.24,y-base(s))
    const vein=noise(4.3*x+2.2*s,1.17*s)
    const shade=(.28+.41*worn+.076*vein)*(1-.6*wet)
    positions.push(x,y-(rim?.175:0),-s)
    colors.push(shade*(.8-.29*wet),shade*(.9-.12*wet),shade)
    uv.push(.47*right+.12*along,.44*along+.28*lift-.14*right)
    if(i&&j){
      const k=j*(n+1)+i
      indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function boulders(scene,obstacles,contacts,material,placeStone){
  if(!narrows.length)return
  const rng=random(71593)
  function ledge(s,u,step){
    const a=dir(s),cos=Math.cos(a),sin=Math.sin(a),x=road(s)+u/cos
    const r=1.36+rng()*.096,length=1.63+.37*rng()
    const o={x,s,r,step,length,cos,sin,hazard:'split',top:ground(x,s)+step}
    obstacles.push(o)
    contacts.stamp(x,s,1.37*r,.72)
    if(o.top-step<base(s))scene.userData.riverRocks?.push(o)
    const mesh=new T.Mesh(crown(o),material)
    mesh.name='River ledge'
    mesh.castShadow=mesh.receiveShadow=true
    mesh.userData={center:s,radius:220}
    scene.add(mesh)
  }
  const heights=[.44,.58,.46,.64,.54,.475,.695,.61]
  let i=0
  for(const e of features)if(e.kind==='split')ledge(e.s,e.u,heights[i++%heights.length])
  for(const [mid,span,tight,step] of narrows){
    if(step)ledge(mid,2.97*tight,step)
    for(const side of [-1,1]){
      // Stagger the outcrops so the openings vary both in width and line.
      // The loose fans at the ends leave room to turn onto the bank.
      for(let s=mid-span+rng()*4;s<mid+span;s+=1.42+2.27*rng()){
        if(step&&side===tight&&Math.abs(mid-s)<4.1)continue
        const inset=narrowing(s)
        const r=.46+1.18*rng()**1.6,h=r*(.58+.81*rng())
        const gap=(side===tight?1.52:1.73)+.23*rng()+(1-inset)*(1.1+1.65*rng())
        const x=road(s)+side*(gap+r)/Math.cos(dir(s)),y=ground(x,s)
        placeStone(x,s,y,r,h,rng())
        obstacles.push({x,s,r,top:y+h,hazard:'outcrop'})
        contacts.stamp(x,s,1.6*r,.8)
        if(y<base(s))scene.userData.riverRocks?.push({x,s,r})
      }
    }
  }
}
