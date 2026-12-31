import * as T from 'three'
import {clamp,road,checkpoints} from './world.js'
import {vehicle,trail} from './catalog.js'

const race=vehicle.id==='viper',pickup=vehicle.id==='gannet'
const accent=race?'#ff5337':pickup?'#57eeec':'#ffb337'
const ivory='#fff9e4',muted='#91a4a7'
function panel(width,height){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const ctx=canvas.getContext('2d')
  function type(value,x,y,size,color=ivory,align='center'){
    ctx.textAlign=align;ctx.fillStyle=color;ctx.font='bold '+size+'px Bahnschrift, Arial'
    ctx.fillText(value,x,y)
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  return {ctx,type,rect,material:new T.MeshBasicMaterial({map}),map}
}

export function instruments(){
  const gauge=panel(1024,384),screen=panel(640,384),badge=panel(512,112)
  const {ctx:g,type,rect}=gauge
  badge.rect(0,0,512,112,'#171b1e')
  badge.type(vehicle.name.toUpperCase().split('').join(' '),256,79,65,accent)
  function dial(x,value,label,max){
    g.save();g.translate(x,186)
    const angle=t=>-2.35+4.7*t
    for(let i=0;i<=40;i++){
      const t=i/40
      g.save();g.rotate(angle(t))
      rect(-2,-159,i%5?3:7,i%5?13:23,i>34?'#f44822':accent)
      g.restore()
      if(i%5===0)type(Math.round(t*max),110*Math.sin(angle(t)),10-110*Math.cos(angle(t)),32)
    }
    type(label,0,59,22,muted)
    g.rotate(angle(clamp(value/max)))
    rect(-4,-147,8,174,'#ff4b21')
    g.fillStyle='#b5c5c9';g.beginPath();g.arc(0,0,14,0,Math.PI*2);g.fill()
    g.restore()
  }
  function cluster(c){
    const kph=Math.round(Math.abs(c.speed)*3.6),gear=c.gear<0?'R':c.gear||'N'
    rect(0,0,1024,384,'#0d1216')
    if(race){
      for(let j=0;j<30;j++)rect(16+33*j,22,27,45,c.rpm/5000>j/30?j>23?'#ff2512':j>17?'#ffb325':'#31ff99':'#343d44')
      type(kph,227,286,235)
      type('KM/H',222,354,43,muted)
      rect(444,103,162,218,accent);type(gear,525,273,177,'#111517')
      type(Math.round(c.rpm)+' RPM',813,191,59)
      type(c.locked?'DIFF LOCK':'DIFF OPEN',813,271,45,accent)
    }else{
      dial(193,c.rpm/1000,'RPM × 1000',8)
      dial(831,kph,'KM/H',160)
      type(kph,512,192,126)
      type('KM/H',512,233,27,muted)
      type(gear+'    '+c.range,512,284,46,accent)
      type(c.locked?'LOCKED':vehicle.name.toUpperCase(),512,73,28,accent)
    }
    gauge.map.needsUpdate=true
  }
  function consoleScreen(c){
    const {ctx,type,rect,map}=screen
    rect(0,0,640,384,'#0a151c')
    rect(0,0,640,64,'#253039')
    type(trail.name.toUpperCase(),22,46,35,ivory,'left')
    type(String(Math.min(c.gate+1,checkpoints.length)).padStart(2,'0')+' / '+checkpoints.length,615,46,32,accent,'right')
    if(pickup||race){
      const data=race?[['STAGE',c.time.toFixed(1)+' s'],['RANGE',c.range]]:
        [['PITCH',Math.round(c.pitch*57.3)+'°'],['ROLL',Math.round(c.roll*57.3)+'°']]
      data.forEach(([label,value],i)=>{
        const x=i*310+165
        type(label,x,131,32,muted);type(value,x,232,78)
        rect(x-125,264,250,6,accent)
      })
      type(vehicle.name.toUpperCase()+'    /    '+(race?'RALLY':'OVERLAND'),320,349,32,accent)
    }else if(trail.km){
      const target=checkpoints[Math.min(c.gate,checkpoints.length-1)]
      const dx=road(target)-c.x,ds=target-c.s
      const bearing=Math.atan2(dx,ds)
      const depth=Math.round(100*Math.max(...c.contacts.map(w=>w.depth)))
      ctx.save()
      ctx.translate(154,219)
      ctx.rotate(-c.angle)
      for(let i=0;i<36;i++){
        rect(-2,-123,4,i%9===0?22:11,i%9===0?ivory:muted)
        ctx.rotate(Math.PI/18)
      }
      ctx.rotate(bearing)
      ctx.beginPath();ctx.moveTo(0,-96);ctx.lineTo(-29,43);ctx.lineTo(0,19);ctx.lineTo(29,43)
      ctx.fillStyle=accent;ctx.fill();ctx.restore()
      type('BEARING',320,135,29,muted,'left')
      type(String((Math.round(bearing*180/Math.PI)+360)%360).padStart(3,'0')+'°',320,210,68,ivory,'left')
      type(Math.round(Math.hypot(dx,ds))+' m',320,269,41,accent,'left')
      type(depth?'FORD   '+depth+' cm':'GRADE   '+Math.round(c.incline*57.3)+'°',320,339,31,muted,'left')
    }else{
      ctx.save();ctx.translate(315,293);ctx.rotate(-c.angle)
      ctx.lineCap='round'
      for(let i=-10;i<10;i++){
        ctx.strokeStyle='#25363e';ctx.lineWidth=2;ctx.beginPath()
        ctx.moveTo(-490,43*i);ctx.bezierCurveTo(-120,43*i+92,110,43*i-89,480,43*i);ctx.stroke()
      }
      ctx.beginPath()
      for(let i=-60;i<100;i++)ctx.lineTo((road(c.s+i)-c.x)*4,-4*i)
      ctx.lineWidth=14;ctx.strokeStyle=accent;ctx.stroke()
      ctx.restore()
      ctx.beginPath();ctx.moveTo(315,257);ctx.lineTo(338,319);ctx.lineTo(315,310);ctx.lineTo(292,319)
      ctx.fillStyle=ivory;ctx.fill()
      rect(0,0,640,64,'#253039')
      type(trail.name.toUpperCase(),22,46,35,ivory,'left')
      type(c.line?'WINCH':'GPS  /  '+c.range,610,46,32,accent,'right')
    }
    map.needsUpdate=true
  }
  let next=0
  return {cluster:gauge.material,screen:screen.material,badge:badge.material,
    update(c,now){
      if(now<next)return
      cluster(c);consoleScreen(c);next=now+50
    }}
}
