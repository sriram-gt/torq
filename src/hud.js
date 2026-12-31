import * as T from 'three'
import {road,checkpoints,ground,clamp} from './sim.js'
import {surfaceAt} from './surfaces.js'
export const $=id=>document.getElementById(id)
const route=$('route').getContext('2d'), dial=$('dial').getContext('2d'), marker=new T.Vector3()
const gold='#ffbf37',tau=Math.PI*2
for(let i=0;i<checkpoints.length;i++)$('progress').appendChild(document.createElement('i'))
function circle(ctx,x,y,r,color,stroke=0){
  ctx.beginPath();ctx.arc(x,y,r,0,tau)
  if(stroke){ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.stroke()}
  else{ctx.fillStyle=color;ctx.fill()}
}
// Marching triangles on the simulation height field provide real contour lines.
const contours=new Path2D()
for(let x=-156;x<156;x+=3)for(let s=-120;s<570;s+=3){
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
// Rasterize once. Re-stroking every contour on the valley map exceeded the HUD budget.
const atlas=document.createElement('canvas')
atlas.width=1248;atlas.height=2760
const ink=atlas.getContext('2d')
ink.scale(4,4);ink.translate(156,570)
ink.strokeStyle='#e6d9bb45';ink.lineWidth=.48;ink.stroke(contours)
function minimap(car){
  let c=route
  c.clearRect(0,0,420,420);c.save();c.translate(210,210)
  circle(c,0,0,195,'#181c1bc2');circle(c,0,0,195,'#ffffffbf',3)
  circle(c,0,0,183,'#ffffff40',1.5)
  c.beginPath();c.arc(0,0,193,0,tau);c.clip()
  c.save();c.rotate(-car.angle)
  c.save();c.scale(3.1,3.1);c.translate(-car.x,car.s)
  c.drawImage(atlas,-156,-570,312,690)
  c.beginPath()
  for(let s=Math.floor(car.s)-90;s<=Math.min(car.s+90,checkpoints.at(-1));s++)c.lineTo(road(s),-s)
  for(let [col,w] of [['#211f1a',7],['#e2d5b6',5.4],['#8e836f',4.4],[gold,2.65]]){
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  for(let s of checkpoints){
    circle(c,road(s),-s,4.4,'#282420')
    circle(c,road(s),-s,3.2,'white')
    circle(c,road(s),-s,2,gold)
  }
  c.restore()
  c.translate(0,-157);c.rotate(car.angle)
  circle(c,0,0,21,'#212224dc');c.fillStyle='white';c.textAlign='center';c.font='bold 26px Arial';c.fillText('N',0,9)
  c.restore()
  c.beginPath();c.moveTo(0,-30);c.lineTo(20,22);c.lineTo(0,14);c.lineTo(-20,22);c.closePath()
  c.lineJoin='round';c.strokeStyle='#121416';c.lineWidth=8;c.stroke();c.fillStyle='white';c.fill();c.restore()
}
function gauge(kph,rev){
  let c=dial;c.clearRect(0,0,500,500);c.save();c.translate(250,250)
  const gradient=c.createRadialGradient(0,0,60,0,0,231)
  gradient.addColorStop(0,'#17171566');gradient.addColorStop(.96,'#1517199c');gradient.addColorStop(1,'#15171900')
  circle(c,0,0,233,gradient)
  const a=2.35,span=tau-1.56
  for(let [end,color,w] of [[1,'#f9f5e870',6],[rev,gold,10]]){
    c.beginPath();c.arc(0,0,225,a,a+span*end);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  for(let i=0;i<=48;i++){
    c.save();c.rotate(a+span*i/48);c.fillStyle=i>=42?'#ff693b':i<=rev*48?gold:'#fff'
    c.fillRect(210,i%6?-1.8:-3.4,i%6?-13:-30,i%6?3.6:6.8);c.restore()
  }
  c.restore()
  $('speed').textContent=kph
}
let last=0
export function hud(car,camera,now){
  const id=Math.min(car.gate,5),s=checkpoints[id],x=road(s)
  const dist=Math.hypot(car.x-x,car.s-s)
  marker.set(x,ground(x,s)+4.4,-s).project(camera)
  const behind=marker.z>1
  $('marker').hidden=car.finished
  $('marker').style.left=clamp((1+marker.x*(behind?-1:1))*50,7,93)+'%'
  $('marker').style.top=clamp(50-marker.y*50,24,behind?29:52)+'%'
  $('distance').textContent=Math.round(dist)+' m'
  if(now-last<44)return
  last=now
  $('count').textContent='0'+(id+1)
  Array.from($('progress').children).forEach((el,i)=>el.classList.toggle('on',i<=id))
  $('gear').textContent=car.gear<0?'R':car.gear||'N'
  $('surface').textContent=surfaceAt(car.x,car.s)
  $('grade').textContent=Math.round(car.incline*180/Math.PI)+'°'
  $('range').lastElementChild.textContent=car.lowRange?'4L':'4H'
  $('range').setAttribute('aria-pressed',car.lowRange)
  $('lock').lastElementChild.textContent=car.locked?'Locked':'Open'
  $('lock').setAttribute('aria-pressed',car.locked)
  $('rangeText').textContent=car.lowRange?'LOW':'4WD'
  car.contacts.forEach((w,i)=>{
    const el=$('contact').children[i]
    el.style.fill=w.slip>.24?gold:'white'
    el.style.opacity=w.grounded?clamp(.45+w.load/10000,.5,1):.14
  })
  $('keys').style.opacity=car.time>5?'0':'1'
  minimap(car)
  gauge(Math.round(Math.abs(car.speed)*3.6),clamp(car.rpm/4730))
}
