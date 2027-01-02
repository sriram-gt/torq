import {fitTrailTyres} from './trail-rubber.js'
import {drivingLights} from './driving-lights.js'
﻿import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {removeParkedBlades} from './glazing.js'
import {fitRoxxTyres} from './roxx-tyres.js'
import {fitSuvWheels} from './suv-wheels.js'
import {suvTrim} from './suv-trim.js'
import {suvOptics} from './suv-optics.js'
import {auxiliaryPointers,wranglerWheel} from './meter-pointers.js'

const corners=['FL','FR','RL','RR']
export async function loadTruck(v){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [truck,suspension]=await Promise.all([
    loader.loadAsync('./assets/'+v.id+'.glb'),
    ['scorpio','hilux','fortuner','lc300','xuv'].includes(v.id)?loader.loadAsync('./assets/ifs.glb'):null
  ])
  if(suspension)truck.scene.userData.suspension=suspension.scene
  return truck
}
function pivot(root,name,x=0,y=0,z=0){
  const node=new T.Group()
  node.name=name
  node.position.set(x,y,z)
  root.add(node)
  return node
}

// Rebase compressed vertices into the vehicle frame, including normals.
// This keeps the original material coordinates intact when a pivot turns.
function bake(mesh){
  const source=mesh.geometry
  const g=new T.BufferGeometry()
  for(const [key,a] of Object.entries(source.attributes)){
    if(key!=='position'&&key!=='normal'){g.setAttribute(key,a);continue}
    const data=new Float32Array(a.count*3)
    for(let i=0;i<a.count;i++){
      data[3*i]=a.getX(i);data[3*i+1]=a.getY(i);data[3*i+2]=a.getZ(i)
    }
    g.setAttribute(key,new T.BufferAttribute(data,3))
  }
  g.index=source.index
  g.applyMatrix4(mesh.matrixWorld)
  mesh.position.setScalar(0);mesh.scale.setScalar(1);mesh.quaternion.identity()
  mesh.geometry=g
  return g
}

// On the XUV only the inner seam was exported under Steering. The other
// five materials share draw calls with the dash, indicator stalks and trim.
// Runs are [material, first triangle, count] AFTER parked blade removal.
function attachXuvWheel(parts,steering){
  const runs=[[4,13587,607],[15,0,40],[16,0,4],[29,72992,1939],[30,10867,2696]]
  for(const [id,first,count] of runs){
    const fixed=parts.get('Shell_'+id),src=fixed.geometry,idx=src.index.array
    const start=3*first,end=start+3*count
    if(end>idx.length)throw Error('Check XUV steering geometry for '+fixed.name)
    // Copy only the wheel faces, keeping the factory normals and decal UVs.
    const slice=new T.BufferGeometry()
    slice.attributes=src.attributes
    slice.setIndex(new T.BufferAttribute(idx.subarray(start,end),1))
    const moving=slice.toNonIndexed()
    const p=steering.position
    moving.translate(-p.x,-p.y,-p.z)
    // Shell_15 receives the live dashboard shader later. Its button decals
    // need the original material without a dashboard attribute or UV mask.
    const mesh=new T.Mesh(moving,id===15?fixed.material.clone():fixed.material)
    mesh.name='Steering_'+id
    mesh.castShadow=mesh.receiveShadow=true
    steering.add(mesh)
    parts.set(mesh.name,mesh)
    const keep=new idx.constructor(idx.length-3*count)
    keep.set(idx.subarray(0,start))
    keep.set(idx.subarray(end),start)
    src.setIndex(new T.BufferAttribute(keep,1))
  }
}

function fitIFS(source,joints,v){
  source.updateMatrixWorld(true)
  const bins=[[],[],[]]
  source.traverse(o=>{
    if(!o.isMesh)return
    const g=bake(o)
    for(const key of Object.keys(g.attributes))if(key.startsWith('uv'))g.deleteAttribute(key)
    const color=o.material.color
    bins[color.r>color.b*1.6?2:color.r<.12?0:1].push(g)
  })
  const inside=v.track-.12
  const parts=bins.map((bin,i)=>{
    if(!bin.length)return
    const g=mergeGeometries(bin)
    const material=new T.MeshStandardMaterial({color:[0x222427,0x929699,0x97381d][i],metalness:.64,roughness:.42})
    const mesh=new T.Mesh(g,material)
    mesh.name='Independent suspension'
    mesh.receiveShadow=true
    return mesh
  })
  for(let i=0;i<2;i++){
    const group=pivot(joints[i],'Front corner',0,0,0)
    group.scale.set((i?1:-1)*inside/.67,.81,.88)
    group.position.x=i?-.043:.043
    for(const m of parts)if(m)group.add(m.clone())
  }
}

