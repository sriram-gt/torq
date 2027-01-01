import * as T from 'three'
import {centre,halfWidth,gorge,current,travelTime} from './expedition.js'
import {clamp,base,random,smooth} from './world.js'
import {ground} from './surfaces.js'

// Scrolling fine capillary normals, integrated from periodic height bands.
// Low-frequency waves and bow pressure are displaced on the actual mesh.
function riffles(){
  const n=256,bytes=new Uint8Array(n*n*4),rng=random(374)
  const bands=Array.from({length:29},(_,i)=>[
    Math.round((rng()-.5)*(6+i)),Math.round((.31+rng())*(5+i)),rng()*Math.PI*2,
    .069/(1+i*.082)
  ])
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let a=0,b=0
    for(const [u,v,phase,weight] of bands){
      const k=weight*Math.cos((x*u+y*v)*Math.PI*2/n+phase)
      a+=k*u/v;b+=k
    }
    const f=127/Math.hypot(a,1,b),i=(y*n+x)*4
    bytes[i]=128+a*f;bytes[i+1]=128+b*f;bytes[i+2]=128+f;bytes[i+3]=255
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=map.needsUpdate=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  return map
}

// One pool of short ballistic arcs for all four tyres. No spawning if a
// wheel is on dry land, drooping clear of the surface or barely moving.
function spray(scene){
  const seal=scene.userData.cabinSeal
  const count=650,random01=random(110)
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({
    color:0xc9e4e8,transparent:true,opacity:.8,roughness:.17,depthWrite:false
  }),count)
  mesh.name='Ford spray'
  mesh.frustumCulled=false
  mesh.count=0
  mesh.renderOrder=3
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const drops=Array.from({length:count},()=>({active:false}))
  const obj=new T.Object3D(),carry=[0,0,0,0]
  let i=0
  return (dt,sources,reset)=>{
    if(reset){
      for(const p of drops)p.active=false
      carry.fill(0)
    }
    for(const w of sources){
      if(!w.force)continue
      const a=w.angle,sn=Math.sin(a),cs=Math.cos(a)
      carry[w.id]+=dt*292*w.force
      while(carry[w.id]>=1){
        carry[w.id]--
        const p=drops[i++%count],side=(random01()<.18?-1:1)*w.sign
        const launch=(.23+random01()**2)*w.force
        const lateral=side*(.6+random01()*2.3)*launch
        const push=w.speed*(random01()-.5)*.96
        p.active=true
        p.x=w.x+cs*side*.17+sn*(random01()-.5)*.48
        p.s=w.s-sn*side*.17+cs*(random01()-.5)*.48
        p.y=base(p.s)+.01
        p.vx=cs*lateral+sn*push;p.vs=cs*push-sn*lateral
        p.vy=.61+3.9*launch
        p.r=.006+.024*random01()**2
      }
    }
    mesh.count=0
    for(const p of drops){
      if(!p.active)continue
      p.x+=dt*p.vx;p.s+=dt*p.vs
      p.y+=dt*(p.vy-4.905*dt);p.vy-=dt*9.81
      if(p.y<base(p.s)||p.vy< -6){p.active=false;continue}
      const height=p.r*(1+.45*Math.abs(p.vy))
      if(seal&&seal.clearance(p)<height){p.active=false;continue}
      obj.position.set(p.x,p.y,-p.s)
      obj.scale.set(p.r,height,p.r)
      obj.rotation.z=-Math.atan2(p.vx,p.vy)
      obj.updateMatrix()
      mesh.setMatrixAt(mesh.count++,obj.matrix)
    }
    mesh.visible=mesh.count>0
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
  }
}

