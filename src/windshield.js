import * as T from 'three'
import {random} from './world.js'
import {panes,onGlass,linkage,motor} from './panes.js'

// A single translucent bead, lit along its upper rim, shared by all drops.
function bead(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')
  const gradient=ctx.createRadialGradient(31,29,4,32,32,30)
  gradient.addColorStop(0,'#303c4f18')
  gradient.addColorStop(.7,'#09152348')
  gradient.addColorStop(.88,'#18202e9c')
  gradient.addColorStop(1,'#ffffff00')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,64,64)
  ctx.strokeStyle='#f3f9ffdf'
  ctx.lineWidth=6;ctx.lineCap='round'
  ctx.beginPath();ctx.arc(32,32,21,3.64,4.58);ctx.stroke()
  ctx.strokeStyle='#cce5ffb8'
  ctx.lineWidth=4
  ctx.beginPath();ctx.arc(32,32,24,.62,1.72);ctx.stroke()
  return new T.CanvasTexture(canvas)
}

// Accessory screens attach to the Viper's cage or the ATV's front rack.
function screen(root,g,atv){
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
    bar(0,g.height*.5*side,g.width,atv&&side>0 ? .006 : .023)
    if(atv){
      bar(side*.211,-g.height*.50,.021,.199)
      const bolt=new T.Mesh(new T.CylinderGeometry(.011,.011,.024,8),trim)
      bolt.rotation.x=Math.PI/2
      bolt.position.set(side*.211,-g.height*.37,0)
      frame.add(bolt)
    }
  }
  return pane
}

// Lay the flexible edge along the curved glass. Both arms share the same
// two instance buffers, including the hinge, pressure bridges and rubber.
function mechanism(root,glass,arms){
  const frame=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({
    color:0x292d33,metalness:.68,roughness:.38
  }),64)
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
      bar(frame,point(0,.023,a),point(.16,.035,b,.006),.021,.016)
      bar(frame,point(.16,.035,a,.006),point(mid,.033,b),.010,.009)
      bar(frame,point(mid-.04,.028,a),point(mid+.04,.028,b),.018,.024)
      for(const sign of [-1,1])bar(frame,point(mid,.026,a),point(mid+sign*.25,.016,b),.008,.007)
      for(let i=0;i<12;i++){
        const t=from+(1-from)*i/12,end=from+(1-from)*(i+1)/12
        bar(edge,point(t,.004,a),point(end,.004,b),.0065,.009)
        bar(frame,point(t,.011,a),point(end,.011,b),.009,.006)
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

export function windshield(body,id,map=bead()){
  const g=panes[id],arms=linkage(id),advance=motor()
  const root=new T.Group()
  root.name='Windshield weather'
  body.add(root)
  const extra=id==='viper'||id==='polaris'?screen(root,g,id==='polaris'):null
  const pose=mechanism(root,g,arms)
  const drops=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,map,opacity:.84}),1250)
  drops.name='Water on glass'
  drops.renderOrder=4
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  drops.visible=drops.frustumCulled=false
  root.add(drops)
  const water=[],rnd=random(7753),sprite=new T.Object3D()
  const split=id==='willys'||id==='jay'
  for(const arm of arms)arm.angle=arm.last=arm.park
  pose()
  let stroke=0,carry=0
  function tick(rain,speed,dt,roll){
    const previous=stroke
    stroke=advance(rain,speed,dt)
    for(const arm of arms){
      arm.last=arm.angle
      arm.angle=arm.park+stroke*arm.sweep
    }
    // Arrival is per square metre of glass, independent of the exterior
    // particle count. Substeps prevent gaps when a stroke changes direction.
    carry+=dt*g.width*g.height*rain*(545+Math.abs(speed)*18)
    while(carry>=1){
      carry--
      if(water.length>=drops.instanceMatrix.count)continue
      const x=g.width*(rnd()-.5),s=g.height*rnd()
      if(split&&Math.abs(x)<.018)continue
      const r=.0032+.0096*rnd()**3
      water.push({x,s,r,age:0,life:3.6+rnd()*2.3,drift:(rnd()-.5)*.002})
    }
    let kept=0
    for(const d of water){
      d.age+=dt
      const slip=.003+Math.max(0,d.r-.0058)*16
      d.s+=dt*(slip*(Math.min(1.8,Math.abs(speed)*.074)-1)/g.scale)
      d.x+=dt*(d.drift-slip*Math.sin(roll)+d.x*speed*speed*.000055)
      if(d.s<0||d.s>g.height||Math.abs(d.x)>g.width/2||d.age>d.life)continue
      if(previous!==stroke&&arms.some(arm=>swept(arm,d.x,d.s)))continue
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
    drops.visible=drops.count>0
    if(!drops.visible)return
    drops.material.color.setHex(snow?0xe4f6ff:0xffffff)
    for(let i=0;i<water.length;i++){
      const d=water[i],size=d.r*Math.min(1,(d.life-d.age)*2)
      onGlass(g,d.x,d.s,.001,sprite.position)
      sprite.rotation.set(Math.atan(g.slope+2*g.curve*(sprite.position.y-g.y)),-2*d.x*g.bow/g.scale,0,'YXZ')
      sprite.scale.set(size,size*(1+size*32),1)
      sprite.updateMatrix()
      drops.setMatrixAt(i,sprite.matrix)
    }
    drops.instanceMatrix.needsUpdate=true
  }
  update.state=state
  return update
}
