import * as T from 'three'

// The Toyota exports combine static legends, warning bulbs and moving
// pointers by finish. Reuse the actual faces, pivots and shading normals.
function extract(source,first,end){
  const g=source.geometry,a=g.index.array
  const piece=new T.BufferGeometry()
  piece.attributes={...g.attributes}
  piece.setIndex(new T.BufferAttribute(a.subarray(first*3,end*3),1))
  return piece.toNonIndexed()
}
function omit(mesh,first,end){
  const g=mesh.geometry,a=g.index.array
  const rest=new a.constructor(a.length-3*(end-first))
  rest.set(a.subarray(0,first*3));rest.set(a.subarray(end*3),first*3)
  g.setIndex(new T.BufferAttribute(rest,1))
}
function lit(color){
  return new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.76,roughness:.48})
}

export function wranglerWheel(parts,steering){
  const source=parts.get('Shell_16'),g=source.geometry
  // The column, both stalks and the instrument glass must remain fixed.
  const wheel=new T.BufferGeometry()
  wheel.attributes={...g.attributes}
  const indices=[]
  for(const [a,b] of [[5139,6267],[4679,4859],[4477,4659]]){
    indices.push(...g.index.array.subarray(a*3,b*3))
    omit(source,a,b)
  }
  wheel.setIndex(indices)
  const geo=wheel.toNonIndexed(),p=steering.position
  geo.translate(-p.x,-p.y,-p.z)
  // The export multiplies an already shaded interior atlas by its red
  // channel as AO, then by a 13% diffuse factor. Keep the baked shadows
  // once. A small texture-weighted fill represents light from the glass.
  const trim=source.material
  trim.aoMap=null
  trim.color.setRGB(1.36,1.42,1.51)
  trim.roughness=.69
  trim.map.anisotropy=4
  trim.emissiveMap=trim.map
  trim.emissive.setRGB(.27,.31,.39)
  const leather=source.material.clone()
  leather.name='Wrangler wheel'
  leather.roughness=.59
  const rim=new T.Mesh(geo,leather)
  rim.name='Steering_16';rim.castShadow=rim.receiveShadow=true
  steering.add(rim);parts.set(rim.name,rim)
  // The horn pad has an elliptical lip fixed to the column. Spin just
  // its round badge in UV space to keep the moulded edge watertight.
  const cap=leather.clone()
  cap.name='Wrangler horn pad'
  cap.map=cap.emissiveMap=trim.map.clone()
  cap.map.center.set(85/1024,562/1024)
  const boss=new T.Mesh(extract(source,4477,4497),cap)
  omit(source,4477,4497)
  boss.name=cap.name
  boss.receiveShadow=true
  source.parent.add(boss)
  return angle=>{cap.map.rotation=angle}
}

function hilux(parts){
  // Keep scale numerals, F/E, C/H and their printed symbols. The other
  // decals show a permanent ignition lamp test, even while driving.
  const legends=parts.get('Shell_14')
  for(const [a,b] of [[167,179],[151,155],[105,125],[75,93],[71,73],[65,69]])omit(legends,a,b)
  const blue=lit(0x389aff)
  for(const side of ['L','R']){
    const needle=parts.get('Dial'+side+'_27')
    const first=side==='R'?84:81,end=first+28
    const blade=new T.Mesh(extract(needle,first,end),blue)
    blade.name='HiLux pointer'
    needle.parent.add(blade)
    // The 18 extra faces on the right are stationary bezel clips.
    if(side==='R'){
      const trim=extract(needle,0,18),p=needle.parent.position
      trim.translate(p.x,p.y,p.z)
      parts.get('Shell_27').parent.add(new T.Mesh(trim,parts.get('Shell_27').material))
    }
    omit(needle,first,end)
    if(side==='R')omit(needle,0,18)
    needle.material=parts.get('Shell_27').material
  }
  const arrows=parts.get('Shell_35')
  arrows.material=lit(0x43ff81);arrows.material.liveEmission=true
  arrows.material.color.set(0x071712)
  return arrows.material
}

export function auxiliaryPointers(parts,dial,id,axis){
  if(id==='scorpio'){
    for(const side of ['L','R']){
      const source=parts.get('Dial'+side+'_14'),n=source.geometry.index.count/3
      const blade=new T.Mesh(extract(source,n-29,n),source.material)
      omit(source,n-29,n)
      source.material=new T.MeshStandardMaterial({color:0x242530,roughness:.43})
      blade.name='Scorpio pointer'
      source.parent.add(blade)
    }
  }
  const pickup=id==='hilux'
  if(!pickup&&id!=='fortuner')return
  const arrows=pickup?hilux(parts):null
  if(!pickup){
    // Only the cluster uses opaque pixels. The same atlas is also used
    // for transparent door, shifter and radio decals elsewhere.
    const decals=parts.get('Shell_7')
    const face=new T.Mesh(extract(decals,24,482),new T.MeshStandardMaterial({color:0x080a0d}))
    face.name='Fortuner dials'
    decals.parent.add(face);parts.set(face.name,face)
    omit(decals,24,482)
    // The smoke-coloured cover shared the rear lens material. Separate
    // just its 71 triangles to give it a clear anti-reflection finish.
    const lens=parts.get('Shell_5')
    const cover=new T.Mesh(extract(lens,2290,2361),new T.MeshStandardMaterial({
      color:0x19212b,roughness:.29,metalness:.05,transparent:true,opacity:.065,depthWrite:false
    }))
    cover.name='Fortuner instrument lens'
    lens.parent.add(cover)
    omit(lens,2290,2361)
    // Centre the original moving assemblies over the printed rings.
    dial[0].position.x=.2767;dial[1].position.x=.458
    for(const key of ['DialL_36','DialR_36'])parts.get(key).material=lit(0xe6ecf5)
  }
  const source=parts.get(pickup?'Shell_27':'Shell_36')
  const spans=pickup?[[5269,5277],[5217,5233]]:[[0,28],[28,56]]
  const cursors=spans.map(([start,end],i)=>{
    const g=extract(source,start,end)
    const pivot=dial[i].position.clone().add(new T.Vector3(0,-.019,0).applyAxisAngle(new T.Vector3(1,0,0),pickup?-.408:-.416))
    g.translate(-pivot.x,-pivot.y,-pivot.z)
    const mesh=new T.Mesh(g,lit(pickup?0x389aff:0xe6ecf5))
    mesh.position.copy(pivot)
    mesh.name=i?'Fuel level':'Coolant temperature'
    source.parent.add(mesh)
    return mesh
  })
  if(pickup){
    omit(source,5269,5277);omit(source,5217,5233)
  }else source.visible=false
  return (car,night)=>{
    if(arrows)arrows.emissiveIntensity=car.hazardLit?1.4:0
    if(!car.meters)return
    const {coolant,remaining,capacity}=car.meters
    const heat=T.MathUtils.clamp((coolant-50)/80,0,1)
    cursors[0].quaternion.setFromAxisAngle(axis,1.19*heat-.005)
    cursors[1].quaternion.setFromAxisAngle(axis,1.19*(remaining/capacity)-(pickup?.85:.94))
    for(const pointer of cursors)pointer.material.emissiveIntensity=.74-.2*night
  }
}
