import * as T from 'three'

// Keep the original UVs and normals on small pieces which need their own pivot.
// Split a run before translating any vertices shared with the parent mesh.
function slice(g,first,end){
  const part=new T.BufferGeometry()
  part.attributes={...g.attributes}
  part.setIndex(new T.BufferAttribute(g.index.array.subarray(first*3,end*3),1))
  return part.toNonIndexed()
}
function mount(parent,name,g,m){
  const mesh=new T.Mesh(g,m)
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}

// Four road tyres share one mould. The crown follows the measured shoulder
// radius of each GLB. Cut the grooves into the original rolling envelope.
function tread(radius,width,drop,count){
  const xyz=[],idx=[],step=2*Math.PI/count
  function vertex(x,a,depth){
    const r=radius-drop*x**4-depth
    return [width*x,r*Math.cos(a),r*Math.sin(a)]
  }
  function face(a,b,c,d){
    const start=xyz.length/3
    xyz.push(...a,...b,...c,...d)
    idx.push(start,start+1,start+2,start,start+2,start+3)
  }
  for(let row=-2;row<=2;row++)for(let j=0;j<count;j++){
    const side=Math.sign(row)||1,x=row*.4
    const l=x-.172,r=x+.172
    const lead=(j+(row*.37%1)+.04)*step
    const skew=(row===0?(j%2?.17:-.17):side*.29)*step
    const end=lead+step*(Math.abs(row)===2?.82:.88)
    const a=vertex(l,lead,0),b=vertex(l,end,0),c=vertex(r,end+skew,0),d=vertex(r,lead+skew,0)
    const e=vertex(l,lead,.008),f=vertex(l,end,.008),g=vertex(r,end+skew,.008),h=vertex(r,lead+skew,.008)
    face(a,b,c,d);face(a,e,f,b);face(b,f,g,c);face(c,g,h,d);face(d,h,e,a)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// The XUV's four discs and four calipers came welded to the body, with
// their centres up to 40 mm away from the hubs. Keep each matching pair.
function xuvBrakes(parts,wheels){
  const disc=parts.get('Shell_33'),clamp=parts.get('Shell_34')
  const rotor=disc.material,caliper=clamp.material
  rotor.color.set(0x777b80);rotor.roughness=.4;rotor.metalness=.72
  caliper.color.set(0x45494d);caliper.roughness=.58;caliper.metalness=.48
  function corners({geometry:g}){
    const p=g.attributes.position,idx=g.index.array,groups=[[],[],[],[]]
    for(let i=0;i<idx.length;i+=3){
      const corner=(p.getZ(idx[i])>0?2:0)+(p.getX(idx[i])>0?1:0)
      groups[corner].push(idx[i],idx[i+1],idx[i+2])
    }
    return groups.map(indices=>{
      const geo=new T.BufferGeometry()
      geo.attributes={...g.attributes}
      geo.setIndex(indices)
      return geo.toNonIndexed()
    })
  }
  const discs=corners(disc),pads=corners(clamp)
  for(const [i,wheel] of wheels.entries()){
    const disk=discs[i],pad=pads[i]
    disk.computeBoundingBox()
    const center=disk.boundingBox.getCenter(new T.Vector3())
    const dx=(i%2?1:-1)*.023-center.x
    disk.translate(dx,-center.y,-center.z)
    pad.translate(dx,-center.y,-center.z)
    mount(wheel,'XUV rotor',disk,rotor)
    mount(wheel.parent,'XUV caliper',pad,caliper)
  }
  disc.removeFromParent();clamp.removeFromParent()
}

export function fitSuvWheels(v,parts,wheels){
  const xuv=v.id==='xuv',toyota=v.id==='lc300',scorpio=v.id==='scorpio'
  if(!xuv&&!toyota&&!scorpio)return
  if(xuv)xuvBrakes(parts,wheels)
  const belt=tread(v.radius,...(xuv?[.104,.009,62]:toyota?[.114,.006,57]:[.107,.006,54]))
  const blocks=new T.MeshStandardMaterial({name:'Tread',color:0x28292b,roughness:.92})
  for(const [i,wheel] of wheels.entries()){
    const part=id=>wheel.getObjectByName(wheel.name+'_'+id)
    let casing=part(xuv?46:toyota?15:2)
    if(scorpio){
      // The machined rim and tyre shared the same pitch-black paint.
      const alloy=casing,g=alloy.geometry,first=[7018,7018,7014,7020][i]
      const rubber=slice(g,first,g.index.count/3)
      g.setIndex(new T.BufferAttribute(g.index.array.slice(0,3*first),1))
      alloy.material.color.set(0x1a1d20);alloy.material.metalness=.56;alloy.material.roughness=.32
      casing=mount(wheel,'Scorpio casing',rubber,new T.MeshStandardMaterial({color:0x202123}))
      wheel.parent.add(part(0))
      part(1).material.roughness=.26
    }else{
      casing.geometry.computeBoundingBox()
      const offset=casing.geometry.boundingBox.getCenter(new T.Vector3())
      for(const child of wheel.children){
        if(child.name.startsWith(wheel.name+'_'))child.geometry.translate(-offset.x,-offset.y,-offset.z)
      }
      if(toyota){
        // M16 contains the moving disc and the fixed caliper. The right
        // side of the GLB stores these two sets in the reverse order.
        const brake=part(16),g=brake.geometry,n=g.index.count/3
        const pad=i%2?slice(g,0,n-480):slice(g,480,n)
        const start=i%2?n-480:0
        g.setIndex(new T.BufferAttribute(g.index.array.slice(3*start,3*(start+480)),1))
        mount(wheel.parent,'LC300 caliper',pad,brake.material)
        const rim=part(17).material
        rim.color.set(0xc1c4c6);rim.metalness=.74;rim.roughness=.31
      }else{
        const face=part(44).material,barrel=part(45).material
        face.color.set(0xbfc1c4);face.metalness=.79;face.roughness=.29
        barrel.color.set(0x26282c);barrel.metalness=.62;barrel.roughness=.36
      }
    }
    const pos=casing.geometry.attributes.position
    for(let j=0;j<pos.count;j++){
      const y=pos.getY(j),z=pos.getZ(j),r=Math.hypot(y,z)
      if(r<v.radius-.032)continue
      const scale=1-.005*T.MathUtils.smoothstep(r,v.radius-.032,v.radius-.01)/r
      pos.setY(j,y*scale);pos.setZ(j,z*scale)
    }
    casing.geometry.computeBoundingBox()
    casing.material.name='Sidewall';casing.material.roughness=.88
    if(casing.material.map)casing.material.map.anisotropy=4
    mount(wheel,'Road tread',belt,blocks)
  }
}
