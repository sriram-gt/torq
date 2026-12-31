import * as T from 'three'
import {ground,random} from './sim.js'

// World-space drops wrap around the moving vehicle. An empty volume under
// the roof keeps drops out of the interior when the driver looks around.
export function rainfall(scene){
  const rnd=random(921),count=3400
  const particles=new Float32Array(count*4)
  for(let i=0;i<particles.length;i+=4){
    particles[i]=rnd()*44
    particles[i+1]=rnd()*17
    particles[i+2]=rnd()*44
    particles[i+3]=8+rnd()*4.5
  }
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos)
  const streaks=new T.LineSegments(geo,new T.LineBasicMaterial({
    color:0xd5e8f9,transparent:true,depthWrite:false
  }))
  const rings=new T.InstancedMesh(new T.RingGeometry(.87,1,16),
    new T.MeshBasicMaterial({color:0xcbe6ef,transparent:true,depthWrite:false}),160)
  rings.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const impacts=Array.from({length:rings.count},()=>({time:0,point:new T.Object3D()}))
  const normal=new T.Vector3(),up=new T.Vector3(0,0,1)
  for(const mesh of [streaks,rings]){
    mesh.frustumCulled=mesh.visible=false
    scene.add(mesh)
  }
  let clock=0
  const wrap=(v,size)=>v-size*Math.floor(v/size+.5)
  return (car,dt,night)=>{
    const {rain,water}=car.weather
    streaks.visible=rings.visible=rain>0
    if(!rain)return
    clock+=dt
    const a=Math.sin(car.angle),b=Math.cos(car.angle)
    const wind=1.65+.8*Math.sin(clock*.76)
    const limit=Math.floor(count*rain)
    let n=0
    for(let i=0;i<limit*4;i+=4){
      const speed=particles[i+3]
      const dx=wrap((particles[i]+=wind*dt)-car.x,44)
      const dy=wrap((particles[i+1]-=speed*dt)-car.y-4,17)+4
      const dz=wrap((particles[i+2]+=.7*dt)+car.s,44)
      if(dy<2.45&&Math.abs(dx*b+dz*a)<1.21&&Math.abs(dx*a-dz*b)<2.65)continue
      const x=car.x+dx,y=car.y+dy,z=dz-car.s
      pos.setXYZ(n++,x,y,z)
      pos.setXYZ(n++,x-wind*.023,y+speed*.023,z-.016)
    }
    geo.setDrawRange(0,n)
    pos.needsUpdate=true
    streaks.material.opacity=(.27-.13*night)*Math.min(1,rain*4)
    rings.count=Math.floor(impacts.length*rain)
    rings.material.opacity=.19*water*(1-.65*night)
    for(let i=0;i<rings.count;i++){
      const hit=impacts[i],p=hit.point
      hit.time-=dt
      if(hit.time<=0){
        const x=car.x+18*(rnd()-.5),s=car.s+18*(rnd()-.5),y=ground(x,s)
        p.position.set(x,y+.013,-s)
        normal.set(y-ground(x+.1,s),.1,ground(x,s+.1)-y).normalize()
        p.quaternion.setFromUnitVectors(up,normal)
        hit.time=.14+.12*rnd()
      }
      p.scale.setScalar(.008+(.26-hit.time)*.28)
      p.updateMatrix()
      rings.setMatrixAt(i,p.matrix)
    }
    rings.instanceMatrix.needsUpdate=true
  }
}

// One draw for a sparse, world-anchored flurry. Keep the wrap invisible
// by shrinking crystals at the field edges and close to the camera.
export function snowfall(scene,dense){
  const count=dense?1850:650,rnd=random(361),size=38
  const flakes=new T.InstancedMesh(new T.CircleGeometry(1,6),
    new T.MeshBasicMaterial({color:0xe5f2ff,transparent:true,depthWrite:false}),count)
  flakes.name='Drifting snow'
  flakes.frustumCulled=false
  flakes.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(flakes)
  const particles=Array.from({length:count},()=>({
    x:rnd()*size,y:rnd()*15,z:rnd()*size,speed:.58+rnd()*.85,radius:.007+rnd()*.018
  }))
  const m=new T.Matrix4(),axis=new T.Vector3(),point=new T.Vector3()
  const wrap=(x,s)=>x-s*Math.floor(x/s+.5)
  let time=0
  return (car,dt,night,camera)=>{
    time+=dt
    const wind=.75+.56*Math.sin(time*.49)
    flakes.material.opacity=.72-.31*night
    let n=0
    for(const f of particles){
      f.x+=dt*wind
      f.y-=dt*f.speed
      const dx=wrap(f.x-car.x,size)+.36*Math.sin(time*1.4+f.z)
      const dy=wrap(f.y-car.y-4,15)+4
      const dz=wrap(f.z+car.s,size)+.21*Math.cos(time*1.75+f.x)
      if(dy<2.55&&dx*dx+dz*dz<7.8)continue
      point.set(car.x+dx,car.y+dy,dz-car.s)
      const fade=Math.min(1,(19-Math.hypot(dx,dz))*.32,7.5-Math.abs(dy-4),point.distanceTo(camera.position)-.8)
      if(fade<=0)continue
      const r=fade*f.radius
      m.compose(point,camera.quaternion,axis.set(r,r*1.26,r))
      flakes.setMatrixAt(n++,m)
    }
    flakes.count=n
    flakes.instanceMatrix.needsUpdate=true
  }
}
