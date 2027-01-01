import {Matrix4,Vector3} from 'three'

// Body-local metres, +Z rearward. The bounds lie inside the door skins,
// between the underside and the carpet. Stop at the Hilux cab's rear wall.
//                  half width, floor, headliner, firewall, rear wall
const cabins={
  scorpio:       [.869,.337,1.769,-1.04,2.21],
  roxx:          [.817,.385,1.844, -.81,2.02],
  xuv:           [.898,.319,1.731,-1.15,2.17],
  lc300:         [.917,.327,1.808,-1.08,2.37],
  fortuner:      [.816,.388,1.672,-1.08,2.14],
  hilux:         [.832,.429,1.751,-1.19,1.08],
  wrangler:      [.768,.486,1.798, -.58,1.88]
}

export function cabinSeal(vehicle){
  const bounds=cabins[vehicle.id]
  if(!bounds)return null
  const [width,bottom,top,front,rear]=bounds
  const half=new Vector3(width,(top-bottom)*.5,(rear-front)*.5)
  const center=new Matrix4().makeTranslation(0,-(top+bottom)*.5,-(front+rear)*.5)
  // No cut in the scenery during the initial environment-map captures.
  const inverse=new Matrix4().makeTranslation(1e6,0,0)
  const point=new Vector3()
  function update(body){
    body.updateWorldMatrix(true,false)
    inverse.copy(body.matrixWorld).invert().premultiply(center)
  }
  // Clearance to the closest face, conservative at corners. Particle
  // positions use increasing station s, whereas Three.js uses world -Z.
  function clearance(p){
    point.set(p.x,p.y,-p.s).applyMatrix4(inverse)
    return Math.max(Math.abs(point.x)-half.x,Math.abs(point.y)-half.y,Math.abs(point.z)-half.z)
  }
  // Test the displaced surface per fragment. Clipping the coarse grid's
  // vertices would open notches in the wake beside the doors.
  function clipWater(material){
    const sea=material.isShaderMaterial
    const project=sea?'gl_Position=projectionMatrix':'#include <project_vertex>'
    material.onBeforeCompile=shader=>{
      shader.uniforms.cabinSpace={value:inverse}
      shader.uniforms.cabinHalf={value:half}
      shader.vertexShader='uniform mat4 cabinSpace; varying vec3 cabinPoint;\n'+shader.vertexShader.replace(
        project,'cabinPoint=(cabinSpace*modelMatrix*vec4('+(sea?'p':'transformed')+',1.)).xyz;\n'+project)
      shader.fragmentShader='uniform vec3 cabinHalf; varying vec3 cabinPoint;\n'+shader.fragmentShader.replace(
        /void main\s*\(\s*\)\s*\{/,'$&\nif(all(lessThan(abs(cabinPoint),cabinHalf))) discard;')
    }
    material.customProgramCacheKey=()=>sea?'coast-cabin':'stream-cabin'
  }
  return {half,inverse,update,clearance,clipWater}
}
