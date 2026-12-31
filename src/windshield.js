import * as T from 'three'
import {random} from './world.js'
import {panes,onGlass,linkage,motor} from './panes.js'

// A narrow, broken specular line for exterior views. The driver sees the
// actual scene refracted through the moving film in the composite pass.
function glint(){
  const n=32,p=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=(j*n+i)*4,x=i/16-1,y=j/16-1
    const a=Math.max(0,1-(x+.09*Math.sin(5*y))**2*2.4-y*y)
    p[k]=190;p[k+1]=211;p[k+2]=222;p[k+3]=a*a*151
  }
  const tex=new T.DataTexture(p,n,n)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

// An accessory screen spans the Viper's cage.
function screen(root,g){
  const frame=new T.Group()
  root.add(frame)
  onGlass(g,0,g.height/2,0,frame.position)
  frame.rotation.x=Math.atan(g.slope)
  const trim=new T.MeshStandardMaterial({color:0x171c20,roughness:.51,metalness:.35})
  const pane=new T.Mesh(new T.PlaneGeometry(g.width,g.height),new T.MeshStandardMaterial({
    color:0x93afbb,transparent:true,opacity:.084,metalness:.20,roughness:.09,depthWrite:false,side:T.DoubleSide
  }))
  pane.name='Polycarbonate screen'
  frame.add(pane)
  function bar(x,y,w,h){
    const edge=new T.Mesh(new T.BoxGeometry(w,h,.018),trim)
    edge.position.set(x,y,0)
    frame.add(edge)
  }
  for(const side of [-1,1]){
    bar(g.width*.5*side,0,.016,g.height)
    bar(0,g.height*.5*side,g.width,.023)
  }
  return pane
}

// Lay the flexible edge along the curved glass. Both arms share the same
// two instance buffers, including the hinge, pressure bridges and rubber.
function mechanism(root,glass,arms){
  const frame=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({
    color:0x292d33,metalness:.68,roughness:.38
  }),96)
  const edge=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({
    color:0x0c1014,roughness:.88
  }),40)
  frame.name='Wiper carriers';edge.name='Wiper rubber'
  for(const m of [frame,edge]){
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled=false
    root.add(m)
  }
  const a=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3(1,0,0),vec=new T.Vector3()
  const link=new T.Object3D()
  function bar(mesh,start,end,width,depth){
    vec.subVectors(end,start)
    link.scale.set(vec.length()+.0007,width,depth)
    link.position.lerpVectors(start,end,.5)
    link.quaternion.setFromUnitVectors(axis,vec.normalize())
    link.updateMatrix()
    mesh.setMatrixAt(mesh.count++,link.matrix)
  }
  for(const arm of arms){
    const spindle=new T.Mesh(new T.CylinderGeometry(.013,.017,.036,12),frame.material)
    onGlass(glass,arm.x,arm.s,.011,spindle.position)
    spindle.rotation.x=Math.atan(glass.slope)-Math.PI/2
    root.add(spindle)
  }
  return ()=>{
    frame.count=edge.count=0
    for(const arm of arms){
      const {x,s,dir,vertical,angle,r,from}=arm
      const u=dir*Math.cos(angle),v=vertical*Math.sin(angle)
      function point(t,lift,out,offset=0){
        return onGlass(glass,x+r*t*u-v*offset,s+r*t*v+u*offset,lift,out)
      }
      const mid=(1+from)/2
      const classic=arm.style==='pendulum',beam=arm.style==='beam'
      const knee=(classic?.002:arm.dir*.019)
      const width=classic?.007:arm.style==='hybrid'?.014:.01
      bar(frame,point(0,.023,a),point(.16,.035,b,.006),.021,.016)
      bar(frame,point(.16,.035,a,.006),point(mid*.68,.036,b,knee),width,.009)
      bar(frame,point(mid*.68,.036,a,knee),point(mid,.033,b),width*.87,.008)
      bar(frame,point(mid-.04,.028,a),point(mid+.04,.028,b),.018,.024)
      if(!beam)for(const sign of [-1,1]){
        const saddle=mid+sign*(1-from)*.26
        bar(frame,point(mid,.027,a),point(saddle,.019,b),width*.8,.007)
        if(!classic)for(const d of [-1,1])
          bar(frame,point(saddle,.019,a),point(saddle+d*(1-from)*.147,.011,b),.006,.005)
      }
      for(let i=0;i<12;i++){
        const t=from+(1-from)*i/12,end=from+(1-from)*(i+1)/12
        bar(edge,point(t,.004,a),point(end,.004,b),.0065,.009)
        const arch=t=>.011+(beam?.012:0)*Math.sin(Math.PI*(t-from)/(1-from))
        bar(frame,point(t,arch(t),a),point(end,arch(end),b),beam?.015:.009,beam?.012:.006)
      }
    }
    edge.instanceMatrix.needsUpdate=frame.instanceMatrix.needsUpdate=true
  }
}

