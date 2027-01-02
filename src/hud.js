import {stream,centre,halfWidth,barCentre,barWidth} from './expedition.js'
import * as T from 'three'
import {road,checkpoints,ground,clamp} from './sim.js'
import {trail} from './catalog.js'
import {surfaceAt} from './surfaces.js'
export const $=id=>document.getElementById(id)
const route=$('route').getContext('2d'), dial=$('dial').getContext('2d'), marker=new T.Vector3()
const gold='#ffca63',tau=Math.PI*2
const rangeButtons=[...document.querySelectorAll('[data-range]')]
let bearingTime=0,lastHud=0
export function bearing(){bearingTime=5600;dirty=true}
if(trail.km){
  const map=$('map')
  map.setAttribute('role','button')
  map.setAttribute('aria-label','Check next bearing (H)')
  map.title='Check next bearing (H)'
  map.tabIndex=0
  map.onclick=bearing
  map.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.stopPropagation();e.preventDefault();bearing()}}
  $('keys').lastElementChild.innerHTML='<kbd>H</kbd> Bearing'
  $('mileage').hidden=false
  $('progress').classList.add('long')
}
for(let i=0;i<checkpoints.length;i++)$('progress').appendChild(document.createElement('i'))
function circle(ctx,x,y,r,color,stroke=0){
  ctx.beginPath();ctx.arc(x,y,r,0,tau)
  if(stroke){ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.stroke()}
  else{ctx.fillStyle=color;ctx.fill()}
}
// Marching triangles on the simulation height field provide real contour lines.
const atlas=document.createElement('canvas')
atlas.width=936;atlas.height=720
const ink=atlas.getContext('2d')
let origin
function mapTile(s){
  origin=Math.round(s/90)*90
  ink.resetTransform()
  ink.clearRect(0,0,atlas.width,atlas.height)
  ink.scale(3,3);ink.translate(156,origin+120)
  if(stream){
    ink.beginPath()
    for(let s=origin-120;s<=origin+120;s++)ink.lineTo(centre(s)-halfWidth(s),-s)
    for(let s=origin+120;s>=origin-120;s--)ink.lineTo(centre(s)+halfWidth(s),-s)
    ink.closePath()
    ink.fillStyle='#3d9fbead';ink.fill()
    ink.lineWidth=.55;ink.strokeStyle='#97d6eca1';ink.stroke()
    for(let s=origin-120;s<=origin+120;s++){
      if(barWidth(s)<.3)continue
      const first=s
      ink.beginPath()
      while(s<=origin+120&&barWidth(s)>=.3){
        ink.lineTo(barCentre(s)-barWidth(s),-s)
        s++
      }
      for(let k=s-1;k>=first;k--)ink.lineTo(barCentre(k)+barWidth(k),-k)
      ink.closePath();ink.fillStyle='#85755b';ink.fill()
    }
  }
  const contours=new Path2D()
  for(let x=-156;x<156;x+=3)for(let s=origin-120;s<origin+120;s+=3){
    let p=[[x,s],[x+3,s],[x+3,s+3],[x,s+3]]
    p.forEach(pt=>pt.push(ground(...pt)))
    for(let i=0;i<2;i++){
      const t=[p[0],p[1+i],p[2+i]].sort((a,b)=>a[2]-b[2])
      for(let h=Math.ceil(t[0][2]/1.6)*1.6;h<t[2][2];h+=1.6){
        for(let j=0;j<2;j++){
          let a=t[j&&h>=t[1][2]?1:0],b=t[j&&h<t[1][2]?1:2],f=(h-a[2])/(b[2]-a[2])
          contours[j?'lineTo':'moveTo'](a[0]+(b[0]-a[0])*f,-a[1]-(b[1]-a[1])*f)
        }
      }
    }
  }
  ink.strokeStyle='#e6d9bb45';ink.lineWidth=.48;ink.stroke(contours)
}
function minimap(car){
  let c=route
  c.clearRect(0,0,512,300);c.save();c.translate(256,150)
  c.fillStyle='#121719cb';c.fillRect(-256,-150,512,300)
  c.strokeStyle='#f5efe818';c.lineWidth=1
  for(let i=-4;i<=4;i++){
    c.beginPath();c.moveTo(i*58,-150);c.lineTo(i*58,150)
    c.moveTo(-256,i*58);c.lineTo(256,i*58);c.stroke()
  }
  c.save();c.rotate(-car.angle)
  c.save();c.scale(3.7,3.7);c.translate(-car.x,car.s)
  if(origin===undefined||Math.abs(car.s-origin)>52)mapTile(car.s)
  c.drawImage(atlas,-156,-origin-120,312,240)
  if(!trail.km){
    c.beginPath()
    for(let s=Math.floor(car.s)-90;s<=Math.min(car.s+90,checkpoints.at(-1));s++)c.lineTo(road(s),-s)
    for(let [col,w] of [['#211f1a',7],['#e2d5b6',5.4],['#8e836f',4.4],[gold,2.65]]){
      c.strokeStyle=col;c.lineWidth=w;c.stroke()
    }
  }
  if(car.line){
    const t=car.line.tree
    c.beginPath();c.moveTo(car.x,-car.s);c.lineTo(t.x,-t.s)
    c.strokeStyle='#ff7220';c.lineWidth=1.6;c.stroke()
    circle(c,t.x,-t.s,3.8,'#ff7220')
  }
  for(let s of trail.km?checkpoints.slice(car.gate,car.gate+1):checkpoints){
    circle(c,road(s),-s,4.4,'#282420')
    circle(c,road(s),-s,3.2,'white')
    circle(c,road(s),-s,2,gold)
  }
  if(trail.km&&!car.finished){
    const s=checkpoints[car.gate],x=road(s)-car.x,z=s-car.s
    const cos=Math.cos(car.angle),sin=Math.sin(car.angle)
    const f=1/Math.max(1,Math.abs(x*cos-z*sin)/63,Math.abs(x*sin+z*cos)/35)
    if(f<1){
      circle(c,x*f,-z*f,4.1,'#181514')
      circle(c,x*f,-z*f,3.2,gold)
    }
  }
  c.restore()
  c.restore()
  c.save();c.translate(-220,-115)
  circle(c,0,0,25,'#111517e6');c.fillStyle='white';c.textAlign='center';c.font='bold 23px Arial';c.fillText('N',0,8)
  c.rotate(-car.angle);c.fillStyle='#ff5343';c.beginPath();c.moveTo(-8,-16);c.lineTo(0,-29);c.lineTo(8,-16);c.fill();c.restore()
  c.beginPath();c.moveTo(0,-30);c.lineTo(20,22);c.lineTo(0,14);c.lineTo(-20,22);c.closePath()
  c.lineJoin='round';c.strokeStyle='#121416';c.lineWidth=8;c.stroke();c.fillStyle='white';c.fill();c.restore()
}
function gauge(kph,rev){
  // The five zones follow actual engine speed, independent of gear.
  dial.clearRect(0,0,540,84)
  dial.save()
  dial.transform(1,0,-.29,1,20,0)
  for(let i=0;i<50;i++){
    const x=i*10.34,hot=i>=41
    dial.fillStyle=hot?'#ba382f99':'#ffffff45'
    dial.fillRect(x,44,8,22)
    const fill=clamp(rev*50-i)
    dial.fillStyle=hot?'#ff503b':'#fff6e5'
    if(fill)dial.fillRect(x,44,8*fill,22)
  }
  dial.restore()
  dial.font='700 24px Condensed, sans-serif'
  dial.fillStyle='#f6f2e9'
  for(let i=0;i<=5;i++)dial.fillText(i,i*101+7,31)
  $('rpm').textContent=Math.round(rev*5000)+' RPM'
  $('speed').textContent=kph
  $('speed').dataset.pad=kph<10?'00':kph<100?'0':''
}
$('total').textContent='/ '+String(checkpoints.length).padStart(2,'0')
// Work in CSS pixels, including space for the rotated diamond and its shadow.
// Recalculate only when controls change size, e.g. on attach or orientation change.
const controls=[document.querySelector('header'),document.querySelector('nav'),
  ...['terrain','toast','map','gauge','touch'].map($)]
