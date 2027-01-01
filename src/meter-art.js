import {checkpoints,road} from './world.js'
import {winter} from './catalog.js'
import {layouts} from './meter-state.js'

export const pale='#ecf1fb',muted='#b1c0d6',amber='#ffaf34',green='#60ed98',red='#ff4035'
export const tau=2*Math.PI
export const limit=x=>Math.min(1,Math.max(0,x))
export function text(g,s,x,y,size,ink=pale,weight=500,align='center',max=900){
  g.font=weight+' '+size+'px "Bahnschrift", "Segoe UI", Arial, sans-serif'
  g.textAlign=align;g.textBaseline='middle';g.fillStyle=ink
  g.fillText(s,x,y,max)
}
export function arc(g,x,y,r,a,b,color,width=2){
  g.strokeStyle=color;g.lineWidth=width
  g.beginPath();g.arc(x,y,r,a,b,b<a);g.stroke()
}
export function disk(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill()
}
export function line(g,x,y,u,v,color,width=2){
  g.strokeStyle=color;g.lineWidth=width
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
export function poly(g,xy,color){
  g.fillStyle=color;g.beginPath();g.moveTo(xy[0],xy[1])
  for(let i=2;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1])
  g.closePath();g.fill()
}
export function gradient(g,x,y,u,v,...colors){
  const fill=g.createLinearGradient(x,y,u,v)
  colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c))
  return fill
}
export function glow(g,x,y,r,inner,outer){
  const fill=g.createRadialGradient(x,y,0,x,y,r)
  fill.addColorStop(0,inner);fill.addColorStop(1,outer)
  return fill
}
export function field(g,w,h,...colors){
  g.fillStyle=gradient(g,0,0,0,h,...colors);g.fillRect(0,0,w,h)
}
export function dim(g,d,w,h){
  g.fillStyle='rgba(0,3,9,'+(1-d.state.brightness*(1-.27*d.night))+')'
  g.fillRect(0,0,w,h)
}
export function time(){
  const date=new Date()
  return date.getHours()+':'+String(date.getMinutes()).padStart(2,'0')
}
export function temperature(c){
  return (winter?-7:29)-Math.round((c.weather?.rain||0)*4)+'°C'
}
export function icon(g,type,x,y,scale=1,ink=pale){
  g.save();g.translate(x,y);g.scale(scale,scale)
  g.strokeStyle=g.fillStyle=ink;g.lineWidth=2.4
  if(type==='fuel'){
    g.fillRect(-10,-10,13,21);g.fillRect(-12,10,17,2)
    g.fillStyle='#030612';g.fillRect(-8,-8,9,7)
    g.beginPath();g.moveTo(3,0);g.lineTo(6,0);g.lineTo(6,8)
    g.arc(9,8,3,Math.PI,0,true);g.lineTo(12,-4);g.lineTo(7,-10);g.stroke()
  }else if(type==='temp'){
    disk(g,-2,3,4,ink);line(g,-2,3,-2,-12,ink,4)
    for(let i=0;i<3;i++)line(g,-2,-11+4*i,4,-11+4*i,ink)
    for(let i=-1;i<=1;i++)arc(g,i*8,8,4,0,Math.PI,ink)
  }else if(type==='brake'){
    arc(g,0,0,10,0,tau,ink);arc(g,0,0,14,-.85,.85,ink)
    arc(g,0,0,14,Math.PI-.85,Math.PI+.85,ink);text(g,'P',0,1,15,ink,700)
  }else if(type==='light'){
    arc(g,1,0,9,-Math.PI/2,Math.PI/2,ink)
    line(g,1,-9,1,9,ink)
    for(let i=-1;i<=1;i++)line(g,-3,i*5,-13,i*5+4,ink)
  }else if(type==='lock'){
    for(const s of [-1,1]){
      line(g,-9,8*s,9,8*s,ink)
      for(const side of [-1,1])g.fillRect(9*side-2,8*s-4,4,8)
      line(g,0,8*s,0,4*s,ink);line(g,-4,4*s,4,-4*s,ink)
    }
  }else if(type==='car'){
    poly(g,[-13,8,-13,-1,-10,-2,-6,-9,6,-9,10,-2,13,-1,13,8],ink)
    g.fillRect(-12,8,4,3);g.fillRect(8,8,4,3)
    g.fillStyle='#0c1324';g.fillRect(-7,-6,14,4)
    for(const x of [-10,6])g.fillRect(x,2,4,3)
  }else if(type==='speed'){
    arc(g,0,3,11,2.6,6.82,ink);line(g,0,3,7,-4,ink,3)
    disk(g,0,3,2.5,ink)
  }else if(type==='slip'){
    icon(g,'car',0,-5,.82,ink)
    for(const x of [-7,6]){
      g.beginPath();g.moveTo(x,3);g.bezierCurveTo(x-8,7,x+8,8,x,13);g.stroke()
    }
  }else if(type==='settings'){
    arc(g,0,0,8,0,tau,ink,4)
    for(let i=0;i<8;i++){g.rotate(Math.PI/4);g.fillRect(-2,7,4,5)}
  }else if(type==='info'){
    arc(g,0,0,11,0,tau,ink);text(g,'i',0,1,19,ink,700)
  }else if(type==='nav'){
    poly(g,[0,-12,10,10,0,5,-10,10],ink)
  }else if(type==='arrow'){
    poly(g,[-13,-4,1,-4,1,-10,13,0,1,10,1,4,-13,4],ink)
  }
  g.restore()
}

