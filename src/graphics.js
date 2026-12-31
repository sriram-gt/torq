import {closeup} from './camera.js'
import {glassFilm} from './glass-film.js'
import * as T from 'three'
import {CSM} from 'three/addons/csm/CSM.js'
import {postPipeline} from './post.js'
import {sunDir,moonDir} from './materials.js'
import {clamp} from './sim.js'
import {trail,forest,coast,vehicle} from './catalog.js'

// Vehicle AO is projected into the actual trail fragment. A plane beneath
// the body would cut through sandstone or float when the suspension extends.
function vehicleShade(scene){
  const position={value:new T.Vector4(1000,1000,0,1)}
  const opacity={value:0}
  const tire={value:new T.Vector4()}
  const seen=new Set()
  scene.traverse(o=>{
    const m=o.material
    if(!m?.name?.startsWith('Trail')||seen.has(m))return
    seen.add(m)
    const compile=m.onBeforeCompile
    m.onBeforeCompile=(shader,r)=>{
      compile(shader,r)
      Object.assign(shader.uniforms,{carGround:position,shadeStrength:opacity,tireShadow:tire})
      shader.fragmentShader='uniform vec4 carGround,tireShadow; uniform float shadeStrength;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
        vec2 distanceXZ=pathCoord.xy-carGround.xy;
        if(dot(distanceXZ,distanceXZ)<18.){
          vec2 local=vec2(dot(distanceXZ,vec2(carGround.w,-carGround.z)),dot(distanceXZ,carGround.zw));
          vec2 footprint=max(abs(local)-vec2(.66,1.55),0.);
          vec2 wheel=abs(local)-vec2(1.017,1.5);
          float loaded=local.y>0.?(local.x>0.?tireShadow.y:tireShadow.x):(local.x>0.?tireShadow.w:tireShadow.z);
          diffuseColor.rgb*=1.-shadeStrength*exp(-2.2*dot(footprint,footprint));
          diffuseColor.rgb*=1.-loaded*exp(-dot(wheel*vec2(12.,6.),wheel));
        }`)
    }
    m.customProgramCacheKey=()=> 'torq-ground-contact'
  })
  return car=>{
    position.value.set(car.x,car.s,Math.sin(car.angle),Math.cos(car.angle))
    opacity.value=.61*clamp(1-Math.max(0,car.y-car.target)*1.8)
    car.contacts.forEach((w,i)=>tire.value.setComponent(i,w.grounded?.76:0))
  }
}

// CSM installs its own compiler callback. Chain it last to preserve the
// existing material, tread deformation, terrain, dust and track callbacks.
function installCascades(scene,camera,truck){
  const csm=new CSM({camera,parent:scene,cascades:3,mode:'custom',maxFar:135,
    customSplitsCallback:(count,near,far,out)=>out.push(14/far,46/far,1),
    lightNear:.25,lightFar:410,lightMargin:96,shadowMapSize:1536,shadowBias:-.000034})
  csm.fade=true
  csm.updateFrustums()
  // In normal driving only the near and middle cascades need the truck.
  // Layer 2 selects an explicit shadow mask with just the world on layer 0.
  truck.traverse(o=>{if(o.isMesh)o.layers.set(1)})
  camera.layers.enable(1)
  csm.lights[2].shadow.camera.layers.enable(2)
  scene.traverse(o=>{
    const m=o.material
    if(!(m?.isMeshStandardMaterial||m?.isMeshLambertMaterial)||csm.shaders.has(m))return
    const prev=m.onBeforeCompile,key=m.customProgramCacheKey()
    csm.setupMaterial(m)
    const inject=m.onBeforeCompile
    m.onBeforeCompile=(shader,r)=>{prev.call(m,shader,r);inject(shader)}
    m.customProgramCacheKey=()=>key+'-cascades'
    m.needsUpdate=true
  })
  csm.lights.forEach(({shadow},i)=>{
    shadow.normalBias=[.017,.05,.14][i]
    shadow.radius=1.45
  })
  return csm
}

export function graphics(canvas,gpu){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.09,1400)
  const renderer=gpu?.renderer??new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false})
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.info.autoReset=false
  const film=glassFilm()
  const post=gpu?gpu.pipeline(scene,camera,film.texture):postPipeline(renderer,camera,film.texture)
  const hemi=new T.HemisphereLight()
  scene.add(hemi)
  let cameraMode=0,inside=false,preset='Auto',scale=1,samples=0,elapsed=0,csm,night=false,headroom=0
  const benchmarking=new URLSearchParams(location.search).get('profile')==='run'
  function fieldOfView(){
    const tall=camera.aspect<1
    // Keep the same camera distance across aspect ratios. Moving away
    // from the vehicle in portrait would take the lens behind the trees.
    if(cameraMode===5)return T.MathUtils.radToDeg(2*Math.atan(Math.max(.166,.27/camera.aspect)))
    if(!inside)return tall?66:53
    if(cameraMode===6&&closeup)return Math.min(92,closeup[4]*Math.max(1,1.6/camera.aspect))
    if(cameraMode===6)return T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(.74/camera.aspect)),62,92)
    if(tall)return 87
    return vehicle.imported?75:72
  }
  function resize(){
    camera.aspect=benchmarking?16/9:innerWidth/innerHeight
    camera.fov=fieldOfView()
    // Auto starts at a 1080p pixel budget even on high-DPI laptop displays.
    const budget=preset==='Quality'?3686400:2073600
    const ratio=Math.min(devicePixelRatio,1.56,Math.sqrt(budget/(innerWidth*innerHeight)))*scale
    const w=benchmarking?1920:Math.max(1,Math.round(innerWidth*ratio))
    const h=benchmarking?1080:Math.max(1,Math.round(innerHeight*ratio))
    renderer.setSize(w,h,false)
    camera.updateProjectionMatrix()
    csm?.updateFrustums()
    post.resize(w,h,preset)
  }
  function quality(value){
    preset=value
    scale=value==='Performance'?.76:1
    const res=value==='Performance'?768:value==='Quality'?2048:1536
    if(gpu)csm.setResolution(res)
    else{
      csm.shadowMapSize=res
      for(const {shadow} of csm.lights){
        if(shadow.mapSize.x===res)continue
        shadow.mapSize.set(res,res)
        shadow.map?.dispose();shadow.map=null
      }
    }
    samples=elapsed=headroom=0
    resize()
  }
  function balance(dt,moving){
    if(preset!=='Auto'||!moving||benchmarking||dt>=.12)return
    samples++;elapsed+=dt
    if(elapsed<1.35||samples<28)return
    const ms=elapsed*1000/samples
    // Downshift promptly. Require three stable windows before taking back
    // resolution to avoid reallocating the HDR targets every other second.
    headroom=ms<17.05?headroom+1:0
    const next=clamp(scale+(ms>22?-.12:ms>17.85?-.06:headroom>=3?.06:0),.7,1)
    samples=elapsed=0
    if(Math.abs(next-scale)>.01){headroom=0;scale=next;resize()}
  }
  resize()
  function prepare(car){
    const shade=gpu?gpu.landscape(scene):vehicleShade(scene)
    const batches=scene.children.filter(o=>Number.isFinite(o.userData.radius))
    const sky=scene.getObjectByName('Desert sky').material.uniforms
    const reflectors=scene.getObjectByName('Trail reflectors').material
    let lastRain=-1
    function update(dt=0){
      sky.clock.value+=dt
      scene.userData.trailMaterial.water.value.set(car.weather.rain,car.weather.water,sky.clock.value)
      if(csm&&lastRain!==car.weather.rain){
        lastRain=car.weather.rain
        illuminate(night,csm.lights)
      }
      const detail=preset==='Performance'?.67:1
      for(const batch of batches)batch.visible=Math.abs(batch.userData.center-car.s)<batch.userData.radius*detail
      scene.userData.updateLandscape?.(car.s)
      scene.userData.updateVerge?.(car.s,preset==='Performance')
      scene.userData.updateMarkers(car.s,dt)
      scene.userData.updateRiver?.(car,dt)
      shade(car)
    }
    const direction=new T.Vector3(),endColor=new T.Color(),dusk=new T.Color(0xff8343)
    function illuminate(dark,lights){
      const rain=car.weather.rain
      sky.storm.value=rain
      const twilight=4*dark*(1-dark)
      direction.lerpVectors(sunDir,moonDir,dark)
      direction.y*=1-.74*twilight
      sky.night.value=dark
      sky.source.value=direction.normalize()
      scene.userData.lightSea?.(dark,direction,rain)
      scene.fog.color.set(trail.fog).lerp(endColor.set(0x475e81),dark).lerp(dusk,twilight*.27)
      scene.fog.color.lerp(endColor.set(0x99abb8),rain*(1-.84*dark))
      scene.fog.density=trail.haze+(.0081-trail.haze)*dark+rain*.006
      hemi.color.set(0xc5dfff).lerp(endColor.set(0x96bbff),dark)
      hemi.groundColor.set(forest?0xb4b89a:coast?0xcebeaa:0xd8a17b).lerp(endColor.set(0x928aa1),dark)
      hemi.intensity=(.88-.46*dark)*(1+.21*rain)+(trail.terrain==='gorge'?.39*(1-dark):0)
      for(const light of lights){
        light.color.set(0xffe2bd).lerp(endColor.set(0x99bfff),dark).lerp(dusk,.76*twilight)
        light.intensity=(.68+3.4*(1-dark)**2)*(1-.86*rain)
      }
    }
    // Capture two original linear HDR panoramas of the selected trail before the vehicle,
    // shadows or headlamps enter the scene. PMREM builds the GGX mip chain once.
    update()
    const key=new T.DirectionalLight()
    scene.add(key)
    const generator=gpu?gpu.generator():new T.PMREMGenerator(renderer)
    const position=new T.Vector3(car.x,car.y+2.2,-car.s)
    const probes=[false,true].map(dark=>{
      if(!post.hdr)return {texture:null}
      illuminate(+dark,[key])
      key.position.copy(sky.source.value)
      const probe=generator.fromScene(scene,0,.35,1300,{size:256,position})
      probe.texture.name=trail.name+(dark?' • moonlight':' • daylight')
      return probe
    })
    generator.dispose()
    scene.remove(key)
    renderer.shadowMap.enabled=true
    function connect(truck,rig){
      gpu?.vehicle(scene,truck)
      csm=gpu?gpu.cascades(scene):installCascades(scene,camera,truck)
      const dust=scene.getObjectByName('Windblown dust').material.uniforms
      const finishes=new Set()
      truck.traverse(o=>{if(o.material?.isMeshStandardMaterial)finishes.add(o.material)})
      function reflections(probe,intensity){
        scene.environment=probe.texture
        for(const m of finishes){
          m.envMap=probe.texture
          m.envMapIntensity=intensity*(m.name==='Tint'?1.52:1)
        }
      }
      function setTime(dark){
        dark=Number(dark)
        night=dark
        illuminate(dark,csm.lights)
        csm.lightDirection.copy(sky.source.value).negate()
        // Fade probe contribution at dusk so swapping the two baked HDRs is continuous.
        const fade=Math.abs(2*dark-1)
        reflections(probes[dark<.5?0:1],fade*(dark<.5?.79:2.7))
        scene.environmentIntensity=fade*(.58+.28*dark)
        renderer.toneMappingExposure=1.02+.19*dark
        reflectors.emissive.set(0xffad4f)
        reflectors.emissiveIntensity=.68*dark
        dust.dustLight.value.set(0xffffff).lerp(endColor.set(0x586883),dark)
        rig.setNight(dark)
      }
      const hidden=[]
      function inspect(active){
        if(active){
          for(const o of scene.children){
            if(o===truck||!(o.isMesh||o.isLine)||!o.visible)continue
            hidden.push(o);o.visible=false
          }
          illuminate(0,csm.lights)
          rig.setNight(false)
          reflections(probes[0],.85)
          hemi.groundColor.set(0xd3e7ff)
          hemi.intensity=1.21
          renderer.toneMappingExposure=.94
          csm.lightDirection.set(.72,1,-.41).normalize()
            .applyQuaternion(rig.body.quaternion).applyQuaternion(truck.quaternion)
          for(const light of csm.lights){light.color.set(0xfff0dd);light.intensity=3.24}
          scene.background=new T.Color(0x202831)
        }else{
          for(const o of hidden)o.visible=true
          hidden.length=0
          scene.background=null
          setTime(night)
        }
      }
      return {setTime,inspect}
    }
    return {update,connect}
  }
  function render(dt=0,speed=0){
    camera.updateMatrixWorld()
    film.project(inside&&post.hdr?scene.userData.windshield:null,camera)
    csm.update()
    renderer.info.reset()
    post.render(scene,scene.background?0:night,dt,speed)
  }
  function cabin(enabled,mode=0){
    if(inside===enabled&&mode===cameraMode)return
    cameraMode=mode
    inside=enabled
    camera.fov=fieldOfView()
    camera.updateProjectionMatrix()
    csm.updateFrustums()
  }
  return {scene,camera,renderer,resize,prepare,quality,balance,render,cabin,refraction:post.hdr}
}
