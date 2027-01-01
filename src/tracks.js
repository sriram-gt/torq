import * as T from 'three'
import {clamp,end} from './sim.js'
import {vehicle} from './catalog.js'

// A sparse world-space field of compacted soil. Each occupied 8 m square uses
// one 8-bit layer, with a one-texel border shared by adjacent squares. Only
// touched layers are uploaded. Long runs recycle the oldest tiles.
const size=8, scale=32, pixels=size*scale, stride=pixels+2, area=stride*stride
const width=32, height=Math.ceil((end+96)/8), layers=255
const pitch=2*Math.PI*vehicle.radius/36

export function makeTracks(scene){
  const slots=new Uint8Array(width*height)
  const soil=new Uint8Array(area*layers)
  const pages=new T.DataTexture(slots,width,height,T.RedFormat)
  const field=new T.DataArrayTexture(soil,stride,stride,layers)
  field.name='Wheel impressions'
  field.format=T.RedFormat
  field.minFilter=field.magFilter=T.LinearFilter
  field.addLayerUpdate(0) // allocate GPU storage without uploading the empty atlas
  pages.needsUpdate=field.needsUpdate=true
  const mat=scene.userData.trailMaterial
  scene.userData.prints={pages,field,pixels,stride,width,height,size}
  const compile=mat.onBeforeCompile, key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-impressions'
  mat.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer)
    shader.uniforms.printPages={value:pages}
    shader.uniforms.printField={value:field}
    shader.fragmentShader='uniform sampler2D printPages; uniform highp sampler2DArray printField;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec2 tile=pathCoord.xy/${size}.+vec2(${width/2}.,6.);
      vec2 pageUV=(floor(tile)+.5)/vec2(${width}.,${height}.);
      float layer=texture2D(printPages,pageUV).r*255.-1.;
      if(layer>-.5 && vViewPosition.z<52.){
        vec3 at=vec3((fract(tile)*${pixels}.+1.)/${stride}.,layer);
        float impression=texture(printField,at).r-.50196;
        float side=textureOffset(printField,at,ivec2(-1,1)).r-.50196;
        float shade=.95*impression+.52*(impression-side);
        diffuseColor.rgb*=1.-shade*(1.-smoothstep(29.,52.,vViewPosition.z));
      }`)
  }
  mat.needsUpdate=true

  const owners=new Int32Array(layers).fill(-1)
  const last=[{},{},{},{}]
  let cursor=0
  function acquire(tile){
    if(slots[tile])return slots[tile]-1
    const id=cursor++%layers
    if(owners[id]>=0)slots[owners[id]]=0
    owners[id]=tile
    slots[tile]=id+1
    pages.needsUpdate=true
    soil.fill(128,id*area,(id+1)*area)
    return id
  }

  // Pressure builds a dark print with a shallow raised lip. Sliding removes
  // the fine tread pattern. Repeated passes deepen but never blacken a rut.
  function imprint(x,s,phase,a,b,pressure,skid){
    const u=(x+size*width/2)*scale,v=(s+size*6)*scale
    const radius=vehicle.setup.width*.55+skid*.032
    const extent=Math.ceil(scale*(radius+.071))
    const left=Math.floor(u)-extent, right=left+2*extent
    const bottom=Math.floor(v)-extent, top=bottom+2*extent
    for(let ty=Math.floor((bottom-1)/pixels);ty<=Math.floor((top+1)/pixels);ty++){
      for(let tx=Math.floor((left-1)/pixels);tx<=Math.floor((right+1)/pixels);tx++){
        if(tx<0||tx>=width||ty<0||ty>=height)continue
        const id=acquire(tx+width*ty)
        const ox=tx*pixels-1,oy=ty*pixels-1
        const x0=Math.max(ox,left),x1=Math.min(ox+stride-1,right)
        const y0=Math.max(oy,bottom),y1=Math.min(oy+stride-1,top)
        for(let j=y0;j<=y1;j++){
          const ds=(j+.5-v)/scale
          let k=id*area+(j-oy)*stride+x0-ox
          for(let i=x0;i<=x1;i++,k++){
            const dx=(i+.5-u)/scale
            const along=dx*a+ds*b,across=dx*b-ds*a
            const d=Math.abs(across),edge=radius-d
            if(Math.abs(along)>.052||edge<-.045)continue
            if(edge<0){
              if(soil[k]<=128)soil[k]=Math.min(soil[k],128-47*pressure*(1+edge/.045))
              continue
            }
            const t=(phase+along)/pitch+(across<0?.48:0)+(d<.09?d*3.5:-d*3)
            const lug=clamp((.35-Math.abs(t-Math.round(t)))*7)*clamp(Math.abs(d-.09)*96)
            const weight=pressure*clamp(edge*72)*clamp((.052-Math.abs(along))*70)
            const mark=weight*((.43+.49*lug)*(1-skid)+skid)
            const old=Math.max(0,soil[k]-128)
            soil[k]=128+Math.min(115,Math.max(old,mark*104)+mark*(1-old/115)*12)
          }
        }
        field.addLayerUpdate(id)
      }
    }
    field.needsUpdate=true
  }

  function stamp(i,w,x,s,angle,pressure){
    const prev=last[i]
    if(!w.grounded||pressure<.025){prev.valid=false;return}
    const phase=-w.spin*vehicle.radius
    if(w.surface==='snow')pressure=clamp(pressure*(.62+.95*w.powder))
    if(prev.valid){
      const dx=x-prev.x,ds=s-prev.s,dist=Math.hypot(dx,ds)
      // A spinning tire digs into loose soil even if the chassis is stuck.
      const digging=w.slip>.4&&Math.abs(phase-prev.phase)>.15
      if(dist<.042&&!digging)return
      if(dist<.8){
        const steps=Math.max(1,Math.ceil(dist/.056))
        const a=Math.sin(angle),b=Math.cos(angle),skid=clamp((w.slip-.08)*1.65)
        for(let j=1;j<=steps;j++){
          const t=j/steps
          imprint(prev.x+dx*t,prev.s+ds*t,prev.phase+(phase-prev.phase)*t,a,b,pressure,skid)
        }
      }
    }
    prev.x=x;prev.s=s;prev.phase=phase;prev.valid=true
  }
  function reset(full){
    for(const p of last)p.valid=false
    if(!full)return
    slots.fill(0);owners.fill(-1);cursor=0
    pages.needsUpdate=true
  }
  return {stamp,reset}
}
