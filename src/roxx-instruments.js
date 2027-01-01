import * as T from 'three'
import {clamp,road,checkpoints} from './world.js'
import {trail} from './catalog.js'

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

function gauge(g,x,value,max,steps,label){
  const y=200,start=.77*Math.PI,sweep=1.46*Math.PI
  const angle=start+sweep*clamp(value/max)
  const glow=g.createRadialGradient(x,y,16,x,y,160)
  glow.addColorStop(0,'#075399')
  glow.addColorStop(.6,'#062450')
  glow.addColorStop(1,'#020616')
  g.beginPath();g.arc(x,y,158,0,2*Math.PI);g.fillStyle=glow;g.fill()
  arc(g,x,y,157,start,start+sweep,'#33608d',10)
  arc(g,x,y,157,start,angle,teal,10)
  arc(g,x,y,149,start,start+sweep,white,2)
  const redline=max===6
  if(redline)arc(g,x,y,154,start+sweep*.75,start+sweep,'#f34333',6)
  for(let i=0;i<=steps*5;i++){
    const f=i/(steps*5),a=start+sweep*f,c=Math.cos(a),s=Math.sin(a)
    const major=i%5===0,ink=redline&&f>=.75?'#ff5146':major?white:ice,r=major?124:134
    g.beginPath();g.moveTo(x+144*c,y+144*s);g.lineTo(x+r*c,y+r*s)
    g.strokeStyle=ink;g.lineWidth=major?5:2;g.stroke()
    if(major)text(g,Math.round(f*max),x+103*c,y+103*s,23,ink)
  }
  text(g,redline?value.toFixed(1):Math.round(value),x,y,redline?49:54)
  text(g,label,x,y+52,20,ice,500)
  g.save();g.translate(x,y);g.rotate(angle)
  g.beginPath();g.moveTo(148,0);g.lineTo(70,8);g.lineTo(70,-8);g.closePath()
  g.fillStyle='#ff6e35';g.fill();g.restore()
}
function cluster(g,c,night,handbrake){
  const speed=Math.hypot(c.speed,c.slide)*3.6
  const gear=c.gear<0?'R':c.gear?'D'+c.gear:'N'
  field(g,960,384)
  gauge(g,186,c.rpm/1000,6,6,'×1000 rpm')
  gauge(g,774,speed,200,10,'km/h')
  text(g,gear+'   '+c.range,480,48,36,ice)
  text(g,Math.round(speed),480,166,122)
  text(g,'km/h',480,247,31,white,500)
  g.fillStyle='#244168';g.fillRect(390,283,180,2)
  text(g,c.line?'WINCH':c.locked?'LOCKED':c.lowRange?'LOW RANGE':'THAR  ROXX',480,326,27,c.line||c.locked||c.lowRange?gold:ice)
  if(handbrake){
    arc(g,358,274,19,0,Math.PI*2,'#ff4538',4)
    text(g,'P',358,275,27,'#ff4538')
  }
  if(night>.45){
    arc(g,606,276,16,-Math.PI/2,Math.PI/2,'#52e593',4)
    g.fillStyle='#52e593';g.fillRect(602,260,4,32)
    for(let k=-1;k<=1;k++){
      g.beginPath();g.moveTo(597,276+9*k);g.lineTo(577,283+9*k);g.stroke()
    }
  }
  if(c.hazardLit)for(const side of [-1,1]){
    g.save();g.translate(480+side*131,49);g.scale(side,1)
    g.beginPath();g.moveTo(20,0);g.lineTo(-2,-18);g.lineTo(-2,-8);g.lineTo(-20,-8)
    g.lineTo(-20,8);g.lineTo(-2,8);g.lineTo(-2,18);g.closePath()
    g.fillStyle='#62ff88';g.fill();g.restore()
  }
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
  let clusterTime=-Infinity,screenTime=-Infinity,flash=false,brake=false
  function dim(display,night){
    if(!night)return
    const g=display.ctx
    g.fillStyle='rgba(0,6,17,'+(.19*night)+')'
    g.fillRect(0,0,960,432)
  }
  return {
    dash:dash.material,centre:centre.material,
    update(c,inside,now,night,handbrake){
      if(now-clusterTime>=(inside?33:350)||flash!==!!c.hazardLit||brake!==handbrake){
        flash=!!c.hazardLit
        brake=handbrake
        cluster(dash.ctx,c,night,handbrake)
        dim(dash,night)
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
