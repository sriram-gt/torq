import * as T from 'three/webgpu'
import {Fn,attribute,positionLocal,positionPrevious,positionGeometry,positionWorld,positionView,cameraPosition,
  normalWorldGeometry,normalViewGeometry,cameraViewMatrix,mat3,vec2,vec3,vec4,uniform,
  materialEmissive,smoothstep,texture,sampler,wgslFn,mix,float,int} from 'three/tsl'
import {forest,coast,winter} from './catalog.js'
import {clamp} from './world.js'
import {skyMaterial,waterMaterial} from './gpu-weather.js'

// Follow the view ray through a shallow height field. Interpolate the two
// layers around the intersection so oblique views don't expose discrete steps.
// Explicit LOD keeps texture sampling valid inside the divergent loop.
const parallax=wgslFn(`
fn parallax(uv:vec2f, eye:vec3f, n:vec3f, relief:texture_2d<f32>, samp:sampler) -> vec2f {
  let d=length(eye);
  let fade=(1.0-smoothstep(7.0,23.0,d))*smoothstep(0.48,0.87,n.y);
  if(fade<0.001){return uv;}
  let v=eye/max(d,0.01);
  let incidence=clamp(dot(v,n),0.16,1.0);
  let stepCount=mix(9.0,4.0,incidence);
  let delta=(v-n*incidence).xz*vec2f(1.0,-1.0)*0.012*fade/incidence;
  let step=1.0/stepCount;
  var t=0.0;
  var prev=1.0;
  let lod=max(0.0,log2(d*0.21));
  for(var i=0;i<10;i++){
    let h=textureSampleLevel(relief,samp,uv+delta*(0.65-t),lod).r;
    let gap=1.0-h-t;
    if(gap<=0.0){
      t-=step*(-gap)/max(0.0001,prev-gap);
      break;
    }
    prev=gap;
    t+=step;
  }
  return uv+delta*(0.65-t);
}`)

function triplanar(grain,point){
  const n=normalWorldGeometry
  const weights=n.mul(n).mul(n).mul(n)
  const w=weights.div(weights.dot(vec3(1)).max(.0001))
  const x=texture(grain,point.zy),y=texture(grain,point.xz),z=texture(grain,point.xy)
  // Reorient each height gradient from its projection plane into world space.
  const relief=vec3(0,x.a.sub(.5),x.b.sub(.5)).mul(w.x)
    .add(vec3(y.b.sub(.5),0,y.a.sub(.5)).mul(w.y))
    .add(vec3(z.b.sub(.5),z.a.sub(.5),0).mul(w.z))
  return {grain:x.mul(w.x).add(y.mul(w.y)).add(z.mul(w.z)),relief}
}

function perturbed(slope){
  const n=normalWorldGeometry
  const tangent=slope.sub(n.mul(n.dot(slope)))
  return normalViewGeometry.add(mat3(cameraViewMatrix).mul(tangent)).normalize()
}

function cliffMaterial(grain){
  const mat=new T.MeshStandardNodeMaterial({vertexColors:true})
  const p=positionWorld
  const detail=triplanar(grain,p.mul(.152))
  const broad=triplanar(grain,p.mul(.023)).grain.r.sub(.5)
  const h=p.y.add(p.x.mul(.058)).add(p.z.mul(.032)).add(broad.mul(.96)).add(detail.grain.r.mul(.23))
  const u=p.x.add(p.z.mul(.83)).mul(.038)
  const beds=texture(grain,vec2(u.mul(.29),h.mul(.052))).r
  const shale=texture(grain,vec2(u,h.mul(.427))).r
  const fissure=smoothstep(.005,.053,beds.sub(.338).abs()).oneMinus().mul(smoothstep(.3,.61,shale))
  const streak=smoothstep(.5,.8,texture(grain,vec2(u.mul(2.3),p.y.mul(.019))).r).mul(smoothstep(.28,.67,beds))
  const mineral=mix(vec3(.88,.81,.78),vec3(1.13,1.22,1.34),smoothstep(.23,.78,beds))
  const strata=shale.sub(.5).mul(.39).add(1).sub(fissure.mul(.3)).sub(streak.mul(.26)).add(broad.mul(.24))
  mat.colorNode=mineral.mul(strata).mul(detail.grain.rg.sub(.5).dot(vec2(.65,.77)).add(1))
  mat.roughnessNode=detail.grain.r.sub(.5).mul(.2).add(.86).sub(streak.mul(.26)).add(fissure.mul(.12)).clamp(.54,1)
  mat.normalNode=perturbed(detail.relief.mul(.93))
  return mat
}

