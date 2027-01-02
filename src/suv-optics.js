import * as T from 'three'

// Split only the indices. All material groups keep the original positions,
// normals and UVs, so a lit lens has exactly the same silhouette when off.
function separate(source,classify,install){
  const g=source.geometry,p=g.attributes.position,index=g.index.array
  const sets=new Map(),center=new T.Vector3(),v=new T.Vector3()
  for(let i=0;i<index.length;i+=3){
    center.fromBufferAttribute(p,index[i])
    center.add(v.fromBufferAttribute(p,index[i+1])).add(v.fromBufferAttribute(p,index[i+2])).multiplyScalar(1/3)
    const id=classify(Math.abs(center.x),center.y,center.z,i/3)
    if(!sets.has(id))sets.set(id,[])
    sets.get(id).push(index[i],index[i+1],index[i+2])
  }
  for(const [id,indices] of sets){
    if(!id){g.setIndex(indices);continue}
    const geo=new T.BufferGeometry()
    geo.attributes={...g.attributes}
    geo.setIndex(indices)
    const m=source.material.clone()
    const part=new T.Mesh(geo,m)
    part.name=source.name+' '+id
    part.receiveShadow=source.receiveShadow
    part.castShadow=source.castShadow
    source.parent.add(part)
    install(m,id,part)
  }
  if(!sets.has(undefined))source.visible=false
}

function backlight(m){
  m.emissiveMap=m.map
  m.emissive.setScalar(.65)
  m.roughness=.39
  m.map.anisotropy=4
}

// One extra UV channel on the lens faces. The narrow bright cores follow
// the measured projector centres and the diffusers remain dimmer around them.
// Keep the factory colour and reflector maps on their original UVs.
function lensProfile(id,type,m,mesh){
  const head=type==='head',toyota=id==='lc300'
  const low=head?.67:.91
  const p=mesh.geometry.attributes.position,uv=new Float32Array(2*p.count)
  for(let i=0;i<p.count;i++){
    uv[i*2]=(Math.abs(p.getX(i))-.36)/.6
    uv[i*2+1]=(p.getY(i)-low)/.44
  }
  mesh.geometry.setAttribute('uv1',new T.BufferAttribute(uv,2))
  const w=192,h=144,data=new Uint8Array(w*h*4)
  const smooth=T.MathUtils.smoothstep
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=.36+.6*(i+.5)/w,y=low+.44*(j+.5)/h
    let glow
    if(head){
      if(id==='wrangler'){
        // The two circular lenses are 197 mm across. Keep a dim bowl between
        // the projector and the outer light guide instead of lighting a disc.
        const r=Math.hypot(x-.48068,y-.97678)
        const guide=1-smooth(Math.abs(r-.084),.003,.009)
        const beam=1-smooth(r,.012,.051)
        glow=.035+.95*guide+.91*beam
      }else if(toyota){
        const dx=Math.min(Math.abs(x-.652),Math.abs(x-.726),Math.abs(x-.798))
        const dy=y-(x>.76?1.06:1.056)
        glow=.032+.85*(1-smooth(Math.hypot(dx,dy),.013,.034))
      }else{
        const dx=Math.min(Math.abs(x-.601),Math.abs(x-.683),Math.abs(x-.759))
        const dy=y-.949-.032*(x-.65)
        glow=.045+.84*(1-smooth(Math.hypot(dx,dy*1.2),.012,.042))
        if(y<.90||y>.985||x>.816)glow=.36
      }
    }else if(type==='reverse'){
      const dy=y-(toyota?1.146:1.112)
      glow=.045+.63*(1-smooth(Math.abs(dy),.005,.024))
    }else if(toyota){
      const dy=Math.min(Math.abs(y-1.255),Math.abs(y-1.205))
      glow=.07+.79*(1-smooth(dy,.004,.02))
    }else{
      const blade=Math.abs(y-1.216-(x-.58)*.13)
      const edge=Math.abs(x-.845+.22*(y-1.09))
      glow=.13+.8*(1-smooth(Math.min(blade,edge),.006,.031))
    }
    const k=(j*w+i)*4
    data[k]=data[k+1]=data[k+2]=255*glow;data[k+3]=255
  }
  const map=new T.DataTexture(data,w,h)
  map.channel=1;map.name='Lamp diffuser'
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  m.emissiveMap=map
}