export function indicators(g,d,x,y,space,size){
  const active=[]
  if(d.brake)active.push(['brake',red])
  if(d.night>.45)active.push(['light',green])
  if(d.locked)active.push(['lock',amber])
  if(d.slip)active.push(['slip',amber])
  if(d.fuel<.12)active.push(['fuel',amber])
  const n=active.length
  const gap=Math.min(space/(n+1),size*37)
  for(let i=0;i<n;i++)icon(g,active[i][0],x+(i-(n-1)/2)*gap,y,size,active[i][1])
}
export function arrows(g,d,x,y,sep,k){
  if(!d.flash)return
  for(const s of [-1,1]){
    g.save();g.translate(x+s*sep,y);g.scale(s,1)
    icon(g,'arrow',0,0,k,green);g.restore()
  }
}

const pad=n=>String(n).padStart(2,'0')
const duration=t=>Math.floor(t/3600)+':'+pad(Math.floor(t/60)%60)+':'+pad(Math.floor(t)%60)
const degrees=r=>Math.round(r*180/Math.PI)+'°'
export function economy(t){return t.litres>.002&&t.km>.01?(t.km/t.litres).toFixed(1):'—'}

// Draw the power path from the actual transfer case, steering and axle locks.
export function drivetrain(g,d){
  for(const side of [-1,1]){
    const driven=side>0||d.range!=='2H',ink=driven?amber:'#66788f'
    line(g,-46,side*37,46,side*37,ink,5)
    line(g,0,0,0,side*37,ink,5)
    disk(g,0,side*37,10,ink)
    if(driven&&d.locked){
      line(g,-6,side*37-6,6,side*37+6,'#14171b',3)
      line(g,-6,side*37+6,6,side*37-6,'#14171b',3)
    }
    for(const x of [-50,50]){
      g.save();g.translate(x,side*37)
      if(side<0)g.rotate(d.steer)
      g.fillStyle='#424852';g.fillRect(-10,-18,20,36)
      for(let y=-16;y<18;y+=6)line(g,-9,y,9,y,driven?pale:muted,3)
      g.restore()
    }
  }
}