function impressions(prints,st,distance){
  const {pages,field,pixels,stride,width,height,size}=prints
  const tile=st.div(size).add(vec2(width/2,6))
  const page=texture(pages,tile.floor().add(.5).div(vec2(width,height))).r.mul(255).round()
  const at=tile.fract().mul(pixels).add(1).div(stride)
  const read=uv=>texture(field,uv).depth(int(page.sub(1).max(0))).r.sub(128/255)
  const mark=read(at),side=read(at.add(vec2(-1,1).div(stride)))
  const mask=page.min(1).mul(smoothstep(29,52,distance).oneMinus())
  return mark.mul(.95).add(mark.sub(side).mul(.52)).mul(mask).oneMinus()
}

// Project the frame and individual contact patches into the receiving surface.
// World-space wheel centers follow roll and suspension travel. A drooping wheel
// loses its contact shadow as soon as its tire separates from the ground.
function contacts(){
  const body=uniform(new T.Vector4(1000,1000,0,1))
  const load=uniform(0)
  const wheels=Array.from({length:4},()=>uniform(new T.Vector4()))
  const p=positionWorld
  const delta=p.xz.sub(body.xy)
  const side=vec2(body.w,body.z),forward=vec2(body.z,body.w.negate())
  const line=vec2(delta.dot(side),delta.dot(forward)).abs().sub(vec2(.57,1.43)).max(0)
  let shade=line.dot(line).mul(-2.3).exp().mul(load).oneMinus()
  for(const patch of wheels){
    const q=p.sub(patch.xyz)
    const uv=vec2(q.xz.dot(side).mul(4.8),q.xz.dot(forward).mul(2.83))
    const falloff=uv.dot(uv).add(q.y.mul(q.y).mul(14)).negate().exp()
    shade=shade.mul(falloff.mul(patch.w).oneMinus())
  }
  return {shade,update(car){
    const a=Math.sin(car.angle),b=Math.cos(car.angle)
    body.value.set(car.x,-car.s,a,b)
    load.value=.59*clamp(1-(car.y-car.target)*1.7)
    car.contacts.forEach((w,i)=>{
      const pressure=w.grounded?.53+.37*clamp(w.load/6000):0
      wheels[i].value.set(car.x+b*w.right+a*w.forward,w.terrain,-car.s+b*w.forward-a*w.right,pressure)
    })
  }}
}

