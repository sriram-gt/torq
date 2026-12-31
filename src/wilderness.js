import * as T from 'three'
import {trail} from './catalog.js'
import {splitLine} from './lines.js'
import {random,noise,road,offset,dir,ground,end,base,clamp} from './sim.js'
import {shelf,gorge,stream,channel,centre,halfWidth,wheelLine} from './expedition.js'

const tau=2*Math.PI,vec=(x,y,z)=>new T.Vector3(x,y,z)
// Erode a block along three joint families. Project each face along its
// dominant axis so vertical faces keep the same texel density as the caps.
function stone(kind){
  const crag=kind===0,cobble=kind===2
  const g=new T.IcosahedronGeometry(1,crag?6:cobble?0:2)
  const p=g.attributes.position,uv=g.attributes.uv,c=[]
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
    const ridge=noise(2.7*u+1.3*w,2.9*v+.4*w)
    const fault=1-clamp(Math.abs(ridge)*6)
    const n=crag?5:2.78
    const r=(Math.abs(u)**n+Math.abs(v)**n+Math.abs(w)**n)**(-1/n)
      *(1+.16*noise(u*2+w,v*2+kind)+.062*ridge-(crag?.108:.045)*fault)
    p.setXYZ(i,(u+.09*v)*r,(v+.08*w-.066*u)*r,w*r)
    const f=(.74+.28*v)*(1-.32*fault)
    c.push(f,f,f)
  }
  g.computeVertexNormals()
  const scale=crag?1.34:cobble?.13:.42
  for(let i=0;i<p.count;i+=3){
    const nx=Math.abs(g.attributes.normal.getX(i)),ny=Math.abs(g.attributes.normal.getY(i))
    const nz=Math.abs(g.attributes.normal.getZ(i))
    for(let k=i;k<i+3;k++){
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k)
      uv.setXY(k,.51+scale*(nx>ny&&nx>nz?z:x),.53+scale*(ny>nx&&ny>nz?z:y))
    }
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  return g
}

// A branching, irregular crown. Twigs and compound leaf sprays face outwards
// from the tips. Understory plants trade the bole for arched radial fronds.
function canopy(kind){
  const tree=kind!=='fern',far=kind==='grove',rng=random(far?398:tree?168:91)
  const p=[],uv=[],c=[],index=[],normals=[]
  function point(pos,u,v,color,n){
    p.push(...pos.toArray());c.push(...color);uv.push(u,v);normals.push(...n.toArray())
    return p.length/3-1
  }
  function branch(a,b,r,R){
    const start=p.length/3,steps=far?4:7
    const axis=b.clone().sub(a).normalize()
    const u=axis.clone().cross(vec(0,0,1)).normalize(),v=axis.clone().cross(u)
    for(let i=0;i<steps;i++){
      const n=u.clone().multiplyScalar(Math.cos(i*tau/steps)).addScaledVector(v,Math.sin(i*tau/steps))
      const k=start+i*2,l=start+((i+1)%steps)*2
      const f=.61+.62*rng()
      for(const [q,d] of [[a,r],[b,R]])point(q.clone().addScaledVector(n,d),.004+.113*(i%4)/3,q===a?.015:.985,[.81*f,.78*f,.69*f],n)
      index.push(k,l,k+1,l,l+1,k+1)
    }
  }
  function spray(root,a,r,length,lift,shade){
    const out=vec(Math.cos(a),0,Math.sin(a)),side=vec(-out.z,0,out.x),k=p.length/3
    const steps=tree?(far?1:2):4
    for(let i=0;i<=steps;i++){
      const t=i/steps
      for(const j of [-1,1]){
        const q=root.clone().addScaledVector(out,t*length).addScaledVector(side,j*r*(.69+.45*t))
        q.y+=t*lift+(tree?.24:1.09)*t*(1-t)+r*.46*j*Math.sin(2*a)
        const n=out.clone().multiplyScalar(.45).addScaledVector(side,j*.43);n.y=.8
        const f=(.46+.92*t)*shade
        if(tree)point(q,j<0?.128:.997,t,[1.57*f,1.79*f,1.24*f],n.normalize())
        else point(q,j<0?.075:.24,.042+.86*t,[1.28*f,1.51*f,.97*f],n.normalize())
      }
      const m=k+i*2
      if(i)index.push(m-2,m,m+1,m-2,m+1,m-1)
    }
  }
  if(tree){
    const trunk=vec(.034,.54,-.014)
    branch(vec(0,-.27,0),trunk,.029,.012)
    const count=far?8:15
    for(let i=0;i<count;i++){
      const a=i*2.4+rng()*.42,t=i/count
      const q=trunk.clone().multiplyScalar(.46+.5*t)
      const r=.26-.16*t+.083*rng()
      const mid=vec(Math.cos(a)*r*.51,.44+t*.35,Math.sin(a)*r*.51)
      const tip=vec(Math.cos(a)*r,.59+t*.34+.1*rng(),Math.sin(a)*r)
      branch(q,mid,.018,.009)
      branch(mid,tip,.009,.003)
      if(!far&&i<6)branch(vec(.014,.11,0),vec(.095*Math.cos(a),-.13,.095*Math.sin(a)),.019,.004)
      for(let j=0;j<(far?4:13);j++){
        const joint=mid.clone().lerp(tip,.14+.86*rng())
        const az=a+j*2.4
        spray(joint,az,.075+.098*rng(),.092+.19*rng(),-.127+rng()*.365,(.48+.65*t)*(.78+.62*rng()))
      }
    }
  }else for(let j=0;j<15;j++){
    spray(vec(0,-.037,0),j*2.4,.087+.055*rng(),.36+.63*rng(),.09+.58*rng(),.78+.42*rng())
  }
  const g=new T.BufferGeometry()
  for(const [name,a,n] of [['position',p,3],['uv',uv,2],['color',c,3],['normal',normals,3]])g.setAttribute(name,new T.Float32BufferAttribute(a,n))
  g.setIndex(index)
  return g
}

