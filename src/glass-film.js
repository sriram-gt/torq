import * as T from 'three'
import {onGlass} from './panes.js'

// Project drops from the actual curved pane into a compact slope map. A
// change of view reprojects the same water. The scene colour is sampled in
// the normal composite pass, without a second render of the landscape.
export function glassFilm(){
  const width=1024,height=576
  const bytes=new Uint8Array(width*height*4)
  const texture=new T.DataTexture(bytes,width,height)
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  const matrix=new T.Matrix4(),p=new T.Vector3(),tail=new T.Vector3()
  let active=false
  // Premultiply the encoded normal and pane depth by coverage so bilinear
  // filtering at the edge of a drop cannot generate a displacement halo.
  function dab(x,y,rx,ry,weight,z,lean){
    const left=Math.max(0,Math.floor(x-rx-.35)),right=Math.min(width-1,Math.ceil(x+rx+.35))
    const top=Math.max(0,Math.floor(y-ry)),bottom=Math.min(height-1,Math.ceil(y+ry))
    for(let j=top;j<=bottom;j++){
      const b=(j-y)/ry
      const dx=lean*b*(1-b*b)
      for(let i=left;i<=right;i++){
        const a=(i-x)/rx+dx
        const q=1-a*a-b*b
        if(q<=0)continue
        const k=4*(j*width+i)
        const mask=Math.round(255*weight*Math.min(1,q*2.4))
        if(bytes[k+2]>=mask)continue
        bytes[k]=mask*(.5+.48*a)
        bytes[k+1]=mask*(.5+.48*b)
        bytes[k+2]=mask
        bytes[k+3]=mask*z
      }
    }
  }
  function project(film,camera){
    const wet=!!film?.water.length
    if(!wet&&!active)return
    bytes.fill(0)
    texture.needsUpdate=true
    active=wet
    if(!wet)return
    const {body,g,water}=film
    body.updateWorldMatrix(true,false)
    matrix.multiplyMatrices(camera.matrixWorldInverse,body.matrixWorld)
    const fy=.5*camera.projectionMatrix.elements[5]*height
    const fx=.5*camera.projectionMatrix.elements[0]*width
    for(const d of water){
      onGlass(g,d.x,d.s,.002,p).applyMatrix4(matrix)
      if(p.z>=-camera.near)continue
      const scale=-1/p.z,z=Math.min(1,-p.z*.4)
      const x=width*.5+p.x*scale*fx,y=height*.5-p.y*scale*fy
      if(x< -12||y< -12||x>width+12||y>height+12)continue
      const r=d.r*scale
      const opacity=Math.min(1,(d.life-d.age)*2)*Math.min(.96,.27+336*d.r)
      const rx=.83+r*fx,ry=.83+r*fy*(1.06+Math.min(.86,d.tail*36))
      dab(x,y,rx,ry,opacity,z,Math.sin(351*d.x)*.29)
      if(d.tail<.002)continue
      const t=d.tail/Math.max(.0001,Math.hypot(d.dx,d.ds))
      onGlass(g,d.x-t*d.dx,d.s-t*d.ds,.002,tail).applyMatrix4(matrix)
      if(tail.z>=-camera.near)continue
      const dx=width*.5-tail.x/tail.z*fx-x,dy=height*.5+tail.y/tail.z*fy-y
      const n=Math.min(40,Math.ceil(Math.hypot(dx,dy)))
      for(let j=1;j<=n;j++){
        const u=j/n
        dab(x+dx*u,y+dy*u,.58+rx*.21,1.26,opacity*.51*(1-u),z,0)
      }
    }
  }
  return {texture,project}
}
