import {hazards} from './hazards.js'
import {narrowing} from './crawl.js'
import {weatheredLine,snowDepth} from './terrain-reaches.js'
import * as T from 'three'
import {mix,clamp,smooth,noise,random,road,dir,offset,ground,base,checkpoints,end} from './sim.js'
import {weightsAt,frost} from './surfaces.js'
import {forest,coast,trail,winter,vehicle} from './catalog.js'
import {cabinSeal} from './cabin-seal.js'
import {soilAt} from './moisture.js'
import {verge} from './verge.js'
import {edgeFlags} from './flags.js'
import {recoveryTrees} from './trees.js'
import {ridges,firs,ocean} from './biomes.js'
import {contactField,grainTexture,sandstoneMaterial,trailMaterial,sky} from './materials.js'

import {stream,shelf,gorge,channel,wheelLine} from './expedition.js'
import {backcountry} from './wilderness.js'
import {watercourse} from './watercourse.js'

const tau=Math.PI*2
const buffer=()=>({p:[],i:[],c:[]})
function geometry({p,i,c}){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  if(i.length)g.setIndex(i)
  g.computeVertexNormals()
  return g
}
function add(scene,name,g,mat,cast=true){
  const o=new T.Mesh(g,mat)
  o.name=name
  o.receiveShadow=true
  o.castShadow=cast
  scene.add(o)
  return o
}

// Each column follows the same height field as wheel contacts. Columns have
// fewer samples farther from the road. Stitch unequal row counts directly,
// retaining the entire end row at every LOD to make chunk borders watertight.
function dirt(scene,grain,contacts){
  const mat=trailMaterial(grain,contacts,scene.userData.scans)
  scene.userData.trailMaterial=mat
  const cross=[0],chunks=[],weights=[]
  for(let x=.2;x<258;x+=x<5?.2:x<9?.43:x<18?.79:x<38?1.37:x<72?3.4:8){
    cross.push(x)
    cross.unshift(-x)
  }
  // Recycle distant tiles instead of keeping an entire rally in GPU memory.
  // Every seam samples identical positions and normals, even after a restart.
  function build(start){
    const data=buffer(),lanes=[],fields=[],cols=[],cover=[],soil=[],shore=[],deposit=[]
    const rows=start< -40||start>=end?16:!(forest||coast)&&start>=60&&start<120?144:80
    for(const dx of cross){
      const a=Math.abs(dx),step=a<6?1:a<11?2:a<23?4:a<48?8:16
      const count=rows/step
      cols.push({index:lanes.length,count})
      for(let j=0;j<=count;j++){
        const s=start+20*j/count,x=road(s)+dx,d=offset(x,s),h=ground(x,s)
        data.p.push(x,h,-s)
        if(trail.terrain){
          const line=wheelLine(x,s,d)
            const pinch=narrowing(s)
            const turf=smooth(shelf?1.8:1.47-.51*pinch,shelf?3.9:3.18-1.26*pinch,Math.abs(line)+noise(.66*x,s*.34)*.56)
          const clearance=stream?smooth(.95,1.34,channel(x,s)):1
          shore.push(turf*clearance,stream?1-smooth(.8,1.29,channel(x,s)):0)
          lanes.push(line)
        }else lanes.push(weatheredLine(x,s,d))
        const cold=frost(x,s,d)
        cover.push(cold)
        if(winter)deposit.push(snowDepth(x,s,d,cold))
        weightsAt(x,s,weights)
        soil.push(...soilAt(x,s,d,weights))
        fields.push(weights[0],weights[1],weights[2])
        const f=.971+.136*noise(x*.21,s*.19)+.084*noise(x*.54,s*.57)
        data.c.push(f,f,f)
      }
    }
    const ranges=[]
    for(const stride of [1,3,8]){
      const first=data.i.length
      for(let k=1;k<cols.length;k++){
        const left=cols[k-1],right=cols[k]
        let l=0,r=0
        while(l<left.count||r<right.count){
          const nl=Math.min(left.count,l+stride),nr=Math.min(right.count,r+stride)
          data.i.push(left.index+l,right.index+r)
          if(l===left.count||r<right.count&&nr*left.count<=nl*right.count){
            data.i.push(right.index+nr)
            r=nr
          }else{
            data.i.push(left.index+nl)
            l=nl
          }
        }
      }
      ranges.push([first,data.i.length-first])
    }
    // Derive lighting normals from full-resolution triangles only.
    const g=geometry({...data,i:data.i.slice(0,ranges[0][1])})
    g.setIndex(data.i)
    if(trail.terrain)g.setAttribute('shore',new T.Float32BufferAttribute(shore,2))
    g.setAttribute('lane',new T.Float32BufferAttribute(lanes,1))
    g.setAttribute('weights',new T.Float32BufferAttribute(fields,3))
    g.setAttribute('soilWater',new T.Float32BufferAttribute(soil,2))
    g.setAttribute('frost',new T.Float32BufferAttribute(cover,1))
    if(winter)g.setAttribute('deposit',new T.Float32BufferAttribute(deposit,1))
    const normals=g.attributes.normal,n=new T.Vector3(),p=g.attributes.position
    for(const col of cols)for(const i of [col.index,col.index+col.count]){
      const x=p.getX(i),s=-p.getZ(i)
      n.set(ground(x-.15,s)-ground(x+.15,s),.3,ground(x,s+.15)-ground(x,s-.15)).normalize()
      normals.setXYZ(i,n.x,n.y,n.z)
    }
    return {g,ranges}
  }
  const count=trail.km?34:42
  let first
  scene.userData.updateLandscape=s=>{
    const origin=trail.km?Math.floor(s/20)-16:-8
    if(origin!==first){
      first=origin
      for(let i=0;i<count;i++){
        const tile=first+i,index=(tile%count+count)%count,start=tile*20
        const old=chunks[index]
        if(old?.start===start)continue
        const {g,ranges}=build(start)
        const mesh=old?.mesh??add(scene,'Trail '+start,g,mat,false)
        old?.g.dispose()
        mesh.name='Trail '+start;mesh.geometry=g
        chunks[index]={mesh,g,ranges,start,center:start+10}
      }
    }
    for(const {center,g,ranges} of chunks){
      const d=Math.abs(center-s)
      const range=ranges[d<53?0:d<103?1:2]
      g.setDrawRange(range[0],range[1])
    }
  }
  scene.userData.updateLandscape(0)
}

