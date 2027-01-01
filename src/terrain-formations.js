import * as T from 'three'
import {trail,forest,coast,winter} from './catalog.js'
import {road,dir,random,smooth,noise} from './world.js'
import {ground} from './surfaces.js'
import {featureAt,splitLine} from './lines.js'
import {sectors,influence} from './terrain-reaches.js'

// Fracture faces have their own normals. Keep a shared silhouette where
// bedding planes, undercut joints and upper surfaces meet. Standard terrain
// triplanar shading supplies the small-scale rock grain on both renderers.
function fracture(type,variant){
  const hex=type==='basalt',fin=type==='fin',shelf=type==='shale'
  const n=hex?6:fin?24:shelf?12:10
  const rng=random(987+13*n+381*variant)
  const dip=.042+rng()*.073,face=rng()*6.28,warp=5.3*rng()
  const points=[],positions=[],colors=[]
  for(let i=0;i<n;i++){
    const a=2*Math.PI*(i+(rng()-.5)*(hex?.07:.34))/n
    const r=hex?.98+.02*rng():.81+.21*rng()
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    const lip=hex?.038:fin?.017:shelf?.064:.118
    points.push({x,z,breakage:lip*(rng()-.5),joint:.06*rng()})
  }
  const layers=hex?[[-.76,1],[.23,.99],[.24,.968],[.257,.996],[.958,1],[1,.91]]
    :fin?[[-.83,1],[.04,1],[.16,.98],[.21,.924],[.26,.95],[.475,.89],[.49,.819],[.515,.86],[.67,.83],[.71,.786],[.74,.806],[.89,.72],[.96,.61],[1,.50]]
    :shelf?[[-1,.91],[.14,.93],[.22,.73],[.29,.96],[.68,.91],[.72,.81],[.74,.96],[.94,.98],[1,.86]]
    :[[-1,.89],[.24,1],[.79,.89],[.95,.7],[1,.52]]
  function point(i,j){
    const p=points[i%n],[y,r]=layers[j]
    // Layer contacts are almost planar. Erosion follows a joint up the
    // stone and cuts furthest into the softer beds below the cap.
    const band=noise(p.x*1.47+warp,p.z*.91+y*2.1)
    const joint=Math.abs(noise(p.x*2+warp,p.z*1.78+y*.24))
    const cut=fin?.124*(1-smooth(.01,.22,joint))*(.6+.4*band):0
    const radius=r-p.joint+(hex?.026:.085)*band-cut
    const slope=dip*(p.x*Math.cos(face)+p.z*Math.sin(face))
    const height=y+slope+p.breakage+(fin?.021:.063)*band
    return [radius*p.x+(hex?.02:.055)*y,height,radius*p.z+.042*y]
  }
  function tri(a,b,c,tone,cap=false){
    positions.push(...a,...b,...c)
    for(const [,y] of [a,b,c]){
      const f=tone*(.46+.54*smooth(-.14,.76,y))
      if(winter&&cap)colors.push(.68*f,.78*f,.91*f)
      else if(forest||coast)colors.push(.134*f,.148*f,.153*f)
      else colors.push(.42*f,.189*f,.088*f)
    }
  }
  for(let i=0;i<n;i++){
    const facet=.89+.17*rng()
    for(let j=1;j<layers.length;j++){
      const [a,b,c,d]=[point(i,j-1),point(i,j),point(i+1,j),point(i+1,j-1)]
      const tone=facet*(layers[j][1]>layers[j-1][1]?.76:.87+.13*rng())
      tri(a,b,c,tone)
      tri(a,c,d,tone)
    }
    tri([.04,1.014,0],point(i+1,layers.length-1),point(i,layers.length-1),1.16,true)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  return geo
}

// Leave a second exit round the smaller islands. On a windfall or an
// exposed shelf the safe opening migrates from one side to the other.
function opening(s,side){
  const e=featureAt(s)
  if(!e?.solid)return 0
  return Math.max(0,(e.kind==='split'?Math.abs(splitLine(s)):side*splitLine(s)))
}

export function formations(scene,obstacles,contacts,logs){
  if(!sectors.length)return
  const rng=random(7091+trail.seed),rand=(a,b)=>a+(b-a)*rng()
  const groups=new Map(),geometry=new Map(),obj=new T.Object3D()
  function cluster(type,s,side,gap,r,h,tint,lean=0){
    const a=dir(s),x=road(s)+side*(gap+r)/Math.cos(a),y=ground(x,s)
    if(coast&&y<-.4)return
    const tile=Math.floor(s/120),variant=Math.abs(Math.floor(x*3+s*7))%(type==='fin'?4:2)
    const key=type+'-'+variant+'-'+tile
    if(!groups.has(key))groups.set(key,{type,tile,variant,list:[]})
    obj.position.set(x,y,-s)
    obj.rotation.set(rand(-.049,.049),-a+rand(-.24,.24),lean)
    obj.scale.set(r,h,r*rand(.83,1.04))
    obj.updateMatrix()
    const color=new T.Color(tint).multiplyScalar(rand(.78,1.17))
    groups.get(key).list.push([obj.matrix.clone(),color])
    const radius=r*.95
    obstacles.push({x,s,r:radius,top:y+h,hazard:type})
    contacts.stamp(x,s,r*1.61,.84)
  }
  function windfall(s,side,gap,kind){
    const first=side*(gap+.41),last=first+side*rand(2.4,4.6)
    const location=(u,t,h)=>{
      const x=road(t)+u/Math.cos(dir(t))
      return new T.Vector3(x,ground(x,t)+h,-t)
    }
    const front=location(first,s,.27),back=location(last,s+rand(-2.3,2.3),.19)
    logs.log({s,kind},front,back)
    for(let i=0;i<=10;i++){
      const p=front.clone().lerp(back,i/10)
      obstacles.push({x:p.x,s:-p.z,r:.34-.009*i,hazard:kind})
      contacts.stamp(p.x,-p.z,.53,.84)
    }
  }
  for(const z of sectors){
    const {start,end,side,kind}=z
    const slots=kind==='slot'||kind==='arroyo'
    const pillars=kind==='organ'||kind==='teeth'
    const dunes=kind==='dune'||kind==='lagoon'
    const trees=kind==='windthrow'||kind==='blowdown'||kind==='cutbank'
    if(trees){
      const s=start+(end-start)*rand(.29,.68)
      const u=opening(s,side)
      if(!featureAt(s)?.solid)windfall(s,side,1.83+u,'snag')
    }
    for(let s=start+3;s<end-3;s+=slots?rand(3.6,6.2):pillars?rand(2.7,5.4):dunes?rand(17,27):rand(6.5,14)){
      const strength=influence(s,z)
      const bank=kind==='talus'||kind==='shoulder'||kind==='scree'||kind==='headland'?-1:
        kind==='chute'||kind==='cornice'||slots?side:rng()<.49?1:-1
      const fan=kind==='talus'||kind==='chute'||kind==='moraine'
      const foot=1.77+.36*noise(s*.1,z.seed)+rand(.18,.77)+1.74*(1-strength)
      const gap=foot+opening(s,bank)
      if(pillars){
        const height=rand(1.4,kind==='organ'?6.8:4.9)
        for(let i=0;i<6;i++){
          const at=s+(i%3-1)*.83
          const r=rand(.39,.62),h=height*(i<3?rand(.17,.64):rand(.76,1.14))
          cluster('basalt',at,bank,gap+(i<3?0:.83),r,h,0xbbc9df,.041*bank)
        }
      }else if(slots||kind==='chimneys'){
        const count=slots?2:1
        for(let i=0;i<count;i++){
          const sign=i?-bank:bank
          const at=s+i*rand(-1.9,1.9)
          const r=rand(1.57,3.14),h=rand(2.4,kind==='arroyo'?4.5:9.2)
          cluster('fin',at,sign,foot+opening(at,sign)+rand(.17,.82),r,h,0xffddbe)
        }
      }else if(fan){
        const count=2+Math.floor(5*rng()),tail=rand(-1.6,1.6)
        for(let j=0;j<count;j++){
          const at=s+tail*j
          const r=rand(.46,1.04)+.12*j
          cluster('breccia',at,bank,Math.max(gap+.79*j,opening(at,bank)+1.95),r,r*rand(.65,1.86),0xd9e5fb)
        }
      }else if(trees||kind==='oxbow'||kind==='thaw'){
        const r=rand(.5,1.21)
        cluster('breccia',s,bank,gap,r,r*rand(.66,1.21),0xd2e5bc)
      }else{
        const r=rand(.75,1.92)
        const type=kind==='headland'||kind==='pavement'?'basalt':kind==='fork'||kind==='dune'?'fin':'shale'
        const h=kind==='headland'?rand(3.1,7.4):kind==='causeway'?rand(.53,1.24):r*rand(.64,1.54)
        cluster(type,s,bank,gap,r,h,coast?0xadb8c4:0xe8e3cd,bank*rand(.019,.129))
        if(kind==='terraces'||kind==='fault'||kind==='shoulder'){
          cluster('shale',s+1.1,bank,gap+1.41,r*1.35,h*1.71,0xefddd0,.123*bank)
        }
      }
    }
  }
  for(const {type,tile,variant,list} of groups.values()){
    const key=type+variant
    if(!geometry.has(key))geometry.set(key,fracture(type,variant))
    const mesh=new T.InstancedMesh(geometry.get(key),scene.userData.surfaces.rockMat,list.length)
    for(const [i,[matrix,tint]] of list.entries()){
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint)
    }
    mesh.name='Fractured '+type
    mesh.castShadow=mesh.receiveShadow=true
    mesh.userData={center:tile*120+60,radius:271}
    scene.add(mesh)
  }
}
