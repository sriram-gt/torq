import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {glazing,lensGeometry} from './glazing.js'
import {vehicle} from './catalog.js'

// Local metres, +Z faces the rear. The last three mounts fit the frame or
// handlebars on vehicles supplied without a pair of wing mirrors.
const mounts={
  kestrel:[1.225,1.797,-.595,.196,.156],
  gannet:[1.213,1.761,-.588,.19,.13],
  viper:[1.121,1.755,-.673,.13,.084],
  willys:[.856,1.335,-.09,.152,.152,.69,1.17,-.135],
  jay:[.786,1.104,-.219,.164,.164,.655,.976,-.21],
  buggy:[.793,1.65,-.134,.166,.135,.65,1.564,-.189],
  polaris:[.491,1.354,-.247,.139,.092,.285,1.238,-.205]
}
const centers={
  roxx:[0,1.675,-.357,.225,.068],wrangler:[0,1.645,-.008,.232,.065],
  kestrel:[0,2.022,-.764,.252,.077],gannet:[0,2.008,-.822,.256,.071],
  viper:[0,2.062,-.452,.263,.063],buggy:[0,1.925,.024,.226,.058]
}
function rounded(w,h){
  const s=new T.Shape(),x=w/2,y=h/2,r=h*.21
  s.moveTo(-x+r,-y)
  s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r)
  s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y)
  s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r)
  s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y)
  return new T.ShapeGeometry(s,5)
}
function accessory(parent,side,spec){
  const [x,y,z,w,h,bx,by,bz]=spec,center=new T.Vector3(x*side,y,z)
  const round=w===h,geometry=round?new T.CircleGeometry(w/2,48):rounded(w,h)
  if(!side||bx){
    if(parent.name==='SteeringColumn')center.sub(parent.position)
    const casing=new T.MeshStandardMaterial({color:0x202327,roughness:.43,metalness:.44})
    const mount=round?new T.CylinderGeometry(w/2+.009,w/2+.004,.036,48):
      new RoundedBoxGeometry(w+.018,h+.016,.038,3,.014)
    if(round)mount.rotateX(Math.PI/2)
    const housing=new T.Mesh(mount,casing)
    housing.position.copy(center);housing.position.z-=.021
    housing.castShadow=true;parent.add(housing)
    const a=side?new T.Vector3(side*bx,by,bz):center.clone().add(new T.Vector3(0,.13,-.097))
    if(parent.name==='SteeringColumn')a.sub(parent.position)
    const b=housing.position.clone();b.z-=.012
    const stem=new T.Mesh(new T.CylinderGeometry(.009,.012,a.distanceTo(b),10),casing)
    stem.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),a.clone().sub(b).normalize())
    stem.position.lerpVectors(a,b,.5)
    const ball=new T.Mesh(new T.SphereGeometry(.023,12,8),casing)
    ball.position.copy(b)
    parent.add(stem,ball)
    if(parent.name==='SteeringColumn'){
      const collar=new T.Mesh(new T.CylinderGeometry(.029,.029,.024,20),casing)
      collar.rotation.z=Math.PI/2
      collar.position.copy(a)
      parent.add(collar)
    }
  }
  return {center,geometry}
}