// A sandstone escarpment is a group of interlocking blocks. Erosion follows
// vertical joints across the full face. Fine bedding lives in the material.
function cliffs(scene,mat,obstacles,contacts){
  const rng=random(186+trail.seed),R=(l,h)=>mix(l,h,rng())
  const groups=new Map()
  const shoals=[]
  function block(x,s,y,rx,rz,h,angle,detail){
    if(coast&&y<0&&y+h>0)shoals.push({x,s,rx,rz,angle})
    const id=detail+':'+Math.sign(x)+':'+Math.floor(s/(detail===2?66:150))
    if(!groups.has(id))groups.set(id,buffer())
    const data=groups.get(id),origin=data.p.length/3
    const cols=[16,24,42][detail],rows=[9,13,21][detail]
    const seed=R(0,326),cap=coast?R(.17,.72):R(.51,.83),hue=R(.86,1.09),lean=coast?R(-.54,.54):R(-.15,.15)
    const exponent=R(2.4,5.7),shear=R(-.14,.14)
    const ca=Math.cos(angle),sa=Math.sin(angle)
    const ribs=[]
    for(let k=0;k<cols;k++){
      const a=k*tau/cols,u=Math.cos(a),v=Math.sin(a)
      const corners=(Math.abs(u)**exponent+Math.abs(v)**exponent)**(-1/exponent)
      const flute=noise(seed+u*4.8,v*5.6)
      const split=Math.max(0,.42-Math.abs(flute))/.42
      const shelf=noise(seed+u*1.8,v*1.7)
      const radial=corners*(1+.147*shelf+.05*flute-.143*split)
      const lip=.053*shelf+.021*flute+shear*u*.37-.041*split
      ribs.push({u,v,radial,lip,split})
    }
    for(let j=0;j<=rows;j++){
      const t=j===0?-.69:j===rows?1:j===rows-1?.974:(j-1)*.924/(rows-2)
      const alluvium=1-smooth(-.14,.39,t)
      const face=mix(.927,cap,smooth(.14,.93,t))+.365*alluvium
      // Resistant beds overhang softer sediment. Adjacent ribs share
      // elevations, while joints eat back into the vertical faces.
      const ledge=!(forest||coast)&&j>1&&j<rows-1
      const bed=(j+Math.floor(seed))%(3+Math.floor(seed%3))
      const capRow=ledge&&bed===2
      const profile=face-(j===rows?.091:j===rows-1?.013:0)
        +(ledge?(capRow?.048:bed===1?-.034:.012):0)
      for(let k=0;k<cols;k++){
        const {u,v,radial,lip,split}=ribs[k]
        const n=noise(seed+u*4.1+t*2.06,v*4.6+t*4.1)
        const scallop=.041*noise(seed+u*1.6+t*1.31,v*1.9+t*3.5)
        const d=radial*profile+scallop+.033*n
        const X=rx*(d*u+lean*t),Z=rz*(d*v+shear*t)
        const Y=h*(t-(capRow?(.51+.14*Math.sin(seed+j))/rows:0)+lip*(.53+.47*t)+(coast?.069:.014)*n)
        data.p.push(x+X*ca-Z*sa,y+Y,-s+Z*ca+X*sa)
        const ao=(1-.354*split)*(.842+.152*smooth(0,.54,t))*(1+.079*n)
        const f=hue*ao*(ledge&&bed===1?.68:capRow?1.13:1)
        if(winter&&j===rows)data.c.push(.72*f,.78*f,.89*f)
        else if(forest||coast)data.c.push(.146*f,.152*f,.15*f)
        else data.c.push(.411*f,.144*f,.071*f)
        if(j){
          const i=origin+j*cols+k,l=origin+j*cols+(k+1)%cols
          data.i.push(i-cols,l,l-cols,i-cols,i,l)
        }
      }
    }
    const center=data.p.length/3
    data.p.push(x+rx*lean*ca-rz*shear*sa,y+h*1.01,-s+rz*shear*ca+rx*lean*sa)
    if(winter)data.c.push(.82*hue,.87*hue,.95*hue)
    else if(forest||coast)data.c.push(.2*hue,.221*hue,.168*hue)
    else data.c.push(.448*hue,.206*hue,.105*hue)
    for(let k=0;k<cols;k++)data.i.push(center,center-cols+(k+1)%cols,center-cols+k)
  }
  function outcrop(x,s,y,r,h,detail){
    const a=R(-.64,.64)
    block(x,s,y,r,r*R(.72,1.12),h,a,detail)
    const count=[1,2,4][detail]
    for(let j=0;j<count;j++){
      const t=j*tau/count+.28+a
      const d=r*R(.58,.94)
      const u=x+d*Math.cos(t),v=s+d*Math.sin(t),w=r*R(.27,.53)
      const height=h*(j===0?R(.81,1.28):R(.31,.84))
      block(u,v,y-.39,w,w*R(.68,1.22),height,a+R(-.32,.32),Math.max(0,detail-1))
    }
    if(detail===2){
      obstacles.push({x,s,r:r*1.18})
      contacts.stamp(x,s,r*2.08,.69)
    }
  }
  if(coast){
    for(let s=-41;s<end+55;s+=R(14,31)){
      const x=road(s)-R(25,48)
      outcrop(x,s,base(s)-2,R(5,10),R(17,38),1)
      const seaX=road(s)+R(48,139)
      if(rng()<.52){
        const radius=R(5,13),height=R(7,35)
        outcrop(seaX,s,-4,radius,height,1)
        for(let j=0;j<7;j++)block(seaX+R(-14,14),s+R(-14,14),-2,R(2,6),R(2,6),R(3,height*.54),R(0,2),0)
      }
      for(let j=0;j<5;j++)block(road(s)+R(18,34),s+R(-8,8),-2,R(1,4),R(1,4),R(2,5),R(0,2),0)
    }
  }else if(forest){
    for(let s=-34;s<end+33;s+=R(21,46)){
      const x=road(s)+(rng()<.5?-1:1)*R(19,37)
      outcrop(x,s,base(s),R(3,6),R(6,14),1)
    }
  }else{
  for(const sign of [-1,1]){
    for(let s=-72;s<end+75;s+=R(28,58)){
      const x=sign*R(85,123)
      outcrop(x,s,base(s)-6,R(13,26),R(25,52),1)
    }
    for(let s=-145;s<end+160;s+=R(58,108)){
      outcrop(sign*R(182,214),s,base(s)-11,R(39,72),R(43,103),0)
    }
    for(const s of [-110,end+105])for(let i=0;i<4;i++){
      outcrop(sign*(i+.38)*47,s+R(-17,17),-9,R(29,44),R(28,71),0)
    }
  }
  if(trail.km)for(let s=40;s<end;s+=R(36,68)){
    const r=R(4,10),x=road(s)+(rng()<.5?-1:1)*R(25,47)
    if(Math.abs(offset(x,s))>r*1.8+7)outcrop(x,s,base(s)-2,r,trail.id==='kiln'?R(6,15):R(18,42),2)
  }
  for(const [x,s,r,h] of [
    [-17,17,8,16],[-9,29,5.8,11],[32,9,7,13],[41,17,9,20],
    [54,41,10,27],[8,64,5,15],[-17,96,12,22],[64,110,12,25],
    [44,137,9,17],[9,165,8,19],[-55,211,8,17],[-16,244,8,21],
    [-53,285,13,22],[-30,311,12,27],[61,356,12,23],[-27,389,13,24],
    [47,410,11,17],[34,451,10,16],[-12,472,11,21]
  ]){
    if(Math.abs(offset(x,s))>r*1.64+5)outcrop(x,s,base(s)-2,r,h,2)
  }
  }
  for(const [key,data] of groups){
    const nearby=key.startsWith('2')
    const group=add(scene,nearby?'Sandstone fins':'Distant escarpment',geometry(data),mat,nearby||forest||coast)
    if(trail.km)group.userData={center:(Number(key.split(':')[2])+.5)*(nearby?66:150),radius:490}
  }
  return shoals
}