export function swept(arm,x,y){
  const dx=(x-arm.x)*arm.dir,dy=(y-arm.s)*arm.vertical
  const rr=dx*dx+dy*dy
  if(rr<(arm.from*arm.r)**2||rr>arm.r**2)return false
  const a=Math.atan2(dy,dx)
  return a>=Math.min(arm.last,arm.angle)-.012&&a<=Math.max(arm.last,arm.angle)+.012
}

export function windshield(body,id,map,refraction=true){
  if(!panes[id])return null
  map??=glint()
  const g=panes[id],arms=linkage(id),advance=motor(id)
  const root=new T.Group()
  root.name='Windshield weather'
  body.add(root)
  const extra=id==='viper'?screen(root,g):null
  const pose=mechanism(root,g,arms)
  const drops=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,map,opacity:.48}),2400)
  drops.name='Water on glass'
  drops.renderOrder=4
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  drops.visible=drops.frustumCulled=false
  root.add(drops)
  const water=[],grid=new Map(),rnd=random(7753+Math.round(g.width*100)),sprite=new T.Object3D()
  const split=id==='willys'||id==='jay'
  for(const arm of arms)arm.angle=arm.last=arm.park
  pose()
  let stroke=0,carry=0
  function tick(rain,speed,dt,roll){
    const previous=stroke
    stroke=advance(rain,speed,dt)
    for(const arm of arms){
      arm.last=arm.angle
      const crank=stroke-arm.phase*stroke*(1-stroke)*(stroke>=previous?1:-1)
      arm.angle=arm.park+crank*arm.sweep
    }
    // Arrival is per square metre of glass, independent of the exterior
    // particle count. Substeps prevent gaps when a stroke changes direction.
    const impact=(g.slope*9.4+Math.abs(speed)+1.9)/g.scale
    carry+=dt*g.width*g.height*rain*(720+impact*156)
    while(carry>=1){
      carry--
      if(water.length>=drops.instanceMatrix.count)continue
      const x=g.width*(rnd()-.5),s=g.height*rnd()
      if(split&&Math.abs(x)<.018)continue
      const r=.00054+.00215*rnd()**2.7
      water.push({x,s,r,age:0,life:2.7+rnd()*2.2,drift:(rnd()-.5)*.013,tail:0,dx:0,ds:0})
    }
    // Pin small drops. Joined drops run downhill, draw a thin wake and
    // eventually blow back up a raked screen. Keep all distances in metres.
    grid.clear()
    let kept=0
    for(const d of water){
      d.age+=dt
      const mobility=Math.max(0,d.r-.00122)*83
      const gravity=-Math.cos(roll)/g.scale
      const wind=.0031*speed*Math.abs(speed)*g.slope/g.scale
      const jitter=.18*Math.sin(97*d.s+271*d.x+d.age*4)
      d.ds+=(mobility*(gravity+wind)-d.ds)*Math.min(1,dt*12)
      d.dx+=(mobility*(jitter-Math.sin(roll)+d.x*speed*speed*.0028)+d.drift*.11-d.dx)*Math.min(1,dt*10)
      d.tail=Math.min(.044,Math.hypot(d.dx,d.ds)*.195)
      d.s+=dt*d.ds;d.x+=dt*d.dx
      if(d.s<0||d.s>g.height||Math.abs(d.x)>g.width*.5||d.age>d.life||split&&Math.abs(d.x)<.014)continue
      if(previous!==stroke&&arms.some(arm=>swept(arm,d.x,d.s)))continue
      const key=Math.floor(d.s*140)*512+Math.floor(d.x*140)
      const q=grid.get(key)
      if(q&&(d.x-q.x)**2+(d.s-q.s)**2<(q.r+d.r)**2){
        q.r=Math.min(.0042,Math.cbrt(q.r**3+d.r**3))
        q.age=Math.min(q.age,d.age)
        continue
      }
      grid.set(key,d)
      water[kept++]=d
    }
    water.length=kept
  }
  const state={stroke:0,drops:0}
  function update(rain,speed,dt,snow=0,roll=0,inside=false){
    if(extra)extra.visible=!inside
    const precipitation=Math.max(rain,snow)
    if(!precipitation&&!stroke&&!water.length)return
    const steps=Math.ceil(dt*60)
    for(let i=0;i<steps;i++)tick(precipitation,speed,dt/steps,roll)
    if(stroke!==state.stroke)pose()
    state.stroke=stroke
    state.drops=drops.count=water.length
    drops.visible=drops.count>0&&(!inside||!refraction)
    if(!drops.visible)return
    drops.material.color.setHex(snow?0xe4f6ff:0xffffff)
    for(let i=0;i<water.length;i++){
      const d=water[i],size=d.r*Math.min(1,(d.life-d.age)*2)
      onGlass(g,d.x,d.s,.001,sprite.position)
      sprite.rotation.set(Math.atan(g.slope+2*g.curve*(sprite.position.y-g.y)),-2*d.x*g.bow/g.scale,0,'YXZ')
      sprite.scale.set(size*2.1,size*2.8+d.tail*.62,1)
      sprite.updateMatrix()
      drops.setMatrixAt(i,sprite.matrix)
    }
    drops.instanceMatrix.needsUpdate=true
  }
  update.film={body,g,water,arms}
  update.state=state
  return update
}