function wingGlass(source,{drops,film},side){
  source.customProgramCacheKey=()=>'wet-mirror-'+side
  source.onBeforeCompile=shader=>{
    shader.uniforms.glassDrops={value:drops}
    shader.uniforms.glassFilm={value:film}
    shader.fragmentShader='uniform sampler2D glassDrops; uniform vec4 glassFilm;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 filmUV=vMapUv*vec2(.375,.3)+vec2(${(side*.26).toFixed(2)},.26);
        float bead=texture2D(glassDrops,filmUV).r*glassFilm.a;
        vec2 du=vec2(1./512.,0.);
        vec2 gradient=vec2(
          texture2D(glassDrops,filmUV+du).r-texture2D(glassDrops,filmUV-du).r,
          texture2D(glassDrops,filmUV+du.yx).r-texture2D(glassDrops,filmUV-du.yx).r
        )*.5*glassFilm.a;
        vec3 reflected=texture2D(map,vMapUv+.047*gradient).rgb;
        diffuseColor.rgb=diffuseColor.rgb*reflected*(1.-bead*.31)+max(0.,-gradient.y)*.27;
      `)
  }
  return source
}

export function mirrors(renderer,scene,rig,camera,v=vehicle,weather=null,coat=wingGlass){
  const {body,parts}=rig,id=v.id,stock=glazing[id],gpu=renderer.backend?.isWebGPUBackend
  const panels=[]
  const seat=new T.Vector3().fromArray(v.eye??[-.427,1.906,.255])
  const silver=new T.MeshStandardMaterial({color:0xd2dce1,metalness:.94,roughness:.085})
  for(const side of [-1,1,0]){
    const face=stock?.[side===0?'rear':side<0?'left':'right']
    const spec=side?mounts[id]:centers[id]
    if(!face&&!spec)continue
    // Accessory mirrors turn with the Scrambler's handlebars.
    const parent=id==='polaris'?rig.steering:body
    const {center,geometry}=face?lensGeometry(parts,face):accessory(parent,side,spec)
    const p=geometry.attributes.position
    const size=new T.Box3().setFromBufferAttribute(p).getSize(new T.Vector3())
    const w=Math.hypot(size.x,size.z),h=size.y
    const uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
    for(let i=0;i<p.count;i++){
      // Looking back reverses camera right. Reverse U once so the driver's
      // side of the reflected scene agrees with the physical mirror.
      const x=p.getX(i)/size.x,y=p.getY(i)/h
      const k=side ? .94+.095*(x*x+y*y):.99
      uv.setXY(i,.5-x*k,.5+(gpu?-1:1)*y*k)
    }
    geometry.setAttribute('uv',uv)
    const width=side?256:384
    const target=new T.RenderTarget(width,Math.round(width*h/w),{type:T.HalfFloatType})
    const material=new T.MeshBasicMaterial({
      map:target.texture,color:side?0xd6e1e7:0xe0e2df,fog:false,side:T.DoubleSide
    })
    const lens=new T.Mesh(geometry,side&&weather?coat(material,weather,side):material)
    lens.name=side===0?'Rear-view glass':side<0?'Left mirror glass':'Right mirror glass'
    lens.position.copy(center)
    lens.position.z+=face ? .0025 : 0
    lens.visible=false
    parent.add(lens)
    // Accessory housings have no stock glass to reflect the environment
    // outside the cabin or while the first rear view is being rendered.
    let backing
    if(!face){
      backing=new T.Mesh(geometry,silver)
      backing.position.copy(center)
      backing.position.z-=.001
      parent.add(backing)
    }
    // Calibrate the surface normal at the resting seat position. The driver's
    // ray should reflect toward the rear quarter or between the headrests.
    const outward=new T.Vector3(side*.355,side?-.18:-.035,1).normalize()
    const normal=lens.position.clone()
    if(parent!==body)normal.add(parent.position)
    normal.sub(seat).normalize().sub(outward).normalize()
    const eye=new T.PerspectiveCamera(side?47:14,w/h,.062,1400)
    eye.layers.enable(1)
    panels.push({side,lens,eye,target,normal,backing,stamp:-Infinity,ready:false})
  }
  const aim=new T.Vector3(),orientation=new T.Quaternion(),normalWorld=new T.Vector3()
  function show(p,live){
    p.lens.visible=live
    if(p.backing)p.backing.visible=!live
  }
  const frustum=new T.Frustum(),vp=new T.Matrix4(),offset=new T.Vector3()
  let last=-Infinity
  function refresh(inside,now){
    if(!inside){
      for(const p of panels){show(p,false);p.ready=false;p.stamp=-Infinity}
      last=-Infinity
      return
    }
    body.updateWorldMatrix(true,false)
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem)
    let oldest
    for(const p of panels){
      p.lens.updateWorldMatrix(true,false)
      const seen=frustum.intersectsObject(p.lens)
      p.seen=seen
      show(p,seen&&p.ready)
      if(seen&&(!oldest||p.stamp<oldest.stamp))oldest=p
    }
    if(!oldest||oldest.ready&&(now-last<16||now-oldest.stamp<32))return
    const {lens,eye,target,normal}=oldest
    lens.getWorldPosition(eye.position)
    lens.getWorldQuaternion(orientation)
    eye.up.set(0,1,0).applyQuaternion(orientation)
    normalWorld.copy(normal).applyQuaternion(orientation)
    // Reflect the current sightline, including suspension heave and bar turn.
    camera.getWorldPosition(aim)
    aim.subVectors(eye.position,aim).normalize().reflect(normalWorld)
    eye.position.add(offset.set(0,0,.046).applyQuaternion(orientation))
    eye.lookAt(aim.add(eye.position))
    for(const p of panels)p.lens.visible=false
    const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    try{
      renderer.setRenderTarget(target)
      renderer.render(scene,eye)
      oldest.ready=true
      oldest.stamp=last=now
    }finally{
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate=shadows
      for(const p of panels)show(p,p.seen&&p.ready)
    }
  }
  refresh.panels=panels
  return refresh
}