export function suvOptics(parts,id,lenses){
  const shell=n=>parts.get('Shell_'+n)
  function light(m,type,part){
    m.name={head:'Lamp',brake:'Brake',reverse:'Reverse',stop:'Stop strip'}[type]
    m.emissive.set(type==='brake'||type==='stop'?0xff0b02:0xfff6e9)
    m.emissiveIntensity=0
    if(type==='stop')m.emissiveMap=null
    else lensProfile(id,type,m,part)
    lenses.push({mat:m,type})
  }
  if(id==='wrangler'){
    // The factory cover shares its glass with the indicators in the wings.
    // Keep those on the hazard circuit and leave the original auxiliary lamps.
    separate(shell(26),x=>x<.62?'head':undefined,(m,type,part)=>{
      light(m,type,part)
      m.emissive.set(0xffe5b8).multiplyScalar(1/m.opacity)
    })
  }
  if(id==='roxx'){
    // The original long step plates shared their material with the lamp
    // surrounds and spare wheel. Give both plates the same brushed finish.
    for(const key of [0,15])separate(shell(key),(x,y,z)=>{
      if(x>.84&&y<.4&&Math.abs(z)<.95)return 'step'
    },m=>{
      m.name='Brushed skid alloy';m.color.set(0x85888c);m.metalness=.69;m.roughness=.39
    })
    // Keep the hinge leaves painted. Pick out only the recessed hardware.
    separate(shell(17),(x,y,z)=>{
      if(x>.868&&x<.878&&y>.67&&y<1.065&&Math.abs(z)>.48&&Math.abs(z)<.6)return 'fasteners'
    },m=>{
      m.map=null;m.name='Hinge fasteners';m.color.set(0x909699);m.metalness=.71;m.roughness=.38
    })
  }
  if(id==='xuv'){
    // The two screens were less than a millimetre from the backing plate.
    // Both use their original four faces, including the stock media tiles.
    const panel=shell(15)
    panel.geometry.translate(0,.0003,.0015)
    backlight(panel.material)
    // Rear lens red is also used for seat buckles and bumper reflectors.
    separate(shell(7),(x,y,z)=>{
      if(z>1.9&&y>.9)return 'brake'
    },light)
    separate(shell(3),(x,y,z,face)=>{
      if(z>1.9&&y>1.6)return 'stop'
      if(face>=4478)return 'reverse'
      if(z< -1.65&&y>.68&&y<1.003)return 'head'
    },light)
    // The three mirror outlines are addressed in the unsplit chrome mesh.
    shell(4).lensIndex=shell(4).geometry.index
    separate(shell(4),(x,y,z)=>{
      if(z< -1.82&&x>.53&&x<.828&&y>.917&&y<.978)return 'head'
    },light)
  }
  if(id==='lc300'){
    // Recover the original Toyota artwork from the lower half of the
    // cluster atlas. Only the media screen uses this part of the texture.
    separate(shell(8),x=>{if(x<.18)return 'media'},(m,_,part)=>{
      const {geometry:g}=part,p=g.attributes.position
      const uv=new Float32Array(p.count*2)
      for(let i=0;i<p.count;i++){
        uv[i*2]=.501+p.getX(i)*2.74
        uv[i*2+1]=.706+(p.getY(i)-1.349)*2.77
      }
      g.setAttribute('uv',new T.BufferAttribute(uv,2))
      m.name='Land Cruiser display'
      m.alphaTest=0
      backlight(m)
      m.emissiveIntensity=1.7
    })
    // One texture atlas covers the projectors, tail clusters, mirror repeaters
    // and passive reflectors. Leave those last two on their unlit material.
    separate(shell(11),(x,y,z)=>{
      if(z>2&&y>1.7&&x<.21)return 'stop'
      if(z>1.92&&y>1.1&&y<1.31){
        if(y>1.174)return 'brake'
        if(x<.74)return 'reverse'
      }
      if(z< -1.8&&x>.594&&x<.85&&y>1.018&&y<1.094)return 'head'
    },light)
  }
  if(id==='scorpio'){
    // Exclude the two reading lights from the headlamp circuit.
    separate(shell(14),(x,y,z)=>{if(z> -1)return 'dome'},m=>{
      m.name='Reading light';m.emissive.set(0)
    })
    for(const index of [25,26])separate(shell(index),(x,y)=>{
      if(x<.2&&y>1.65)return 'stop'
      if(y<.6)return 'reflector'
    },(m,type,part)=>{
      if(type==='stop')return light(m,type,part)
      m.name='Bumper reflector';m.emissive.set(0)
    })
  }
}