// The ROXX uses the same orange material for the C-shaped lamps, high
// stop strip, bumper reflectors and side badge. Split at the mesh seams.
function roxxLamps(parts,lenses){
  const lamp=parts.get('Shell_4'),g=lamp.geometry,p=g.attributes.position
  const running=[],stop=[],trim=[]
  for(let i=0;i<g.index.count;i+=3){
    const a=g.index.getX(i),y=p.getY(a)
    const target=y>1.6?stop:y<.75||p.getZ(a)<1.95?trim:running
    target.push(a,g.index.getX(i+1),g.index.getX(i+2))
  }
  function split(indices,name){
    const geo=new T.BufferGeometry()
    geo.attributes={...g.attributes}
    geo.setIndex(indices)
    const mat=lamp.material.clone()
    mat.name=name
    lamp.parent.add(new T.Mesh(geo,mat))
    return mat
  }
  g.setIndex(running)
  lamp.material.color.set(0x970b18)
  lamp.material.roughness=.21
  const reflectors=split(trim,'ROXX reflectors')
  reflectors.emissive.set(0)
  lenses.push({mat:split(stop,'Stop strip'),type:'stop'})

  // The source has open recesses above and below the clear reverse strip.
  // Fit smoked inserts just behind its lip so the white tailgate stays hidden.
  const inserts=[]
  for(const side of [-1,1])for(const y of [.913,1.009]){
    inserts.push(new T.BoxGeometry(.116,.075,.005).translate(side*.794,y,2.143))
  }
  lamp.parent.add(new T.Mesh(mergeGeometries(inserts),new T.MeshStandardMaterial({
    name:'ROXX lamp inserts',color:0x352329,metalness:.31,roughness:.19
  })))
  const strip=parts.get('Shell_7').material
  strip.color.set(0xa1acb4);strip.roughness=.24
  // The bulb mesh faces into an almost coincident housing on Shell_20.
  // Turn its lit side forward and clear the bowl by 1.5 mm.
  const bulb=parts.get('Shell_23'),reflector=bulb.material,lens=parts.get('Shell_24').material
  bulb.geometry.translate(0,0,-.0015)
  reflector.side=T.BackSide
  reflector.color.set(0x525860);reflector.roughness=.26;reflector.metalness=.72
  reflector.transparent=false;reflector.opacity=1;reflector.depthWrite=true
  lens.color.set(0xbac6d3);lens.roughness=.08;lens.metalness=.12
  lens.transparent=true;lens.opacity=.19;lens.depthWrite=false
  parts.get('Shell_24').castShadow=false
}

function optics(body,v){
  const lights=[]
  function beam(x,y,z,aim,color,angle,range){
    const light=new T.SpotLight(color,0,range,angle,.72,1.32)
    light.position.set(x,y,z);light.target.position.set(...aim)
    body.add(light,light.target)
    return light
  }
  for(const s of [-1,1])lights.push(beam(s*v.track*.82,v.fairlead+.38,-v.front-.06,[s*1.14,.05,-15],0xffefd9,.47,47))
  const rear=beam(0,v.fairlead+.28,v.back+.06,[0,.02,v.back+3],0xff1408,1.05,6.2)
  return (night,brake,reverse)=>{
    for(const lamp of lights)lamp.intensity=night*(v.id==='polaris'?69:126)
    rear.color.set(reverse?0xffeedc:0xff1704)
    rear.intensity=night*(reverse?12:brake?4.6:1)
    rear.distance=reverse?9:6
  }
}

