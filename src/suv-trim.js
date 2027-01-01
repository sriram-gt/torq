import * as T from 'three'

// Door reveals measured from horizontal sections of the four untextured
// enamel meshes. Millimetres from the body origin, ordered front to back.
// Follow the original panel breaks without laying tubes over the sheet metal.
const profiles={
  xuv:[
    [370,-864,180,855],[500,-875,180,899],[600,-883,178,960],
    [700,-887,179,1031],[800,-888,178,1110],[860,-886,179,1249],
    [900,-884,180,1252],[1000,-876,184,1255],[1100,-867,194,1254],
    [1160,-852,207,1250],[1230,-835,216,1236]],
  lc300:[
    [422,-729,300,903],[500,-756,293,909],[600,-778,285,918],
    [700,-794,279,947],[800,-800,273,996],[900,-802,268,1061],
    [955,-801,268,1210],[1000,-799,270,1329],[1100,-795,277,1331],
    [1160,-791,282,1332],[1220,-782,288,1322],[1290,-757,294,1307]],
  scorpio:[
    [390,-780,239,829],[500,-792,240,873],[600,-804,243,903],
    [700,-810,244,954],[800,-812,246,1045],[878,-812,250,1281],
    [900,-811,251,1285],[1000,-804,257,1300],[1100,-794,267,1310],
    [1160,-778,273,1313],[1220,-733,281,1312],[1280,-674,289,1303]],
  roxx:[
    [553,-596,379,795],[600,-600,382,813],[700,-611,398,851],
    [800,-615,397,903],[900,-616,396,973],[1000,-617,394,1102],
    [1050,-618,393,1263],[1090,-618,393,1350],[1160,-598,392,1350]]
}

// Project only onto the two door skins. Mipmaps filter the millimetre-wide
// rubber reveals at chase distance, including oblique views in the mirrors.
function doorShadows(paint,id){
  const path=profiles[id],start=path[0][0],end=path.at(-1)[0]
  const width=2048,height=256,scale=width/2560,rows=id==='xuv'?2:1
  const rgba=new Uint8Array(width*height*rows*4).fill(255)
  for(let side=0;side<rows;side++)for(let row=1;row<height-1;row++){
    const y=320+(row+.5)*4
    if(y<start||y>end)continue
    const b=path.findIndex(r=>r[0]>=y)
    if(b<1)continue
    const from=path[b-1],to=path[b],t=(y-from[0])/(to[0]-from[0])
    const shade=(column,value)=>{
      const k=((row+side*height)*width+column)*4
      rgba[k]=rgba[k+1]=rgba[k+2]=Math.min(rgba[k],value)
    }
    for(let j=1;j<4;j++){
      const middle=from[j]+t*(to[j]-from[j])-(side&&j===2?6:0)
      const x=(middle+1080)*scale
      const half=(id==='roxx'?3:3.7)*scale*Math.hypot(1,(to[j]-from[j])/(to[0]-from[0]))
      for(let i=Math.floor(x-half-2);i<=x+half+2;i++){
        const d=Math.abs(i+.5-x)
        shade(i,22+233*T.MathUtils.smoothstep(d,half*.45,half+1.5))
      }
    }
    if(id==='xuv')for(const [z,cy] of (side?[[-58,1039],[1003,1086]]:[[-51,1038],[1010,1089]])){
      const dy=y-cy
      if(Math.abs(dy)>26)continue
      const x=(z+1080)*scale
      for(let i=Math.floor(x-122*scale);i<x+122*scale;i++){
        const dz=Math.max(0,Math.abs((i+.5-x)/scale)-94)
        shade(i,35+220*T.MathUtils.smoothstep(Math.abs(Math.hypot(dz,dy)-21),.7,4))
      }
    }
  }
  const map=new T.DataTexture(rgba,width,height*rows)
  map.name='Door seals'
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true
  const g=paint.geometry,p=g.attributes.position,uv=new Float32Array(2*p.count)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    uv[i*2]=(1000*z+1080)/2560
    const v=T.MathUtils.clamp((1000*p.getY(i)-320)/1024,0,1)
    uv[i*2+1]=(v+(rows===2&&x<0?1:0))/rows
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  paint.material.map=map
}