export function backcountry(scene,obstacles,contacts){
  const rng=random(trail.seed+102),rand=(a,b)=>a+rng()*(b-a)
  const maps=scene.userData.scans
  const shoals=scene.userData.riverRocks=[]
  const rock=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,map:maps?.rock??null,
    normalMap:maps?.normal??null,normalScale:new T.Vector2(.86,.86)})
  const wet=rock.clone()
  wet.roughness=.33
  wet.color.setRGB(.57,.64,.66)
  const cliff=rock.clone()
  cliff.map=maps?.face??null
  cliff.normalMap=maps?.faceNormal??null
  const foliage=new T.MeshLambertMaterial({vertexColors:true,map:maps?.foliage??null,alphaTest:.295,side:T.DoubleSide})
  const fern=new T.MeshLambertMaterial({vertexColors:true,map:maps?.fern??null,alphaMap:maps?.fernMask??null,alphaTest:.32,side:T.DoubleSide})
  const names=['Jointed outcrop','Talus','Scree','Wet cobbles','Gallery trees','Groves','Understory']
  const geo=[stone(0),stone(1),stone(2)]
  geo.push(geo[1],canopy('tree'),canopy('grove'),canopy('fern'))
  const obj=new T.Object3D(),tint=new T.Color(),length=80
  const ranges=[355,181,59,125,175,315,84]
  for(let start=-160;start<end+240;start+=length){
    const batches=names.map(()=>[])
    function instance(type,x,s,y,w,h,l,angle,tilt=0){
      obj.position.set(x,y,-s)
      obj.rotation.set(rand(-tilt,tilt),angle,rand(-tilt,tilt))
      obj.scale.set(w,h,l)
      obj.updateMatrix()
      const f=rand(.68,1.19)
      if(type===0)tint.setRGB(f*1.29,f*1.54,f*1.65)
      else if(type<4){
        const variety=.45+.43*noise(9*x,8*s)
        tint.setRGB(f*.72*variety,f*.91*variety,f*1.1*variety)
        if(shelf)tint.multiplyScalar(1.44)
        if(gorge)tint.multiplyScalar(1.37)
      }
      else tint.setRGB(f*rand(.62,1.37),f*rand(.74,1.24),f*rand(.72,1.44))
      batches[type].push([obj.matrix.clone(),tint.clone()])
    }
    // Interlocking ledges cut into the uphill shoulder. Bound the downhill
    // face against the surveyed line to maintain clear axle and roof space.
    if(shelf){
      const joints=random(271+start)
      for(let j=0;j<31;j++){
        const s=start+j*length/31
        const radius=1+joints()*1.25
        const a=dir(s),x=road(s)-(radius+2.84+.62*joints())/Math.cos(a)
        const y=ground(x,s)
        const height=2+3.7*noise(.03*x,.063*s)+2*joints()
        if(height<1)continue
        for(let k=0;k<3;k++){
          const u=x+Math.sin(a)*(k-1)*radius*.57
          instance(0,u,s+(k-1)*radius*.68,y+(k-1)*height*.29,
            radius*(.78+.32*joints()),height*(.57+joints()*.27),radius*(.93+.31*joints()),-a+.072*joints(),.059)
        }
        contacts.stamp(x,s,radius*1.76,.92)
        obstacles.push({x,s,r:radius,top:y+1.2*height})
      }
    }
    // Concentrate bedrock on the uphill side and leave gaps to the valley.
    for(let i=0;i<(shelf?34:gorge?27:8);i++){
      const s=start+length*rng(),sign=shelf?-1:rng()<.5?-1:1
      const r=rand(1.1,shelf?4.8:3.25)
      const run=shelf?2.9:gorge?3.75+Math.abs(splitLine(s))*.7:12
      const d=run+r*1.29+rng()**2*(shelf?13:gorge?8:17)
      const x=road(s)+sign*d/Math.cos(dir(s))
      const y=ground(x,s),rise=r*rand(1.12,2.3)
      instance(0,x,s,y-.31*r,r,rise,r*rand(.78,1.19),rand(-.66,.66),.16)
      contacts.stamp(x,s,r*1.5,.82)
      if(d<22)obstacles.push({x,s,r:r*.97,top:y+rise})
    }
    // The largest stones have collision volumes. Small river gravel follows
    // the sampled tyre height and sits partly buried in that same surface.
    for(let i=0;i<(shelf?940:1710);i++){
      const s=start+length*rng(),bed=stream&&rng()<.52
      const x=bed?centre(s)+rand(-1.23,1.23)*halfWidth(s):road(s)+rand(-15,15)
      const u=offset(x,s),d=Math.abs(wheelLine(x,s,u))
      if(shelf&&u>0&&u<2.6+splitLine(s)||stream&&d<2.58&&Math.abs(splitLine(s))>.52)continue
      const y=ground(x,s),depth=stream?Math.max(0,base(s)-y):0
      const radius=d<1.65?rand(.024,.099):d<2.55?rand(.06,.25):.055+(gorge?1.08:1.14)*rng()**5.57
      if(d<1.6&&rng()<.52)continue
      const h=radius*rand(.45,.87)
      if(h<depth*.71)continue
      instance(radius<.177?2:depth>.01?3:1,x,s,y+h*.01,radius,h,radius*rand(.7,1.11),rng()*tau,.24)
      if(depth>.01&&radius>.27)shoals.push({x,s,r:radius})
      if(radius>.16)contacts.stamp(x,s,1.45*radius,.74)
      if(radius>.51&&d>radius+1.48)obstacles.push({x,s,r:radius*.92})
    }
    for(let i=0;i<(shelf?232:gorge?1392:1050);i++){
      const shrub=i<(shelf?232:gorge?753:542),s=start+length*rng()
      const x=road(s)+(rng()<.5?-1:1)*(shrub?1.83+rng()**1.47*12:3.3+rng()**1.3*100)
      const u=offset(x,s),d=Math.abs(wheelLine(x,s,u))
      if(d<(shrub?1.85:gorge?3.65:5.1)||stream&&channel(x,s)<1.21)continue
      if(!gorge&&noise(.053*x,.076*s)<(shrub?-.14:.11))continue
      const y=ground(x,s),h=shrub?rand(.32,gorge?1.61:.93):rand(4.2,gorge?13:11)
      const type=shrub?6:Math.abs(u)<17?4:5
      const w=h*rand(.68,1.24)
      if(shrub&&gorge){
        for(let k=0;k<2;k++){
          const X=x+.67*Math.cos(s+k*3),S=s+.49*Math.sin(x+k*2)
          if(channel(X,S)>1.1&&Math.abs(offset(X,S))>1.74)
            instance(6,X,S,ground(X,S)-.04,w*.67,h*.78,w*.61,tau*rng(),.14)
        }
      }
      instance(type,x,s,y-.032,w,h,w,tau*rng(),shrub?.12:.096)
      if(!shrub){
        contacts.stamp(x,s,w*.34,.75)
        if(Math.abs(u)<36)obstacles.push({x,s,r:w*.046})
      }
    }
    for(let k=0;k<names.length;k++){
      const list=batches[k]
      if(!list.length)continue
      const m=new T.InstancedMesh(geo[k],k===6?fern:k>3?foliage:k===3?wet:k===0?cliff:rock,list.length)
      list.forEach(([matrix,color],j)=>{m.setMatrixAt(j,matrix);m.setColorAt(j,color)})
      m.name=names[k]
      m.userData={center:start+length/2,radius:ranges[k]+length/2}
      m.castShadow=k!==2&&k!==5
      m.receiveShadow=true
      scene.add(m)
    }
  }
}