function trailMaterial(scene,shadow){
  const {grain,contacts}=scene.userData.surfaces
  const mat=new T.MeshStandardNodeMaterial({vertexColors:true})
  const p=positionWorld,st=vec2(p.x,p.z.negate()),distance=positionView.z.negate()
  const lane=attribute('lane','float'),weights=attribute('weights','vec3')
  const sand=weights.x,gravel=weights.y,stone=weights.z,clay=weights.dot(vec3(1)).oneMinus().max(0)
  const large=texture(grain,st.mul(.013)),soil=texture(grain,st.mul(.078))
  const height=texture(grain.userData.heightMap)
  const base=st.mul(.265).add(soil.r.mul(.031))
  const bumped=parallax(base,cameraPosition.sub(p),normalWorldGeometry,height,sampler(height))
  const chips=texture(grain,bumped)
  const finePoint=st.add(bumped.sub(base).div(.265))
  const fine=texture(grain,vec2(finePoint.dot(vec2(.73,-.57)),finePoint.dot(vec2(.57,.73))))
  const speckle=soil.r.mul(.6).add(chips.r.mul(.4)).sub(.5)
  const d=lane.add(st.y.mul(.76).sin().mul(.074)).add(st.y.mul(.36).sin().mul(.1)).add(speckle.mul(.21)).abs()
  const edge=smoothstep(2.72,3.77,d.add(speckle.mul(1.63)).add(large.r.sub(.5).mul(.73)))
  const rut=smoothstep(.076,.415,d.sub(1.035).abs().add(fine.r.sub(.5).mul(.19))).oneMinus()
  const tread=smoothstep(.14,.78,st.y.mul(39).sub(d.sub(1.04).abs().mul(12)).add(fine.r.mul(2)).sin())
    .mul(smoothstep(5,22,distance).oneMinus())
  // Stretch the grain in trail space so compacted lines follow bends.
  const scour=texture(grain,vec2(lane.mul(.84),st.y.mul(.094))).r.sub(.5)
  const tracks=rut.mul(tread.mul(.17).add(.28).add(scour.mul(.36))).mul(stone.mul(.72).oneMinus())
  const band=p.y.add(soil.r.mul(.21)).add(large.r.mul(1.8)).add(st.x.mul(.082)).sub(st.y.mul(.053))
  const seams=texture(grain,vec2(st.x.mul(.034),band.mul(.315)))
  const vein=seams.r.sub(.5).mul(.59).add(1).sub(smoothstep(.014,.065,seams.r.sub(.51).abs()).oneMinus().mul(.18))
  let wet=float(0)
  let bed=clay.mul(mix(vec3(.46,.208,.099),vec3(.336,.133,.06),edge))
    .add(sand.mul(vec3(.651,.395,.197))).add(gravel.mul(mix(vec3(.335,.215,.148),vec3(.392,.19,.096),edge)))
    .add(stone.mul(vec3(.397,.162,.084)).mul(vein))
  if(forest||coast){
    const peat=smoothstep(.26,.73,soil.r.mul(.63).add(chips.r.mul(.37)))
    const grass=mix(vec3(.049,.077,.019),vec3(.196,.223,.057),peat).mul(forest?vec3(1):vec3(1.5,1.37,1.13))
    wet=forest?smoothstep(.26,.55,soil.r.mul(.53).add(chips.r.mul(.3)).add(large.r.mul(.17)).sub(rut.mul(.12))).oneMinus().mul(edge.oneMinus())
      :smoothstep(.4,2,p.y).oneMinus()
    const loam=forest?vec3(.192,.108,.053).mul(peat.mul(.52).add(.74)):vec3(.275,.208,.119)
    bed=loam.mul(clay).add(sand.mul(forest?vec3(.36,.237,.121):vec3(.57,.402,.216)))
      .add(gravel.mul(forest?vec3(.223,.174,.131):vec3(.272,.246,.207)))
      .add(stone.mul(forest?vec3(.23,.237,.221):vec3(.135,.133,.14)).mul(vein))
    bed=mix(bed,grass,edge.mul(smoothstep(.24,.57,soil.r.add(speckle.mul(.61)))).mul(stone.mul(.66).oneMinus()))
      .mul(wet.mul(.41).oneMinus())
  }
  let ice=float(0)
  if(winter){
    const coverage=attribute('frost','float')
    ice=smoothstep(1.1,1.9,coverage)
    const snow=smoothstep(.15,.86,coverage)
    const veinIce=smoothstep(.004,.022,soil.r.add(chips.r.mul(.06)).sub(.52).abs()).oneMinus()
    const loose=smoothstep(.025,.56,attribute('deposit','float'))
    const wind=st.dot(vec2(8.6,3.7)).add(soil.r.mul(3)).add(large.r.mul(16)).sin()
    const powder=mix(vec3(.43,.56,.69),vec3(.94,.963,1),large.r.mul(.45).add(.15).add(loose.mul(.53)).clamp())
      .mul(wind.mul(.048).mul(loose).mul(smoothstep(9,37,distance).oneMinus()).add(1))
    const glaze=vec3(.066,.172,.258).add(large.r.mul(.12)).add(veinIce.mul(.15))
      .add(smoothstep(.1,.28,scour).mul(rut).mul(.21)).add(edge.mul(.09))
    bed=mix(bed,mix(powder,glaze,ice),snow)
    wet=mix(wet,ice,snow)
  }
  const scans=scene.userData.scans
  let bump
  if(scans){
    const shore=attribute('shore','vec2')
    const scanUV=st.mul(.291).add(soil.r.mul(.014)).add(bumped.sub(base))
    const bankUV=st.mul(.19).add(large.g.mul(.027))
    const grassBlend=smoothstep(.12,.89,shore.x.add(speckle.mul(.59)))
    wet=shore.y.max(wet.mul(.12))
    const albedo=mix(texture(scans.trail,scanUV).rgb.mul(1.14),texture(scans.bank,bankUV).rgb.mul(vec3(.83,1.04,.74)),grassBlend)
    bed=albedo.mul(wet.mul(.42).oneMinus()).mul(large.g.mul(.27).add(.86))
    bump=mix(texture(scans.relief,scanUV).rg,texture(scans.bankNormal,bankUV).rg,grassBlend).sub(.5)
  }
  const retention=attribute('soilWater','vec2')
  const storm=uniform(scene.userData.trailMaterial.water.value)
  const water=storm.y.mul(retention.x).min(1)
  const mud=smoothstep(.13,.82,water).mul(retention.y)
  const sheen=water.mul(retention.y.mul(.48).add(.52)).add(storm.x.mul(.28)).min(1)
  const pools=smoothstep(.465,.695,water.add(speckle.mul(.38)).add(rut.mul(.096)))
    .mul(smoothstep(.16,.68,retention.y)).mul(smoothstep(.24,.58,storm.y))
  bed=mix(bed,vec3(.112,.056,.026).mul(soil.r.mul(.63).add(.67)),mud.mul(.91))
    .mul(sheen.mul(.38).oneMinus())
  bed=mix(bed,vec3(.067,.058,.042).add(soil.r.mul(.025)),pools)
  const ambient=texture(contacts.map,st.add(vec2(96,50)).div(vec2(192,contacts.length))).r
  const shade=large.r.sub(.5).mul(.36).add(speckle.mul(.69)).add(1).mul(tracks.oneMinus()).mul(edge.mul(.126).oneMinus())
  const flecks=chips.g.sub(.5).mul(gravel.mul(1.13).add(.69).sub(sand.mul(.43))).add(fine.g.sub(.5).mul(.79))
  mat.colorNode=bed.mul(shade).mul(ambient).mul(flecks.mul(pools.mul(.81).oneMinus()).add(1).max(.36)).mul(shadow)
    .mul(impressions(scene.userData.prints,st,distance))
  let relief=chips.ba.sub(.5).mul(gravel.mul(.96).add(.71).sub(sand.mul(.47)))
    .add(soil.ba.sub(.5).mul(stone.mul(.42).add(.31))).add(fine.ba.sub(.5).mul(.4)).mul(wet.mul(.66).oneMinus()).mul(pools.mul(.96).oneMinus())
  if(!winter){
    // Perturb the reflection with expanding drops. Stagger each cell in
    // space and time, fading the wave before it reaches the cell edge.
    const cell=st.mul(1.73),seed=cell.floor().dot(vec2(17.17,37.21)).sin().mul(317.5).fract()
    const q=cell.fract().sub(.5).add(vec2(seed,seed.mul(43).fract()).sub(.5).mul(.22))
    const age=storm.z.mul(1.83).add(seed.mul(8)).fract(),delta=q.length().sub(age.mul(.31))
    const ring=delta.mul(87).sin().mul(smoothstep(.008,.069,delta.abs()).oneMinus())
    relief=relief.add(q.mul(ring).mul(age.oneMinus()).mul(storm.x).mul(pools)
      .mul(smoothstep(6,22,distance).oneMinus()).mul(.63))
  }
  if(bump)relief=relief.mul(.36).add(bump.mul(.91).mul(pools.oneMinus()))
  mat.normalNode=perturbed(vec3(relief.x,0,relief.y.negate()))
  const rough=sand.mul(.09).add(.87).add(gravel.mul(.045)).sub(stone.mul(.22)).sub(tracks.mul(.13)).add(chips.g.sub(.5).mul(.14))
  const dryRoughness=mix(mix(rough.clamp(.52,1),.245,wet),scour.mul(.13).add(.103),ice)
  mat.roughnessNode=mix(mix(dryRoughness,.27,sheen.mul(.83)),.078,pools)
  return mat
}

