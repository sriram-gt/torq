import * as T from 'three'
import {trail} from './catalog.js'
import {time,temperature,gradient,field,icon,disk,line,text,poly,arc,pale,muted,amber,drivetrain} from './meter-art.js'

const charcoal='#0b0c0e',steel='#aeb4bc'
function silhouette(g,rear){
  if(rear){
    for(const x of [-30,30]){g.fillStyle=charcoal;g.fillRect(x-9,5,18,25)}
    poly(g,[-39,13,-37,-17,-32,-30,32,-30,37,-17,39,13],steel)
    g.fillStyle=charcoal;g.fillRect(-31,-27,62,24);g.fillRect(-40,14,80,7)
    for(const x of [-35,27]){g.fillStyle='#e04437';g.fillRect(x,0,8,12)}
    disk(g,0,5,20,charcoal);disk(g,0,5,12,steel);disk(g,0,5,7,charcoal)
  }else{
    poly(g,[-73,14,-71,-7,-36,-12,-21,-32,53,-32,61,-23,62,14],steel)
    poly(g,[-32,-10,-19,-28,49,-28,55,-10],charcoal)
    line(g,6,-30,6,-9,steel,4);line(g,6,-10,6,11,'#555961',1)
    g.fillStyle=charcoal;g.fillRect(60,-14,10,34);g.fillRect(-76,8,135,7)
    for(const x of [-49,40]){
      disk(g,x,14,18,charcoal);disk(g,x,14,11,steel);disk(g,x,14,6,charcoal)
    }
  }
}

function angleGauge(g,x,value,rear){
  const ink=Math.abs(value)>.4?amber:pale
  g.save();g.translate(x,138)
  for(const a of [0,Math.PI]){
    arc(g,0,0,86,a-.76,a+.76,'#7b848e',1.25)
    for(let j=-4;j<=4;j++){
      const angle=a+j*.17,c=Math.cos(angle),s=Math.sin(angle)
      line(g,c*82,s*82,c*(j?87:92),s*(j?87:92),steel,1.5)
    }
  }
  line(g,-87,0,87,0,'#76797a')
  g.save();g.rotate(rear?-value:value);line(g,-86,0,86,0,ink,2);silhouette(g,rear);g.restore()
  text(g,Math.round(value*180/Math.PI)+'°',0,62,25,ink)
  text(g,rear?'Roll':'Pitch',0,91,18,pale)
  g.restore()
}

// Match the Sport S centre stack. Display simulated trail and elevation
// in the GPS strip, without inventing latitude/longitude for fictional maps.
export function offRoadPages(){
  const canvas=document.createElement('canvas')
  canvas.width=720;canvas.height=288
  const g=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const material=new T.MeshBasicMaterial({map,fog:false,name:'Wrangler · Off Road Pages'})
  let last=-Infinity,range,active,tab
  return {material,update(c,d,now,inside){
    if(now-last<(inside?100:600)&&range===c.range&&active===inside&&tab===d.state.offRoadPage)return
    tab=d.state.offRoadPage
    last=now;range=c.range;active=inside
    field(g,720,288,'#40474f','#262e38','#10151d')
    g.fillStyle='#0c0f14';g.fillRect(0,0,53,288)
    const blue=gradient(g,0,0,186,0,'#284984','#007389')
    g.fillStyle=blue;g.fillRect(0,174,53,48)
    for(const [i,key] of ['info','speed','nav','fuel','car','settings'].entries())icon(g,key,26,26+43*i,.86)
    const compass=['N','NE','E','SE','S','SW','W','NW'][Math.round(c.angle*4/Math.PI)&7]
    g.fillStyle=gradient(g,0,0,0,36,'#5c656f','#333b45')
    g.fillRect(54,0,666,36)
    text(g,temperature(c),98,19,19)
    text(g,time(),377,19,21)
    text(g,compass,598,19,19)
    text(g,Math.round(d.speed)+' km/h',663,19,17)
    text(g,'‹    Off Road Pages',71,56,17,pale,500,'left')
    line(g,61,72,707,72,'#545962',1.25)
    for(const [i,title] of ['Vehicle Dynamics','Accessory Gauges','Pitch & Roll'].entries()){
      g.fillStyle=i===tab?blue:charcoal
      g.fillRect(65,81+i*39,150,36)
      text(g,title,140,100+i*39,16,i===tab?pale:muted)
    }
    if(tab===0){
      g.save();g.translate(338,159);g.scale(1.27,1.27);drivetrain(g,d);g.restore()
      text(g,'Steering angle',555,111,20,muted)
      text(g,Math.round(d.steer*180/Math.PI)+'°',555,153,39)
      text(g,c.range+'   ·   '+d.gear,555,205,23,amber)
    }else if(tab===1){
      for(const [i,[label,v,level]] of [['Coolant',Math.round(d.state.coolant)+'°C',d.temp],
        ['Battery',d.volts.toFixed(1)+' V',(d.volts-9)/10],['Fuel',Math.round(d.fuel*100)+'%',d.fuel]].entries()){
        const x=307+i*156
        arc(g,x,167,60,2.8,6.62,'#526073',7)
        arc(g,x,167,60,2.8,2.8+3.82*level,amber,7)
        text(g,v,x,161,24);text(g,label,x,215,17)
      }
    }else{
      angleGauge(g,344,d.pitch,false)
      angleGauge(g,583,d.roll,true)
    }
    g.fillStyle='#35383e';g.fillRect(54,252,666,36)
    text(g,trail.name,74,271,18,pale,500,'left',180)
    text(g,c.range,303,271,19,amber)
    text(g,c.locked?'Differential locked':'Differential open',435,271,17)
    text(g,'Altitude   '+Math.round(c.y)+' m',691,271,17,pale,500,'right')
    g.fillStyle='rgba(0,5,11,'+(.4*d.night)+')';g.fillRect(0,0,720,288)
    map.needsUpdate=true
  }}
}