const span=16,rows=80,cols=gorge?36:68
function section(start,rocks){
  const g=new T.BufferGeometry()
  const count=(rows+1)*(cols+1),drift=new Float32Array(rows+1)
  const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const color=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2)
  const depth=new Float32Array(count),turbulence=new Float32Array(count),levels=new Float32Array(rows+1)
  const faces=[]
  for(let j=0;j<=rows;j++){
    const s=start+j*span/rows,mid=centre(s),width=halfWidth(s)*1.16
    levels[j]=base(s)
    drift[j]=current(s)
    for(let k=0;k<=cols;k++){
      const i=j*(cols+1)+k,u=(2*k/cols-1)*width,x=mid+u
      pos.setXYZ(i,x,levels[j],-s)
      uv.setXY(i,u*.44,travelTime(s)*.34)
      depth[i]=levels[j]-ground(x,s)
      turbulence[i]=.14+.24*(1-smooth(.04,.23,depth[i]))
      if(j&&k)faces.push(i-cols-2,i-cols-1,i,i-cols-2,i,i-1)
    }
  }
  // Water parts on the upstream lip, then foams in a longer lee downstream.
  for(const rock of rocks){
    if(rock.s<start-3||rock.s>start+span+3)continue
    const r=rock.r
    const first=Math.max(0,Math.floor((rock.s-r*3-start)*rows/span))
    const last=Math.min(rows,Math.ceil((rock.s+r*1.5-start)*rows/span))
    for(let j=first;j<=last;j++){
      for(let k=0;k<=cols;k++){
        const i=j*(cols+1)+k,ds=-pos.getZ(i)-rock.s
        const d=Math.hypot(pos.getX(i)-rock.x,ds*(ds<0?.46:1))
        turbulence[i]=Math.max(turbulence[i],1-smooth(.52*r,1.16*r+.12,d))
      }
    }
  }
  g.setIndex(faces)
  g.setAttribute('position',pos);g.setAttribute('color',color);g.setAttribute('uv',uv)
  function animate(t,station,wheels,rain){
    for(let j=0;j<=rows;j++){
      const s=start+j*span/rows
      const fade=1-smooth(16,32,Math.abs(s-station))
      // Vary whitewater and wave height with the local current.
      const energy=drift[j]
      const near=wheels.length&&Math.abs(s-station)<7
      for(let k=0;k<=cols;k++){
        const i=j*(cols+1)+k,x=pos.getX(i),churn=turbulence[i]
        const a=Math.sin(2.76*x+5.43*s+t*3.8+1.48*energy*Math.sin(1.6*t+.23*s))
        const b=Math.cos(6.78*x-9.7*s-t*6.91+1.7*a)
        const wave=a*.72+b*.48
        let wake=0
        if(near)for(const w of wheels){
          if(!w.force)continue
          const dx=x-w.x,ds=s-w.s
          const back=-(ds*w.cs+dx*w.sn)*Math.sign(w.speed)
          const side=Math.abs(dx*w.cs-ds*w.sn)
          if(back<-.56||back>3.8||side>2.3)continue
          const d=side-.29-.46*Math.max(0,back)
          wake+=w.force*Math.exp(-7*d*d-Math.max(0,back)*.84+Math.min(0,back)*5)
        }
        const froth=clamp(churn*(.64+.37*energy)*(.74+.64*b+.26*a)*fade+.97*wake)
        const foam=smooth(.49,1,froth)*(.78+.22*Math.sin(42*x+31*s+5*a))
        const h=fade*wave*(.008+.007*energy+.032*churn+.01*rain)+wake*(.146+.05*b)
        pos.setY(i,levels[j]+h)
        // Depth is the actual bed elevation below the mean surface. Estimate
        // extinction through that column, preserving visible gravel in shallows.
        const absorb=1-Math.exp(-Math.max(0,depth[i]+h)*2.3)
        const alpha=clamp(.27+.58*absorb+.57*foam)*smooth(-.026,.037,depth[i]+h)
        const white=.51*foam
        color.setXYZW(i,.053+white,.129+.034*wave+white,.132+.043*wave+white,alpha)
      }
    }
    pos.needsUpdate=color.needsUpdate=true
    g.computeVertexNormals()
  }
  animate(0,Infinity,[],0)
  return {g,animate}
}

export function watercourse(scene){
  const normalMap=riffles(),sprayUpdate=spray(scene),rocks=scene.userData.riverRocks??[]
  const material=new T.MeshStandardMaterial({
    vertexColors:true,transparent:true,depthWrite:false,normalMap,normalScale:new T.Vector2(.71,.78),
    metalness:.24,roughness:.137,envMapIntensity:1.29
  })
  scene.userData.cabinSeal?.clipWater(material)
  // Keep the material selected by the renderer on every streamed tile.
  scene.userData.riverMaterial=material
  const tiles=new Map(),sources=Array.from({length:4},(_,id)=>({id,sign:id%2?1:-1}))
  let time=0,previousContacts
  scene.userData.updateRiver=(car,dt)=>{
    time+=dt
    normalMap.offset.y=(normalMap.offset.y+dt*.34)%1
    const a=Math.sin(car.angle),b=Math.cos(car.angle)
    for(const w of sources){
      const tyre=car.contacts[w.id]
      w.x=car.x+tyre.right*b+tyre.forward*a
      w.s=car.s+tyre.forward*b-tyre.right*a
      w.angle=car.angle+tyre.steer;w.speed=car.speed
      w.sn=Math.sin(w.angle);w.cs=Math.cos(w.angle)
      w.force=tyre.grounded?clamp(tyre.depth*6)*clamp((Math.abs(car.speed)-.32+tyre.slip)*.128):0
    }
    sprayUpdate(dt,sources,previousContacts!==car.contacts)
    previousContacts=car.contacts
    const station=car.s,first=Math.floor(station/span)
    for(const [i,tile] of tiles)if(Math.abs(first-i)>12){
      scene.remove(tile.mesh);tile.g.dispose();tiles.delete(i)
    }
    for(let i=first-12;i<=first+12;i++){
      let tile=tiles.get(i)
      if(!tile){
        tile=section(i*span,rocks)
        const mesh=tile.mesh=new T.Mesh(tile.g,scene.userData.riverMaterial)
        mesh.name='Mountain stream'
        mesh.receiveShadow=true
        mesh.renderOrder=1
        scene.add(mesh)
        tiles.set(i,tile)
      }
      const near=Math.abs((i+.5)*span-station)<32+span*.5
      if(near||tile.near)tile.animate(time,station,sources,car.weather.rain)
      tile.near=near
    }
  }
}
