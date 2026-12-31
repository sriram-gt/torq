import * as T from 'three'
import {random} from './world.js'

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

// Glazing dimensions and rakes match the Blender bodies.
// Drops live in pane coordinates so the blade can physically clear its arc.
export function windshield(body,id){
  const pickup=id==='gannet',thar=id==='thar'
  const pane=new T.Group()
  pane.name='Windshield weather'
  pane.rotation.x=(thar?10:pickup?29:25)*Math.PI/180
  pane.position.set(0,thar?1.968:pickup?1.83:1.858,thar?-.772:pickup?-1.006:-.959)
  pane.translateZ(thar?-.029:pickup?-.031:-.016)
  body.add(pane)
  const width=thar?1.65:pickup?1.85:1.75,height=thar?.545:pickup?.70:.59,radius=height*.96
  const park=thar ? .244 : .105, sweep=thar ? .739 : .81
  const pivots=thar?[-.681,.126]:pickup?[-.73,.115]:[-.665,.12]
  const metal=new T.MeshStandardMaterial({color:0x242933,metalness:.65,roughness:.36})
  const rubber=new T.MeshStandardMaterial({color:0x10141b,roughness:.8})
  const arms=pivots.map(x=>{
    const pivot=new T.Group()
    pane.add(pivot);pivot.position.set(x,-height/2+.029,0)
    pivot.rotation.z=park
    function part(material,x,y,z,length,h,d,angle=0){
      const m=new T.Mesh(new T.BoxGeometry(length,h,d),material)
      m.position.set(x,y,z);m.rotation.z=angle
      pivot.add(m)
    }
    part(metal,0,0,-.014,.045,.031,.029)
    part(metal,.307*radius,-.016,-.023,.62*radius,.012,.009,-.085)
    part(metal,.61*radius,-.013,-.018,.014,.046,.015)
    part(rubber,.59*radius,0,-.005,.82*radius,.012,.01)
    part(metal,.59*radius,0,-.014,.69*radius,.008,.007)
    return pivot
  })
  const drops=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:bead(),opacity:.84}),1100)
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  drops.visible=drops.frustumCulled=false
  pane.add(drops)
  const water=[],rnd=random(7753),matrix=new T.Matrix4(),tau=2*Math.PI
  let cycle=0,prev=park
  return (rain,speed,dt)=>{
    if(!rain&&!cycle&&!water.length)return
    if(rain>.12||cycle){
      cycle+=dt*(.52+.44*rain)*tau
      if(cycle>=tau)cycle=rain>.12?cycle-tau:0
    }
    const angle=park+sweep*(1-Math.cos(cycle))
    for(const pivot of arms)pivot.rotation.z=angle
    for(let i=Math.floor(dt*rain*(440+Math.abs(speed)*9)+rnd());i>0&&water.length<1100;i--){
      water.push({x:width*(rnd()-.5),y:height*(rnd()-.5),r:.0035+.009*rnd()**3,age:0})
    }
    let kept=0
    for(const d of water){
      d.age+=dt
      d.y-=dt*(.004+Math.max(0,d.r-.006)*14)
      if(d.y< -height/2||d.age>3.6)continue
      let cleared=false
      for(const x of pivots){
        const dx=d.x-x,dy=d.y+height/2-.029
        const a=Math.atan2(dy,dx),r=Math.hypot(dx,dy)
        if(r>.18*radius&&r<radius&&a>=Math.min(prev,angle)-.018&&a<=Math.max(prev,angle)+.018)cleared=true
      }
      if(cleared)continue
      water[kept]=d
      const size=d.r*Math.min(1,(3.6-d.age)*2)
      drops.setMatrixAt(kept++,matrix.makeScale(size,size*(1+size*31),1).setPosition(d.x,d.y,0))
    }
    prev=angle
    drops.count=water.length=kept
    drops.visible=kept>0
    drops.instanceMatrix.needsUpdate=true
  }
}
