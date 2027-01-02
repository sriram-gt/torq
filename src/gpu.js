import * as T from 'three/webgpu'
import {pass,mrt,output,velocity,vec2,vec4,uniform,emissive,renderOutput,int,mix,screenUV,texture,smoothstep,pmremTexture} from 'three/tsl'
import {CSMShadowNode} from 'three/addons/csm/CSMShadowNode.js'
import {smaa} from 'three/addons/tsl/display/SMAANode.js'
import {motionBlur} from 'three/addons/tsl/display/MotionBlur.js'
import {ao} from 'three/addons/tsl/display/GTAONode.js'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {gpuLandscape} from './gpu-terrain.js'
import {gpuVehicle,wingGlass} from './gpu-vehicle.js'
import {clamp,smooth} from './world.js'

function cascades(scene){
  const sun=new T.DirectionalLight()
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(1536)
  sun.shadow.camera.near=.25
  sun.shadow.camera.far=410
  sun.shadow.bias=-.00007
  sun.shadow.normalBias=.033
  sun.shadow.radius=1.45
  const node=new CSMShadowNode(sun,{cascades:3,maxFar:135,lightMargin:96,mode:'custom',
    customSplitsCallback:(n,near,far,splits)=>splits.push(14/far,46/far,1)})
  sun.shadow.shadowNode=node
  node.fade=true
  scene.add(sun,sun.target)
  // The node updates its three virtual lights when the camera is rendered.
  const lightDirection=new T.Vector3()
  return {
    lights:[sun],lightDirection,
    update(){sun.position.copy(lightDirection).negate()},
    updateFrustums(){if(node.camera)node.updateFrustums()},
    setResolution(size){
      sun.shadow.mapSize.setScalar(size)
      for(const light of node.lights)light.shadow.mapSize.setScalar(size)
    }
  }
}

// Motion is measured in NDC per rendered frame. Integrate over a short shutter
// interval, excluding camera cuts, recovery jumps and stationary inspection.
export function shutter(dt,speed){
  return dt>0&&dt<.09?smooth(2.2,13,Math.abs(speed))*clamp(.009/dt,0,1.25):0
}

export async function initGPU(canvas){
  const renderer=new T.WebGPURenderer({canvas,powerPreference:'high-performance',alpha:false})
  await renderer.init()
  if(!renderer.backend.isWebGPUBackend){
    renderer.dispose()
    throw Error('No WebGPU adapter')
  }
  const wind=uniform(0),exposure=uniform(0)
  let resetMotion=true,blurEnabled=true
  function cut(){resetMotion=true}
  function pipeline(scene,camera,rainFilm){
    const pipeline=new T.RenderPipeline(renderer)
    const scenePass=pass(scene,camera)
    // One HDR scene draw. Pack the glow selector with the two velocity channels.
    const glow=emissive.r.max(emissive.g).max(emissive.b).smoothstep(.32,1.1)
    scenePass.setMRT(mrt({output,velocity:vec4(velocity,glow,1)}))
    const color=scenePass.getTextureNode('output')
    const motion=scenePass.getTextureNode('velocity')
    const depth=scenePass.getTextureNode('depth')
    const occlusion=ao(depth,null,camera)
    occlusion.radius.value=.56
    occlusion.thickness.value=.42
    const ambient=mix(1,occlusion.getTextureNode().r,.68)
    const lamps=bloom(color.mul(motion.z),.45,.34,.15)
    const taps=uniform(7,'int')
    let samples=7
    // Sky follows the eye. It has no translational velocity.
    const delta=motion.xy.mul(vec2(.5,-.5)).mul(exposure).mul(depth.r.lessThan(.99999).select(1,0))
    // Disocclusions and transparent spray can have invalid motion vectors.
    // Fade those out to keep the moving wheel edges intact.
    const bounded=delta.mul(delta.length().smoothstep(.009,.028).oneMinus())
    const sceneColor=motionBlur(color,bounded,int(taps)).rgb
    const film=texture(rainFilm,screenUV)
    const tilt=film.rg.mul(2).sub(film.bb)
    const z=uniform(camera.near).div(depth.r.mul(camera.near/camera.far-1).add(1))
    const visible=smoothstep(-.012,.008,z.mul(film.b).sub(film.a.mul(2.5)))
    const refracted=color.sample(screenUV.add(tilt.mul(vec2(.017,.027)))).rgb
    const wet=refracted.mul(tilt.y.mul(-.28).add(1)).add(tilt.y.negate().max(0).mul(.085))
    const beauty=mix(sceneColor,wet,visible.mul(film.b)).mul(ambient).add(lamps.rgb)
    // SMAA's contrast test needs display-referred color. Keep the HUD outside.
    pipeline.outputColorTransform=false
    pipeline.outputNode=smaa(renderOutput(vec4(beauty,1),T.ACESFilmicToneMapping,T.SRGBColorSpace))
    const lastEye=new T.Vector3()
    return {
      hdr:true,
      resize(w,h,preset){
        const high=preset==='Quality',low=preset==='Performance'
        samples=high?11:low?5:7
        occlusion.resolutionScale=high?.75:low?.375:.5
        occlusion.samples.value=high?16:low?6:9
        cut()
      },
      render(scene,night,dt,speed){
        wind.value+=dt
        exposure.value=!blurEnabled||resetMotion||lastEye.distanceToSquared(camera.position)>9?0:shutter(dt,speed)
        taps.value=exposure.value>0?samples:1
        lastEye.copy(camera.position)
        resetMotion=false
        lamps.strength.value=.23+.34*night
        pipeline.render()
      }
    }
  }
  return {renderer,cut,pipeline,cascades,wingGlass,setBlur(enabled){blurEnabled=enabled},
    generator:()=>new T.PMREMGenerator(renderer),
    reflections(day,night,blend){
      const weight=uniform(0).onRenderUpdate(()=>blend.value)
      const sky=mix(pmremTexture(day),pmremTexture(night),weight)
      return material=>{material.envNode=sky}
    },
    landscape:scene=>gpuLandscape(scene,wind,renderer),
    vehicle:(scene,truck)=>gpuVehicle(scene,truck,renderer)}
}
