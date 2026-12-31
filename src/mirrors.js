import * as T from 'three'
import {vehicle} from './catalog.js'

// Low-resolution rear views are staggered. The camera follows the mirror
// mount, independent of where the driver is looking.
const mounts={
  kestrel:[1.225,1.797,-.595,.196,.156],
  gannet:[1.213,1.761,-.588,.19,.13],
  thar:[1.123,1.829,-.756,.173,.173],
  viper:[1.121,1.755,-.673,.13,.084]
}
export function mirrors(renderer,scene,body){
  const [x,y,z,w,h]=mounts[vehicle.id]
  const eye=new T.PerspectiveCamera(48,w/h,.08,1400)
  eye.layers.enable(1)
  const panels=[-1,1].map(side=>{
    const target=new T.RenderTarget(224,Math.round(224*h/w),{type:T.HalfFloatType})
    const face=vehicle.id==='thar'?new T.CircleGeometry(w/2,48):new T.PlaneGeometry(w,h)
    const uv=face.attributes.uv
    for(let i=0;i<uv.count;i++){
      uv.setX(i,1-uv.getX(i))
      if(renderer.backend?.isWebGPUBackend)uv.setY(i,1-uv.getY(i))
    }
    const mirror=new T.Mesh(face,new T.MeshBasicMaterial({map:target.texture,fog:false}))
    mirror.position.set(side*x,y,z)
    body.add(mirror)
    return {side,mirror,target}
  })
  const facing=new T.Vector3(),point=new T.Vector3(),normal=new T.Vector3()
  let next=0,index=0
  return function refresh(inside,now){
    for(const {mirror} of panels)mirror.visible=inside
    if(!inside||now<next)return
    const {mirror,target,side}=panels[index++%2]
    next=now+42
    mirror.getWorldPosition(eye.position)
    body.getWorldQuaternion(eye.quaternion)
    eye.up.copy(normal.set(0,1,0)).applyQuaternion(eye.quaternion)
    point.copy(eye.position).add(facing.set(side*.28,-.22,1).applyQuaternion(eye.quaternion))
    eye.lookAt(point)
    for(const p of panels)p.mirror.visible=false
    const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    try{
      renderer.setRenderTarget(target)
      renderer.render(scene,eye)
    }finally{
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate=shadows
      for(const p of panels)p.mirror.visible=true
    }
  }
}