let bounds,flagHeight,flagWidth,dirty=true
const resize=new ResizeObserver(()=>dirty=true)
for(const el of [...controls,$('marker')])resize.observe(el)
addEventListener('resize',()=>dirty=true)
function placeFlag(x,y){
  const flag=$('marker')
  if(dirty){
    bounds=controls.filter(el=>el.offsetHeight).map(el=>el.getBoundingClientRect())
    flagHeight=flag.offsetHeight+10;flagWidth=flag.offsetWidth/2+8
    dirty=false
  }
  const h=flagHeight,w=flagWidth
  x=clamp(x,w,innerWidth-w)
  y=clamp(y,h,innerHeight-14)
  // Keep the projected bearing whenever there is room directly below the HUD.
  const xs=[x,innerWidth/2],ys=[y,innerHeight*.49]
  for(const b of bounds){
    xs.push(b.left-w,b.right+w)
    ys.push(b.top-15,b.bottom+h)
  }
  let cost=Infinity,bestX=x,bestY=y
  for(const px of xs)for(const py of ys){
    if(px<w||px>innerWidth-w||py<h||py>innerHeight-14)continue
    const d=2*(px-x)**2+(py-y)**2
    if(d>=cost||bounds.some(b=>px+w>b.left&&px-w<b.right&&py+14>b.top&&py-h<b.bottom))continue
    cost=d;bestX=px;bestY=py
  }
  flag.style.visibility=Number.isFinite(cost)?'visible':'hidden'
  flag.style.left=bestX+'px'
  flag.style.top=bestY+'px'
}
let last=0
export function hud(car,camera,now){
  // Count presented drive time. A pause, camera cut or first shader
  // compilation should not spend the driver's whole bearing check.
  bearingTime=Math.max(0,bearingTime-Math.max(0,Math.min(120,now-lastHud)))
  lastHud=now
  const id=Math.min(car.gate,checkpoints.length-1),s=checkpoints[id],x=road(s)
  const dist=Math.hypot(car.x-x,car.s-s)
  marker.set(x,ground(x,s)+4.4,-s).project(camera)
  const behind=marker.z>1
  $('marker').hidden=car.finished||!!trail.km&&!bearingTime&&id<checkpoints.length-1
  if(!$('marker').hidden)placeFlag((1+marker.x*(behind?-1:1))*.5*innerWidth,
    clamp(.5-marker.y*.5,document.body.classList.contains('cabin')?.34:.24,behind?.36:.52)*innerHeight)
  $('distance').textContent=Math.round(dist)+' m'
  if(now-last<44)return
  last=now
  $('count').textContent=String(id+1).padStart(2,'0')
  Array.from($('progress').children).forEach((el,i)=>el.classList.toggle('on',i<=id))
  $('gear').textContent=car.gear<0?'R':car.gear||'N'
  if(trail.km){
    const km=Math.min(trail.km,trail.path.distance(car.s)/1000)
    $('mileage').textContent=km.toFixed(2)+' / '+trail.km.toFixed(1)+' KM'
  }
  const mud=car.contacts.reduce((v,w)=>v+w.mud,0)/4
  const surface=car.contacts.some(w=>w.lift>0)?'rock':surfaceAt(car.x,car.s)
  const depth=Math.max(...car.contacts.map(w=>w.depth))
  const snow=Math.max(...car.contacts.map(w=>w.powder))
  const ice=car.contacts.some(w=>w.surface==='ice')
  $('surface').textContent=depth>.01?'Ford · '+Math.round(depth*100)+' cm':
    ice?'Ice':snow>.025?'Snow · '+Math.round(snow*100)+' cm':
    mud>.4?'Mud':car.weather.water>.16?'Wet '+surface:surface
  $('grade').textContent=Math.round(car.incline*180/Math.PI)+'°'
  for(const button of rangeButtons){
    const selected=button.dataset.range===car.range
    if(button.getAttribute('aria-pressed')!==String(selected))button.setAttribute('aria-pressed',selected)
  }
  $('lock').lastElementChild.textContent=car.locked?(car.rearDrive?'Rear lock':'Locked'):'Open'
  $('lock').setAttribute('aria-pressed',car.locked)
  $('rangeText').textContent=car.range
  car.contacts.forEach((w,i)=>{
    const el=$('contact').children[i]
    el.style.fill=w.slip>.24?gold:car.rearDrive&&w.v>0?'#88919a':'white'
    el.style.opacity=w.grounded?clamp(.45+w.load/10000,.5,1):.14
  })
  $('keys').style.opacity=car.time>5?'0':'1'
  minimap(car)
  gauge(Math.round(Math.abs(car.speed)*3.6),clamp(car.rpm/5000))
}
