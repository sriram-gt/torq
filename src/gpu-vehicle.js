import * as T from 'three/webgpu'
import {attribute,positionGeometry,normalGeometry,normalViewGeometry,positionView,materialColor,materialMetalness,
  materialRoughness,materialEmissive,modelWorldMatrixInverse,cameraProjectionMatrix,cameraViewMatrix,texture,uv,uniform,
  vec2,vec3,vec4,mix,smoothstep} from 'three/tsl'

function rubber(m,load){
  const up=modelWorldMatrixInverse.mul(vec4(0,1,0,0)).xyz.normalize()
  const p=positionGeometry,h=p.dot(up)
  const deflection=uniform(0).onObjectUpdate(()=>load.value).mul(smoothstep(.23,.50,h.negate()))
  const bulge=p.x.sign().mul(.013).mul(deflection).mul(smoothstep(.08,.19,p.x.abs()))
  m.positionNode=p.add(vec3(bulge,0,0)).sub(up.mul(h.add(.521).clamp(0,deflection.mul(.023))))
}

function finishMaterial(m,source){
  let color=materialColor.rgb,rough=materialRoughness,metal=materialMetalness
  const p=positionGeometry
  if(source.surfaceDetail){
    const {map,finish,film,beads,glass}=source.surfaceDetail
    const tint=uniform(film)
    const k=uniform(new T.Vector4(...finish))
    const q=p.mul(1.58),weights=normalGeometry.abs().pow(4)
    const w=weights.div(weights.dot(vec3(1)).max(.001))
    const patina=texture(map,q.zy).mul(w.x).add(texture(map,q.zx).mul(w.y)).add(texture(map,q.xy).mul(w.z))
    const wear=patina.b.mul(k.z),grime=smoothstep(.43,.88,patina.a).mul(k.w)
    color=mix(mix(color,tint.rgb,grime.mul(.68)).mul(tint.a.mul(.132).oneMinus()),vec3(.54,.49,.41),wear.mul(.69))
    rough=rough.add(patina.rga.sub(.5).dot(vec3(.65,.8,.78)).mul(k.x)).add(grime.mul(.42)).sub(wear.mul(.22)).clamp(.12,1)
    metal=metal.mul(grime.oneMinus())
    let height=patina.rgb.dot(vec3(.83,.43,-.48)).mul(.0015).mul(k.y)
    let wet=tint.a.mul(.59)
    if(beads){
      const coords=vec2(q.x.add(q.z),q.y.add(q.z.mul(.88).mul(w.y)))
      const bead=texture(beads,coords.mul(1.27)).r.mul(tint.a).mul(glass?w.z.oneMinus():1)
      height=height.add(bead.mul(.00125))
      wet=wet.add(tint.a.mul(.35).mul(bead))
    }
    rough=mix(rough,.092,wet)
    const dx=positionView.dFdx(),dy=positionView.dFdy(),n=normalViewGeometry
    const tx=dy.cross(n),ty=n.cross(dx),det=dx.dot(tx)
    m.normalNode=n.sub(tx.mul(height.dFdx()).add(ty.mul(height.dFdy())).mul(det.sign()).div(det.abs().max(1e-9))).normalize()
    if(m.clearcoat>0)m.clearcoatNormalNode=m.normalNode
  }
  if(source.panelCoating){
    const {map,deposits,film}=source.panelCoating
    const soil=uniform(film)
    const amount=uniform(deposits.value)
    const axles=mix(amount.xy,amount.zw,smoothstep(-.35,1.2,p.z))
    const dirt=mix(axles.x,axles.y,smoothstep(-.5,.5,p.x))
    const sheet=vec2(p.z.add(p.x.mul(.87)),p.y.add(p.z.mul(.16)).add(p.x.mul(.13)))
    const dust=texture(map,sheet.mul(vec2(.5,1.47))),grains=texture(map,sheet.mul(vec2(1.89,1.21)))
    const arches=smoothstep(.4,1,p.z.abs().sub(1.5).abs()).oneMinus()
    const line=dirt.mul(.8).add(.41).add(arches.mul(.24)).add(dust.g.sub(.5).mul(.44)).add(grains.g.sub(.5).mul(.28))
    const specks=smoothstep(.61,.93,grains.r.mul(.76).add(dust.r.mul(.24)))
    const mask=smoothstep(line.sub(.28),line.add(.27),p.y.sub(specks.mul(.36))).oneMinus()
    const coating=dirt.mul(mask.mul(specks.mul(.31).add(.69)).add(.13)).min(.96)
    color=mix(color,soil.rgb.mul(dust.g.mul(.52).add(.63).add(grains.r.mul(.27))),coating)
    rough=mix(rough,soil.a.mul(-.51).add(.94),coating)
    metal=metal.mul(coating.oneMinus())
  }
  m.colorNode=color
  m.roughnessNode=rough
  m.metalnessNode=metal
}

