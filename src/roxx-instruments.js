import * as T from 'three'
import {clamp,road,checkpoints} from './world.js'
import {trail} from './catalog.js'
import {digitalMahindra} from './mahindra-meters.js'
import {MeterState,meterReading} from './meter-state.js'

const ice='#9ce5ff',white='#f5f9ff',teal='#5bd7ff',gold='#ffb450'
const degree=180/Math.PI
const whole=n=>String(Math.round(n)).padStart(2,'0')

function display(name,w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const material=new T.MeshBasicMaterial({map,fog:false})
  material.name=name
  return {ctx,map,material}
}
function text(g,value,x,y,size,color=white,weight=600,align='center'){
  g.font=weight+' '+size+'px "Bahnschrift", "Segoe UI", sans-serif'
  g.textAlign=align
  g.textBaseline='middle'
  g.fillStyle=color
  g.fillText(value,x,y)
}
function arc(g,x,y,r,a,b,color,width){
  g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function field(g,w,h){
  const gradient=g.createLinearGradient(0,0,0,h)
  gradient.addColorStop(0,'#101728')
  gradient.addColorStop(.47,'#0c2550')
  gradient.addColorStop(1,'#030813')
  g.fillStyle=gradient
  g.fillRect(0,0,w,h)
}


// The compass points to the next checkpoint. It never draws an ideal line.
function terrain(g,c){
  const target=checkpoints[Math.min(c.gate,checkpoints.length-1)]
  const dx=road(target)-c.x,ds=target-c.s,bearing=Math.atan2(dx,ds)
  const depth=Math.max(...c.contacts.map(w=>w.depth))
  field(g,960,432)
  g.fillStyle='#122342';g.fillRect(0,0,960,74)
  text(g,trail.name.toUpperCase(),34,42,35,white,600,'left')
  text(g,whole(c.time/60|0)+' : '+whole(Math.floor(c.time)%60),924,42,33,white,500,'right')
  g.fillStyle=teal;g.fillRect(34,73,162,4)
  g.save();g.translate(179,250);g.rotate(-c.angle)
  arc(g,0,0,134,0,Math.PI*2,'#577da5',3)
  for(let i=0;i<60;i++){
    g.fillStyle=i%5?'#4873ab':ice
    g.fillRect(-2,-134,4,i%5?7:15)
    if(i%15===0)text(g,'NESW'[i/15],0,-99,23,white)
    g.rotate(Math.PI/30)
  }
  g.rotate(bearing)
  g.beginPath();g.moveTo(0,-81);g.lineTo(41,50);g.lineTo(0,30);g.lineTo(-41,50)
  g.fillStyle=teal;g.fill();g.restore()
  const heading=String((Math.round(c.angle*degree)+360)%360).padStart(3,'0')
  text(g,heading+'°',179,334,25,white)
  text(g,'CHECKPOINT   '+Math.min(c.gate+1,checkpoints.length)+' / '+checkpoints.length,355,145,32,ice,600,'left')
  text(g,c.finished?'FINISH':Math.round(Math.hypot(dx,ds))+' m',355,232,73,white,600,'left')
  const condition=depth>.01?'FORD  '+Math.round(100*depth)+' cm':c.weather?.rain>.02?'RAIN':c.range+'    '+(c.locked?'LOCKED':'OPEN')
  text(g,condition,355,344,34,gold,600,'left')
  g.fillStyle='#274467';g.fillRect(671,111,2,280)
  for(const [label,value,y] of [['PITCH',c.pitch,122],['ROLL',c.roll,274]]){
    const ink=Math.abs(value)>.4?gold:teal
    text(g,label,815,y,27,ice,500)
    text(g,Math.round(value*degree)+'°',815,y+46,52)
    // The level mark stays horizontal while the chassis line tilts.
    g.save();g.translate(815,y+94)
    g.fillStyle='#5886a8'
    for(let i=-4;i<=4;i++)g.fillRect(i*24-2,-4,4,i%2?8:12)
    g.rotate(-value)
    g.fillStyle=ink;g.fillRect(-64,-3,128,6)
    g.fillRect(-4,-12,8,12)
    g.restore()
  }
}

export function roxxInstruments(){
  const dash=display('ROXX · Driver display',960,384)
  const centre=display('ROXX · Terrain monitor',960,432)
  let clusterTime=-Infinity,screenTime=-Infinity,flash=false,brake=false,revision,active,fallback
  function dim(display,night){
    if(!night)return
    const g=display.ctx
    g.fillStyle='rgba(0,6,17,'+(.19*night)+')'
    g.fillRect(0,0,960,432)
  }
  return {
    dash:dash.material,centre:centre.material,
    update(c,inside,now,night,handbrake){
      const state=c.meters||(fallback??=new MeterState('roxx'))
      if(now-clusterTime>=(inside?33:350)||flash!==!!c.hazardLit||brake!==handbrake||revision!==state.revision||active!==inside){
        revision=state.revision;active=inside
        flash=!!c.hazardLit
        brake=handbrake
        digitalMahindra(dash.ctx,c,meterReading(c,state,night,handbrake))
        dash.map.needsUpdate=true
        clusterTime=now
      }
      if(now-screenTime>=(inside?80:500)){
        terrain(centre.ctx,c)
        dim(centre,night)
        centre.map.needsUpdate=true
        screenTime=now
      }
    }
  }
}