// Pointed tufts, woody saltbush and folded agave leaves use explicit geometry
// and a dark root gradient, avoiding alpha sorting and billboard silhouettes.
function vegetation(rng){
  const R=(a,b)=>mix(a,b,rng())
  function tuft(kind){
    const data=buffer(),{p,c,i}=data
    const count=[24,13,21][kind]
    const color=(v,b=1)=>c.push(v,v,b*v)
    for(let j=0;j<count;j++){
      const a=j*2.39996+R(-.27,.27),u=Math.cos(a),v=Math.sin(a)
      const r=R(.118,.74),h=(1.16-r)*R(.48,1.09),w=R(.68,1.26)
      const x=r*u,z=r*v
      if(kind===0){
        const k=p.length/3,b=.019*w
        p.push(x*.23-v*b,-.085,z*.23+u*b,x*.23+v*b,-.085,z*.23-u*b,x,h,z)
        color(.16);color(.28);color(R(1.2,1.8),.85)
        i.push(k,k+1,k+2)
      }else if(kind===1){
        const k=p.length/3
        p.push(-.022*v,-.127,.022*u,.022*v,-.127,-.022*u,x,h,z)
        color(.21,.67);color(.21,.67);color(.75,.83)
        i.push(k,k+1,k+2)
        for(let side=-1;side<=1;side++){
          const t=.54+.137*(side+1),b=.078*w,m=.17*side
          const j=p.length/3
          p.push(t*x-b*v,t*h-.066,t*z+b*u,t*x+b*v,t*h-.066,t*z-b*u,
            t*x+u*.173-v*m,t*h+R(.15,.34),t*z+v*.173+u*m)
          const l=R(.84,1.51)
          color(l*.43);color(l*.57);color(l,.84)
          i.push(j,j+1,j+2)
        }
      }else{
        const k=p.length/3,b=.067*w,Y=(1-r)*1.02
        p.push(0,-.14,0,x*.48-v*b,Y*.66,z*.48+u*b,
          x*.51,Y*.54,z*.51,x*.48+v*b,Y*.66,z*.48-u*b,x*1.17,Y,z*1.17)
        color(.27);color(.96);color(.58);color(1.15);color(1.42,.86)
        i.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3)
      }
    }
    return geometry(data)
  }
  function cactus(){
    const data=buffer(),{p,c,i}=data,n=10
    function stem(profile){
      for(let j=0;j<profile.length;j++){
        const [x,y,r]=profile[j],start=p.length/3
        for(let k=0;k<n;k++){
          const a=tau*k/n,shade=(k%2?.66:1.15)*(.61+.39*smooth(-.1,1,y))
          p.push(x+r*Math.cos(a),y,r*Math.sin(a))
          c.push(shade,shade,shade*.8)
          if(j){
            const b=start+k,d=start+(k+1)%n
            i.push(b-n,d,d-n,b-n,b,d)
          }
        }
      }
    }
    stem([[0,-.23,.122],[0,.41,.15],[.009,1.69,.129],[.012,1.91,.093],[.012,1.967,0]])
    for(const side of [-1,1]){
      const y=side<0?.64:1.02,x=side*.354
      stem([[0,y-.073,.089],[x*.81,y,.09],[x,y+.113,.101],[x,y+.46,.09],[x,y+.532,0]])
    }
    return geometry(data)
  }
  return [tuft(0),tuft(1),tuft(2),cactus()]
}