export function importedRig(truck,v){
  truck.updateMatrixWorld(true)
  const source=[]
  truck.traverse(o=>{if(o.isMesh)source.push(o)})
  const body=pivot(truck,'Body'),shell=pivot(body,'Body_mesh')
  const axles=[pivot(truck,'FAxle'),pivot(truck,'RAxle')]
  const joints=corners.map(id=>pivot(truck,id+'Knuckle'))
  const wheels=corners.map((id,i)=>pivot(joints[i],id))
  const steering=pivot(body,'SteeringColumn',...(v.steering?.slice(0,3)??[]))
  const glass=[],lenses=[],parts=new Map(),dial=[]
  const calibration={
    scorpio:[.39,.0973,1.2018,-.5964,.42,4.19,220,7000],
    fortuner:[.363,.091,1.160,-.7116,.416,3.62,200,6000],
    hilux:[.375,.0925,1.220,-.891,.408,3.72,200,6000]
  }[v.id]
  if(calibration){
    const [x,d,y,z]=calibration
    dial.push(pivot(body,'Tachometer',x-d,y,z),pivot(body,'Speedometer',x+d,y,z))
  }
  for(const o of source){
    const [part,index]=o.name.split('_'),m=index==='None'?-1:Number(index)
    const g=bake(o),i=corners.indexOf(part)
    const mat=o.material=o.material.clone()
    o.castShadow=o.receiveShadow=true
    // These solid trim meshes were exported with alpha blending. Preserve
    // cut-outs, but let the wheel and dash occlude spray beyond the glass.
    if((part==='Shell'||part==='Steering')&&(
      (v.id==='lc300'&&[1,2,8,12].includes(m))||(v.id==='xuv'&&m===3))){
      mat.transparent=false;mat.depthWrite=true;mat.alphaTest=.3
    }else if(mat.transparent)mat.depthWrite=false
    if(v.id==='xuv'&&m===42)o.visible=false
    if(v.id==='polaris'&&part==='Steering'&&m===17){
      // Separate the instrument lens from the coplanar handlebar housing.
      mat.polygonOffset=true;mat.polygonOffsetUnits=-8;mat.polygonOffsetFactor=-1
      mat.alphaTest=0;g.translate(0,.002,.002)
    }
    if(part==='Legends'){
      mat.emissiveMap=mat.map
      mat.emissive.setScalar(.58)
      mat.roughness=.96
    }
    if(v.id==='roxx'){
      if(m===2)mat.color.set(0x202125)
      if(m===3)mat.color.set(0x17181a)
      if(m===8)mat.color.set(0x383a40)
    }
    if(v.id==='jay'&&[0,13,18,19,20,22,24,27,29,41].includes(m))mat.color.set(0x626b43)
    if(i>=0){
      wheels[i].add(o)
      g.translate(i%2?-v.track:v.track,-v.radius,i<2?v.base/2:-v.base/2)
      if(v.id==='roxx'&&m===2)mat.roughness=.93
      continue
    }
    if(part==='Steering'&&v.steering){
      steering.add(o);g.translate(...steering.position.clone().negate().toArray())
    }else if(part==='DialL'||part==='DialR'){
      const pivot=dial[part==='DialR'?1:0]
      pivot.add(o);g.translate(...pivot.position.clone().negate().toArray())
      if((v.id==='scorpio'&&m===2)||(v.id==='fortuner'&&m===14)){
        mat.color.set(0x151c22)
      }else{
        mat.color.set(v.id==='scorpio'?0xd5d2ff:0xff4421)
        mat.map=null;mat.emissive.copy(mat.color);mat.emissiveIntensity=.72;mat.metalness=0
        mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-2
      }
    }else{
      shell.add(o)
    }
    parts.set(o.name,o)
    if(v.glass.includes(m)){
      mat.transparent=true;mat.opacity=v.id==='roxx'?.76:v.id==='buggy'?.36:.17;mat.depthWrite=false
      if(v.id==='roxx'){mat.color.set(0x17222b);mat.map=null;mat.alphaTest=0;mat.transmission=0}
      mat.roughness=.09;mat.metalness=.11;mat.side=T.DoubleSide
      mat.name='Tint';o.castShadow=false;glass.push(o)
    }
    if(m===v.paint){
      mat.name='Body enamel';mat.roughness=.224;mat.metalness=.33
      if(v.id==='xuv')mat.color.set(0xdfebef)
      if(v.id==='fortuner')mat.color.set(0xbcc3c8)
      if(v.id==='scorpio')mat.color.set(0x21452e)
      if(v.id==='hilux'||v.id==='wrangler'){
        mat.color.set(v.id==='hilux'?0x282b30:0x181b20)
        if(v.id==='wrangler')mat.map=null
        mat.roughness=.205;mat.metalness=.47
      }
    }
    if(part==='Shell')for(const [type,ids] of Object.entries(v.lights))if(ids.includes(m)){
      mat.name={head:'Lamp',brake:'Brake',reverse:'Reverse'}[type]
      mat.emissive.set(type==='brake'?0xff1607:0xfff3df)
      lenses.push({mat,type})
    }
  }
  removeParkedBlades(v.id,parts)
  if(v.id==='roxx'){
    fitRoxxTyres(parts,wheels,v.radius)
    roxxLamps(parts,lenses)
  }
  if(v.id==='xuv')attachXuvWheel(parts,steering)
  const horn=v.id==='wrangler'?wranglerWheel(parts,steering):null
  fitSuvWheels(v,parts,wheels)
  fitTrailTyres(v,parts,wheels)
  suvTrim(parts,v.id,glass)
  suvOptics(parts,v.id,lenses)
  const ifs=truck.userData.suspension
  if(ifs){fitIFS(ifs,joints,v);delete truck.userData.suspension}
  const beam=optics(body,v),axis=new T.Vector3(),spin=new T.Vector3(1,0,0),yaw=new T.Vector3(0,1,0),tilt=new T.Vector3(0,0,1)
  const q=new T.Quaternion(),steerAxis=new T.Vector3(0,Math.sin(v.steering?.[3]||0),Math.cos(v.steering?.[3]||0))
  const needleAxis=calibration?new T.Vector3(0,Math.sin(calibration[4]),Math.cos(calibration[4])):null
  const secondary=auxiliaryPointers(parts,dial,v.id,needleAxis)
  const fog=drivingLights(body,v)
  let night=0,brake=false,reverse=false,speed=0,rpm=820,rain=false,forced=null
  const fogOn=()=>!!fog&&(forced??(night>.16||rain))
  function signals(){
    beam(night,brake,reverse)
    fog?.(fogOn())
    for(const {mat,type} of lenses){
      if(type==='head')mat.emissiveIntensity=night*3.6
      else if(type==='reverse')mat.emissiveIntensity=reverse?2.6:0
      else mat.emissiveIntensity=brake?3.2:type==='stop'?0:night*.68
    }
  }
  function update(c,input,dt){
    truck.position.set(c.x,c.y,-c.s);truck.rotation.y=-c.angle
    body.rotation.set(c.pitch,0,c.roll,'ZXY')
    body.position.set(0,-v.radius,0).applyQuaternion(body.quaternion)
    body.position.y+=v.radius
    for(let j=0;j<2;j++){
      const left=c.contacts[2*j],right=c.contacts[2*j+1]
      const axle=axles[j]
      axle.position.set(0,v.radius+(left.compression+right.compression)/2,(j?1:-1)*v.base/2)
        .applyQuaternion(body.quaternion).add(body.position)
      axle.quaternion.copy(body.quaternion).multiply(q.setFromAxisAngle(tilt,Math.atan2(right.compression-left.compression,2*v.track)))
      for(let i=2*j;i<=2*j+1;i++){
        const contact=c.contacts[i]
        joints[i].position.copy(axis.set(contact.u,v.radius+contact.compression,-contact.v)).applyQuaternion(body.quaternion).add(body.position)
        joints[i].quaternion.copy(ifs&&i<2?body.quaternion:axle.quaternion).multiply(q.setFromAxisAngle(yaw,-contact.steer))
        wheels[i].quaternion.setFromAxisAngle(spin,contact.spin)
      }
    }
    steering.quaternion.setFromAxisAngle(steerAxis,-c.steer*(v.id==='polaris'?1:2.45))
    horn?.(c.steer*2.45)
    const response=1-Math.exp(-dt*17)
    speed+=(Math.hypot(c.speed,c.slide)*3.6-speed)*response
    rpm+=(c.rpm-rpm)*response
    if(calibration){
      secondary?.(c,night)
      const [,,,,,arc,max,redline]=calibration
      dial[0].quaternion.setFromAxisAngle(needleAxis,-arc*Math.min(1,rpm/redline))
      dial[1].quaternion.setFromAxisAngle(needleAxis,-arc*Math.min(1,speed/max))
    }
    brake=!!input.brake||input.gas*c.speed<0
    reverse=c.gear<0
    rain=!!c.weather?.raining
    signals()
  }
  return {body,wheels,parts,glass,steering,dial,update,hasFog:!!fog,fogOn,
    setFog(value){forced=value;signals()},
    setNight(value){night=Number(value);signals()}}
}