function foliage(source,kind,clock){
  const mat=new T.MeshLambertNodeMaterial({vertexColors:true,side:T.DoubleSide,map:source.map,alphaTest:source.alphaTest})
  const tree=kind==='Fir stand'||kind==='Recovery firs',rigid=kind==='Saguaro'
  // The two faces of a thin blade sample the same upward skylight.
  if(kind==='Verge'||kind==='Recovery trees'||tree)mat.normalNode=normalViewGeometry
  // positionLocal already includes the instance matrix. Use the original
  // vertex height for root pinning and world position for coherent gusts.
  if(kind==='Recovery trees')return mat
  const p=positionLocal,v=positionGeometry
  const height=v.y.max(0).min(1)
  const bend=height.mul(height).mul(tree?.24:rigid?.009:kind==='Agave'?.031:kind==='Verge'?.045:.123)
  const phase=p.xz.dot(vec2(.52,.27)).sub(clock.mul(2.12))
  const gust=phase.sin().mul(.54).add(phase.mul(.41).sub(clock).sin().mul(.4)).add(.53)
  const flutter=clock.mul(5.4).add(p.x.mul(3.8)).add(p.y.mul(2.7)).sin().mul(tree?.08:.15)
  const push=bend.mul(gust.add(flutter)).mul(coast?1.36:1)
  const sway=vec3(push,push.mul(push).mul(-.36),push.mul(.38).add(flutter.mul(bend)))
  mat.positionNode=Fn((builder)=>{
    // Include the same offset in the motion history so wind displacement
    // doesn't turn into a full branch-length blur every driving frame.
    if(builder.needsPreviousData())positionPrevious.addAssign(sway)
    return p.add(sway)
  })()
  return mat
}

