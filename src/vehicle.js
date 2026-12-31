import {Vector3, Quaternion, MeshDepthMaterial, RGBADepthPacking, SpotLight} from 'three'
import {vehicle} from './catalog.js'

const X=new Vector3(1,0,0), Y=new Vector3(0,1,0), Z=new Vector3(0,0,1)
const ids=['FL','FR','RL','RR']
const rideHeight=.521

// The contact patch stays at the simulated tire radius. Loaded tread spreads
// against the contact plane, with a small lateral bulge in the lower sidewall.
// Each road wheel has its own load, while the spare keeps its unmodified rubber.
function tireFlex(wheel){
  const load={value:0}
  function deform(material){
    material.tireLoad=load
    material.onBeforeCompile=shader=>{
      shader.uniforms.tireLoad=load
      shader.vertexShader='uniform float tireLoad;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 upLocal = vec3(0.,1.,0.) * mat3(modelMatrix);
        float height = dot(transformed,upLocal);
        float deflection = tireLoad * smoothstep(.23,.50,-height);
        transformed.x += sign(transformed.x)*.013*deflection*smoothstep(.08,.19,abs(transformed.x));
        transformed -= upLocal * min(max(0.,height+.521),.023*deflection);
      `)
    }
    material.customProgramCacheKey=()=> 'torq-tire'
    return material
  }
  const depth=deform(new MeshDepthMaterial({depthPacking:RGBADepthPacking}))
  wheel.traverse(obj=>{
    if(obj.isMesh&&['Rubber','Tread'].includes(obj.material.name)){
      obj.material=deform(obj.material.clone())
      obj.customDepthMaterial=depth
    }
  })
  return load
}

// Capture the mounting points from the authored rest pose. The GLB stores each
// link's rest length in metres, with the second eye along its local +Y axis.
function attachment(frame,point){
  const local=point.clone().sub(frame.position).applyQuaternion(frame.quaternion.clone().invert())
  const result=new Vector3()
  return ()=>result.copy(local).applyQuaternion(frame.quaternion).add(frame.position)
}
function link(part,start,end){
  const span=part.userData.span
  const direction=new Vector3(0,span,0).applyQuaternion(part.quaternion)
  const a=attachment(start,part.position)
  const b=attachment(end,direction.add(part.position))
  return ()=>{
    part.position.copy(a())
    direction.subVectors(b(),part.position)
    part.scale.y=direction.length()/span
    part.quaternion.setFromUnitVectors(Y,direction.normalize())
  }
}

export function createVehicle(truck){
  const thar=vehicle.id==='thar'
  const get=name=>truck.getObjectByName(name)
  const body=get('Body'), wheels=ids.map(get)
  const axles=[get('FAxle'),get('RAxle')]
  const knuckles=ids.map(id=>get(id+'Knuckle'))
  const props=[get('FShaft'),get('RShaft')]
  const rest=wheels.map(w=>w.position.clone())
  const loads=wheels.map(tireFlex)
  const mechanisms=[
    link(get('TieRod'),knuckles[0],knuckles[1]),
    link(get('DragLink'),body,knuckles[1]),
    ...props.map((shaft,i)=>link(shaft,axles[i],body))
  ]
  for(let i=0;i<4;i++){
    const id=ids[i], axle=axles[i>>1]
    const damper=get(id+'Damper'), piston=get(id+'Piston'), spring=get(id+'Spring')
    const extend=link(spring,axle,body)
    const mount=attachment(body,piston.position)
    mechanisms.push(link(get(id+'Upper'),axle,body),link(get(id+'Lower'),axle,body),()=>{
      extend()
      // Only the coil stretches. The two solid shock halves telescope.
      damper.position.copy(spring.position)
      piston.position.copy(mount())
      damper.quaternion.copy(spring.quaternion)
      piston.quaternion.copy(spring.quaternion)
    })
  }
  const lenses={}
  truck.traverse(obj=>{
    if(!obj.isMesh)return
    obj.castShadow=obj.receiveShadow=true
    const m=obj.material
    if(m.name==='Tint'){
      obj.castShadow=false
      m.transparent=true;m.opacity=thar ? .34 : .21;m.depthWrite=false;m.metalness=.12
      if(thar)m.color.set(0x77949e)
    }
    if(['Brake','Lamp','Indicator','Reverse','Stop strip'].includes(m.name)){
      lenses[m.name]=m
      // Opaque scene alpha is reserved for bloom selection. Only illuminated
      // lenses export a mask, even when the paint catches a bright reflection.
      m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          #include <opaque_fragment>
          gl_FragColor.a=1.-smoothstep(.32,1.1,max(max(emissive.r,emissive.g),emissive.b));`)
      }
    }
  })
  const {Brake,Lamp,Indicator,Reverse,'Stop strip':stop}=lenses
  stop.emissive.set(0xff0902)
  Brake.emissive.set(0xff0902)
  Lamp.emissive.set(0xfff1cd)
  Indicator.emissive.set(0xff6405)
  Reverse.emissive.set(0xe2efff)
  function beam(x,y,z,aim,color,angle,range){
    const light=new SpotLight(color,0,range,angle,.72,1.32)
    light.position.set(x,y,z)
    light.target.position.set(...aim)
    body.add(light,light.target)
    return light
  }
  const beams=[-1,1].map(s=>beam(s*(thar ? .494 : .753),thar?1.435:1.26,-2.46,[s*1.32,.12,-17],0xffebc8,.49,49))
  const tail=beam(0,1.06,2.55,[0,.03,5.1],0xff1203,1.07,6.4)
  let night=false,stopping=false,reversing=false
  function signals(){
    Brake.emissiveIntensity=stopping?4.3:.13+.76*night
    stop.emissiveIntensity=stopping?3.6:0
    Reverse.emissiveIntensity=reversing?3.3:0
    tail.color.set(reversing?0xffedda:0xff1003)
    tail.intensity=night*(reversing?13:stopping?4.8:1.04)
    tail.distance=reversing?9.2:5.8
    tail.angle=reversing?.82:1.07
    tail.target.position.z=reversing?6.75:5.1
  }
  function setNight(value){
    night=value
    Lamp.emissiveIntensity=.035+5.465*night
    Indicator.emissiveIntensity=.025+.905*night
    for(const light of beams)light.intensity=126*night
    signals()
  }
  setNight(false)
  const rotation=new Quaternion()
  function update(car,input,dt){
    truck.position.set(car.x,car.y,-car.s)
    truck.rotation.y=-car.angle
    body.rotation.set(car.pitch,0,car.roll,'ZXY')
    body.position.set(0,-rideHeight,0).applyQuaternion(body.quaternion)
    body.position.y+=rideHeight
    const contacts=car.contacts
    for(let i=0;i<4;i++){
      const c=contacts[i], p=wheels[i].position
      p.copy(rest[i])
      p.y+=c.compression
      p.applyQuaternion(body.quaternion).add(body.position)
      const target=c.grounded?Math.min(1.85,Math.max(0,c.load/5400)):0
      loads[i].value+=(target-loads[i].value)*(1-Math.exp(-48*dt))
    }
    for(let j=0;j<2;j++){
      const i=2*j, axle=axles[j]
      const tilt=Math.atan2(contacts[i+1].compression-contacts[i].compression,rest[i+1].x-rest[i].x)
      axle.position.lerpVectors(wheels[i].position,wheels[i+1].position,.5)
      axle.quaternion.copy(body.quaternion).multiply(rotation.setFromAxisAngle(Z,tilt))
      for(let k=i;k<=i+1;k++){
        const joint=knuckles[k], wheel=wheels[k], c=contacts[k]
        joint.position.copy(wheel.position)
        joint.quaternion.copy(axle.quaternion).multiply(rotation.setFromAxisAngle(Y,-c.steer))
        wheel.quaternion.copy(joint.quaternion).multiply(rotation.setFromAxisAngle(X,c.spin))
      }
    }
    for(const animate of mechanisms)animate()
    for(let i=0;i<2;i++){
      // The differential carrier turns at the mean wheel speed.
      const turns=(contacts[i*2].spin+contacts[i*2+1].spin)*.5
      props[i].rotateY((i===0?1:-1)*4.1*turns)
    }
    stopping=input.brake||input.gas*car.speed<0
    reversing=car.speed<-.12||input.gas<0&&car.speed<=.12
    signals()
  }
  return {body,wheels,update,setNight}
}