function stoneGeometry(detail){
  const g=new T.IcosahedronGeometry(1,detail),pos=g.attributes.position,c=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const d=1+.22*noise(x*2.65+z,y*2.13+detail)+.09*noise(y*7.1,x*6.4-z)
    pos.setXYZ(i,x*d+.11*y,Math.min(.789,y*d)+.129*x,z*d-.066*y)
    const ao=.373+.644*smooth(-.31,.69,y)+.068*noise(x*5,z*7)
    const powder=winter?smooth(.33,.86,y+.13*noise(x*6,z*5)):1
    const value=ao*(winter?.24+1.36*powder:1)
    c.push(value,value,value)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.computeVertexNormals()
  return g
}
function scatter(scene,rockMat,obstacles,contacts){
  const rng=random(3174+trail.seed),R=(l,h)=>mix(l,h,rng())
  const leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const chips=new T.MeshLambertMaterial({vertexColors:true})
  leaf.name='Desert foliage';chips.name='Gravel'
  const types=[...vegetation(rng),stoneGeometry(0),stoneGeometry(2)]
  const labels=['Bunchgrass','Saltbush','Agave','Saguaro','Loose stones','Boulders']
  const radii=[61,108,95,191,66,177]
  const obj=new T.Object3D(),field=[]
  for(let start=-40;start<end;start+=40){
    const bins=types.map(()=>[])
    function place(id,x,s,r,hex){
      const stone=id>=4,factor=id===3?1:stone?R(.48,.89):R(.74,1.18)
      const y=ground(x,s)
      if(coast&&y<(stone?-1.5:.75))return
      const sink=stone?r*.118:.036+.053*smooth(7,18,Math.abs(offset(x,s)))
      obj.position.set(x,y-sink,-s)
      obj.scale.set(r,r*factor,r*R(.76,1.13))
      obj.rotation.set(0,rng()*tau,0)
      obj.updateMatrix()
      if(winter&&frost(x,s,offset(x,s))>.5){
        if(!stone)hex=id?0x7e9a9f:0xc4bda1
        else hex=id===4?0x9dabb5:0xbccbd8
      }
      const tint=new T.Color(hex).multiplyScalar(R(.79,1.19))
      bins[id].push([obj.matrix.clone(),tint])
      if(id===3)contacts.stamp(x,s,.76*r,.52)
      else if(stone&&r>.093)contacts.stamp(x,s,1.58*r,.66)
      else if(!stone)contacts.stamp(x,s,.98*r,.46)
    }
    for(let i=0;i<(winter?125:trail.km?305:514);i++){
      const s=start+rng()*40,x=road(s)+R(-32,32)
      if(Math.abs(offset(x,s))<3.91||noise(x*.19,s*.18)<-.32)continue
      const pick=rng(),id=pick<.51?0:pick<.87?1:2
      const hex=forest?[0x809240,0x577337,0x598449][id]:coast?[0xb9ac57,0x818841,0x809343][id]:
        id===0?0xd0a35e:id===1?rng()<.48?0x88864f:0x888258:0x799078
      for(let j=0;j<(id===0?3:1);j++){
        const X=x+R(-.73,.73),S=s+R(-.67,.67)
        if(Math.abs(offset(X,S))<3.42)continue
        place(id,X,S,R(.24,id===0?.72:id===1?1.31:.91),hex)
      }
    }
    if(!(forest||coast))for(let i=0;i<10;i++){
      const s=start+rng()*40,x=road(s)+R(-29,29)
      if(Math.abs(offset(x,s))>6.1&&noise(x*.2,s*.12)>.03)place(3,x,s,R(.71,1.63),0x6d8348)
    }
    for(let i=0;i<(winter?180:trail.km?490:750);i++){
      const s=start+rng()*40,x=road(s)+R(-10,10),d=Math.abs(offset(x,s))
      const [sand,gravel,rock]=weightsAt(x,s,field)
      if(rng()>.69-.46*sand+.29*gravel-.27*rock)continue
      const r=.019+Math.pow(rng(),2.45)*(d<3?.053+gravel*.029:.27)
      place(4,x,s,r,forest||coast?(rng()>.5?0x94877b:0x696868):rng()>.5?0xbe8b69:0x99654c)
    }
    for(let i=0;i<111;i++){
      const s=start+rng()*40,x=road(s)+R(-39,39),d=Math.abs(offset(x,s))
      const r=Math.min((d-3.9)*.476,.21+Math.pow(rng(),2.7)*3.36)
      if(r<.16)continue
      place(5,x,s,r,forest||coast?(rng()>.33?0x737577:0x545858):rng()>.33?0xaf6647:0x9e664e)
      if(r>.76)obstacles.push({x,s,r:r*.85})
    }
    for(let i=0;i<bins.length;i++){
      if(!bins[i].length)continue
      const batch=new T.InstancedMesh(types[i],i<4?leaf:i===4?chips:rockMat,bins[i].length)
      batch.name=labels[i]
      bins[i].forEach(([matrix,color],k)=>{batch.setMatrixAt(k,matrix);batch.setColorAt(k,color)})
      batch.castShadow=i!==0&&i!==4
      batch.receiveShadow=true
      batch.userData.center=start+20
      batch.userData.radius=radii[i]
      scene.add(batch)
    }
  }
}