// Preserve the actual seat panels, edge piping and UV islands. Blend the
// normals across matching UV splits only where the hide curves continuously.
function smoothHide({geometry:g,material:m}){
  const p=g.attributes.position,n=g.attributes.normal,groups=new Map()
  for(let i=0;i<p.count;i++){
    const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(i)
  }
  const original=n.clone(),a=new T.Vector3(),b=new T.Vector3(),sum=new T.Vector3()
  for(const group of groups.values())if(group.length>1)for(const i of group){
    a.fromBufferAttribute(original,i)
    sum.copy(a)
    for(const j of group)if(i!==j){
      b.fromBufferAttribute(original,j)
      if(a.dot(b)>.67)sum.add(b)
    }
    sum.normalize()
    n.setXYZ(i,sum.x,sum.y,sum.z)
  }
  // The lighter inserts have their own UV tile. Their undersides and the
  // cushion beneath were both visible, flickering as the camera moved.
  const uv=g.attributes.uv
  for(let i=0;i<p.count;i++)if(uv.getX(i)<-6){
    a.fromBufferAttribute(p,i).addScaledVector(b.fromBufferAttribute(n,i),.0025)
    p.setXYZ(i,a.x,a.y,a.z)
  }
  m.side=T.FrontSide
  m.roughness=.76;m.metalness=0
  m.bumpMap=m.map;m.bumpScale=.00025
  m.map.anisotropy=4
}

// The tailgate liner and seal pierce the outer skin at the two bends below
// the lamps. Set the two rubber lips back without moving the paint or badge.
// Face runs refer to Shell_30 after the steering wheel has been detached.
function fitTailgate({geometry:g}){
  const p=g.attributes.position
  for(const [first,end,offset] of [[13650,15639,.014],[16111,16451,.025]]){
    const vertices=new Set(g.index.array.subarray(3*first,3*end))
    for(const i of vertices){
      const x=Math.abs(p.getX(i)),y=p.getY(i)
      if(y>1.1||p.getZ(i)<2.17)continue
      const depth=offset*T.MathUtils.smoothstep(x,.52,.66)
      p.setZ(i,p.getZ(i)-depth)
    }
  }
}

// The heater filaments are only two millimetres across. Soften their
// coverage at grazing angles instead of flashing blue at subpixel widths.
function heatedGlass(grid){
  const p=grid.geometry.attributes.position,original=p.clone()
  // Each strip has two parallel edge rows. Work in the plane of the pane,
  // which curves down towards the pillars at both ends of a wire.
  const points=new T.Vector3(),dir=new T.Vector3(0,1,-.68).normalize()
  for(let i=0;i<p.count;i++){
    points.fromBufferAttribute(p,i)
    let closest=Infinity,edge=0
    for(let j=0;j<p.count;j++){
      if(i===j||Math.abs(points.x-original.getX(j))>.016)continue
      const d=(points.y-original.getY(j))*dir.y+(points.z-original.getZ(j))*dir.z
      if(Math.abs(d)>.0008&&Math.abs(d)<closest){closest=Math.abs(d);edge=Math.sign(d)}
    }
    if(closest<.006)points.addScaledVector(dir,edge*.0013)
    p.setXYZ(i,points.x,points.y,points.z)
  }
  grid.material=new T.MeshBasicMaterial({color:0x402f29,transparent:true,opacity:.19,
    side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
  grid.castShadow=grid.receiveShadow=false
}

export function suvTrim(parts,id,glass){
  if(!profiles[id])return
  const shell=i=>parts.get('Shell_'+i)
  doorShadows(shell({xuv:'None',scorpio:7,lc300:6,roxx:17}[id]),id)
  if(id==='xuv'){
    smoothHide(shell(39))
    fitTailgate(shell(30))
    heatedGlass(shell(28))
    // The wheel thread was supplied as black thread on an opaque white
    // backing. Keep the original stitch pattern subtle against the leather.
    const thread=parts.get('Steering_23').material
    thread.color.set(0x55514a);thread.roughness=.84
    const chrome=shell(4).material
    chrome.color.set(0x9fa3a8);chrome.roughness=.29;chrome.metalness=.72
    const satin=parts.get('Steering_4').material
    satin.roughness=.37;satin.metalness=.56
  }
  for(const o of glass){
    const m=o.material
    if(id==='scorpio'){
      if(o!==shell(15))continue
      m.color.set(0x38423f);m.opacity=.24
    }
    if(id==='scorpio'||id==='lc300')m.envMapIntensity=.52
    if(id==='lc300'&&o===shell(4)){m.color.set(0x223036);m.opacity=.3}
    if(id==='xuv'){m.color.set(0x192d30);m.opacity=.39}
    if(id==='roxx')m.opacity=.65
  }
}