function instrumentMaterial(m,{texture:map,n,round}){
  const coords=attribute('display','vec3')
  const page=coords.z.mul(.1).add(.5).floor().clamp(0,n-1)
  const relative=coords.xy.sub(.5).abs()
  let extent=relative.x.max(relative.y)
  round.forEach((circle,i)=>{if(circle)extent=page.equal(i).select(relative.length(),extent)})
  const inside=extent.lessThan(.5).and(coords.z.sub(page.mul(10)).abs().lessThan(1))
  const readout=texture(map,vec2(coords.x,coords.y.add(n-1).sub(page).div(n)))
  m.colorNode=inside.select(vec4(.001,.001,.001,1),materialColor)
  m.roughnessNode=inside.select(.92,materialRoughness)
  m.metalnessNode=inside.select(0,materialMetalness)
  m.emissiveNode=inside.select(readout.rgb.mul(1.28),materialEmissive)
}

function dustMaterial(u){
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false})
  m.uniforms=u
  const center=attribute('centerSize','vec4'),turn=attribute('turn','vec2'),color=attribute('tintAlpha','vec4')
  const view=cameraViewMatrix.mul(vec4(center.xyz,1))
  const fade=smoothstep(.55,2.9,view.z.negate())
  const q=turn.mul(positionGeometry.x).add(vec2(turn.y.negate(),turn.x).mul(positionGeometry.y))
  const xy=view.xy.add(q.mul(center.w).mul(vec2(1.09,.83)).mul(fade.sqrt()))
  m.vertexNode=cameraProjectionMatrix.mul(vec4(xy,view.z,1))
  const sample=texture(u.dustMap.value,uv())
  m.colorNode=color.rgb.mul(uniform(u.dustLight.value)).mul(sample.g.mul(.34).add(.88))
  m.opacityNode=color.a.mul(sample.b).mul(fade)
  return m
}

export function gpuVehicle(scene,truck,renderer){
  const cache=new Map()
  truck.traverse(o=>{
    if(!o.isMesh)return
    const source=o.material
    if(cache.has(source)){o.material=cache.get(source);return}
    const m=renderer.library.fromMaterial(source)
    if(source.dashboard)instrumentMaterial(m,source.dashboard)
    if(source.tireLoad)rubber(m,source.tireLoad)
    if(source.panelCoating||source.surfaceDetail)finishMaterial(m,source)
    if(source.liveEmission||['Lamp','Brake','Stop strip','Indicator','Reverse'].includes(source.name)){
      const intensity=uniform(0).onObjectUpdate(()=>source.emissiveIntensity)
      m.emissiveNode=uniform(source.emissive).mul(intensity)
      if(source.emissiveMap)m.emissiveNode=m.emissiveNode.mul(texture(source.emissiveMap,uv(source.emissiveMap.channel)).rgb)
    }
    cache.set(source,m)
    o.material=m
  })
  const dust=scene.getObjectByName('Windblown dust')
  dust.material=dustMaterial(dust.material.uniforms)
}

// A shallow bead shifts the reflected ray and catches light along its rim.
// Sample the same droplet field and weather film as the paint and windows.
export function wingGlass(source,{drops,film},side){
  const m=new T.MeshBasicNodeMaterial({fog:false,side:T.DoubleSide})
  const q=uv().mul(vec2(.375,-.3)).add(vec2(side*.26,.56))
  const wet=uniform(film).w
  const bead=texture(drops,q).r.mul(wet)
  // Compute slopes in texture space so small highlights stay stable on turns.
  const delta=d=>texture(drops,q.add(d)).r.sub(texture(drops,q.sub(d)).r)
  const texel=1/drops.image.width
  const slope=vec2(delta(vec2(texel,0)),delta(vec2(0,-texel))).mul(.5).mul(wet)
  const reflected=texture(source.map,uv().add(slope.mul(.047))).rgb
  const light=reflected.mul(uniform(source.color)).mul(bead.mul(-.31).add(1))
  m.colorNode=light.add(slope.y.max(0).mul(.27))
  return m
}