// All menu pages draw into a common 300 × 180 design area. Keep the
// information legible inside the narrower Toyota portrait displays.
export function page(g,c,d,x,y,w,h,ink=pale){
  const state=d.state,t=state.trip,type=state.page
  g.save();g.translate(x,y);g.scale(w/300,h/180)
  const compact=w/h<1.1
  const label=(s,y,size=24,color=ink)=>text(g,s,150,y,size,color,500,'center',287)
  if(t){
    label('Trip '+type.toUpperCase(),16,26)
    const avg=t.seconds>0?Math.round(t.km*3600/t.seconds):0
    const values=[['Distance',t.km.toFixed(1)+' km'],['Time',duration(t.seconds)],['Avg. Speed',avg+' km/h']]
    for(const [i,[name,value]] of values.entries()){
      const v=50+i*39
      text(g,compact?['Trip','Time','AVG'][i]:name,5,v,compact?25:21,muted,400,'left',117)
      text(g,value,296,v,compact?30:25,pale,500,'right',173)
    }
    label('Hold OK to reset',166,compact?22:18,muted)
  }else if(type==='speed'){
    const miles=state.imperial
    label(Math.round(d.speed*(miles?.621371:1)),77,compact?110:97,pale)
    label(miles?'MPH':'km/h',144,compact?32:26,pale)
  }else if(type==='clock'){
    const date=new Date()
    label(time(),74,66,pale)
    label(date.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}),139,25)
  }else if(type==='drive'){
    g.save();g.translate(150,63);drivetrain(g,d);g.restore()
    label(d.range+'   '+(d.locked?'Locked':'Open'),145,27)
  }else if(type==='tilt'){
    for(const [i,v] of [d.pitch,d.roll].entries()){
      const x=76+i*148
      text(g,i?'Roll':'Pitch',x,20,25,ink)
      arc(g,x,100,56,3.32,6.1,muted,2)
      g.save();g.translate(x,99);g.rotate(-v)
      line(g,-52,0,52,0,Math.abs(v)>.4?amber:pale,6)
      icon(g,'car',0,-23,1.8,pale);g.restore()
      text(g,degrees(v),x,149,31)
    }
  }else if(type==='fuel'){
    label('Range',22);label(Math.round(state.remaining*(Number(economy(state.a))||9.4))+' km',87,48,pale)
    label('Fuel   '+Math.round(d.fuel*100)+'%',148)
  }else if(type==='economy'){
    label('Average A',21)
    label(economy(state.a)+' km/L',76,36,pale)
    label(state.rate.toFixed(1)+' L/h',130,24)
    line(g,20,161,280,161,'#25344b',7)
    line(g,20,161,20+260*limit(state.rate/20),161,ink,7)
  }else if(type==='temperature'){
    label('Coolant',22)
    icon(g,'temp',150,75,1.8,ink)
    label(Math.round(state.coolant)+'°C',145,36,pale)
  }else if(type==='nav'){
    const gate=checkpoints[Math.min(c.gate,checkpoints.length-1)]
    const dx=road(gate)-c.x,ds=gate-c.s
    label('Checkpoint '+Math.min(c.gate+1,checkpoints.length),15)
    g.save();g.translate(150,74);g.rotate(Math.atan2(dx,ds)-c.angle)
    icon(g,'nav',0,0,2.8,ink);g.restore()
    label(c.finished?'Finish':Math.round(Math.hypot(dx,ds))+' m',146,35)
  }else if(type==='layout'){
    for(const [i,name] of layouts.entries()){
      const y=31+i*55,selected=state.highlight===i
      if(selected){
        g.fillStyle=gradient(g,0,0,300,0,'#1252c200','#3268cb','#1252c200')
        g.fillRect(0,y-23,300,46)
      }
      label(name,y,24,selected?pale:muted)
      if(name===state.layout)disk(g,30,y,5,green)
    }
  }else if(type==='brightness'){
    label('Brightness',31)
    for(let i=0;i<4;i++)line(g,34+i*60,88,85+i*60,88,state.brightness>=[.5,.65,.8,1][i]?ink:'#30415d',20)
    label('▲  /  ▼     OK',143)
  }
  if(state.hold>0)line(g,0,178,300*state.hold,178,amber,5)
  g.restore()
}