// Bake the tall checkpoint gates and their chevrons into one indexed mesh.
function markers(scene,contacts){
  const box=new T.BoxGeometry(1,1,1),data=buffer()
  const metal=new T.Color(0x38332e),stripe=new T.Color(0xffb618)
  const pt=new T.Vector3(),matrix=new T.Matrix4(),local=new T.Matrix4()
  function gate(x,s,angle){
    matrix.makeRotationY(-angle).setPosition(x,ground(x,s),-s)
    contacts.stamp(x,s,.41,.64)
    function block(u,y,z,w,h,d,m,tilt=0){
      const offset=data.p.length/3
      local.makeRotationZ(tilt).scale(pt.set(w,h,d)).setPosition(u,y,z).premultiply(matrix)
      for(let i=0;i<box.attributes.position.count;i++){
        pt.fromBufferAttribute(box.attributes.position,i).applyMatrix4(local)
        data.p.push(pt.x,pt.y,pt.z)
        data.c.push(m.r,m.g,m.b)
      }
      for(const i of box.index.array)data.i.push(offset+i)
    }
    block(0,1.54,0,.09,4.1,.09,metal)
    block(0,2.17,0,.62,2.85,.12,stripe)
    block(0,2.19,.01,.63,1.54,.13,metal)
    for(let i=0;i<3;i++)for(const j of [-1,1])block(.113*j,1.78+.377*i,.084,.32,.11,.02,stripe,-j*.71)
  }
  for(const s of trail.km?checkpoints.slice(-1):checkpoints)for(const i of [-1,1]){
    const a=dir(s)
    const width=shelf?2.62:gorge?2.8:4.3
    gate(road(s)+i*width*Math.cos(a),s-i*width*Math.sin(a),a)
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.54})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=vColor.rgb*smoothstep(.34,.78,vColor.r);
    `)
  }
  add(scene,'Trail reflectors',geometry(data),material)
  scene.userData.updateMarkers=edgeFlags(scene,contacts)
  scene.userData.updateMarkers(0,0)
  box.dispose()
}

export function landscape(scene){
  if(stream||coast)scene.userData.cabinSeal=cabinSeal(vehicle)
  scene.fog=new T.FogExp2(0xe3c9b8,.00593)
  const grain=grainTexture(),contacts=contactField(),rockMat=sandstoneMaterial(grain)
  scene.userData.surfaces={grain,contacts,rockMat}
  const obstacles=[]
  sky(scene,grain)
  dirt(scene,grain,contacts)
  if(trail.terrain){
    ridges(scene)
    backcountry(scene,obstacles,contacts)
    if(shelf)firs(scene,obstacles,contacts)
  }else{
    const shoals=cliffs(scene,rockMat,obstacles,contacts)
    scatter(scene,rockMat,obstacles,contacts)
    if(forest){ridges(scene);firs(scene,obstacles,contacts)}
    if(coast)ocean(scene,grain,shoals)
  }
  hazards(scene,obstacles,contacts,stoneGeometry)
  if(stream)watercourse(scene)
  verge(scene)
  recoveryTrees(scene,obstacles,contacts)
  markers(scene,contacts)
  return obstacles
}