export function gpuLandscape(scene,wind,renderer){
  const seal=scene.userData.cabinSeal
  function sealed(m){
    if(seal){
      const d=uniform(seal.inverse).mul(vec4(positionWorld,1)).xyz.abs().sub(uniform(seal.half))
      m.maskNode=d.x.max(d.y).max(d.z).greaterThanEqual(0)
    }
    return m
  }
  if(seal&&scene.userData.riverMaterial){
    scene.userData.riverMaterial=sealed(renderer.library.fromMaterial(scene.userData.riverMaterial))
  }
  const {grain,rockMat}=scene.userData.surfaces
  const shade=contacts(),terrain=trailMaterial(scene,shade.shade),rock=cliffMaterial(grain)
  const plants=new Map()
  for(const o of scene.children){
    const m=o.material
    if(!m)continue
    if(m===scene.userData.trailMaterial)o.material=terrain
    else if(m===rockMat)o.material=rock
    else if(m.name==='Desert foliage'||m.name==='Silver fir'||m.name==='Recovery canopy'){
      if(!plants.has(o.name))plants.set(o.name,foliage(m,o.name,wind))
      o.material=plants.get(o.name)
    }else if(o.name==='Desert sky')o.material=skyMaterial(m.uniforms)
    else if(o.name==='Coastal waters')o.material=sealed(waterMaterial(m.uniforms))
    else if(o.name==='Trail reflectors'){
      const marker=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.54})
      const color=attribute('color','vec3')
      marker.emissiveNode=materialEmissive.mul(color).mul(smoothstep(.34,.78,color.r))
      o.material=marker
    }
  }
  return shade.update
}
