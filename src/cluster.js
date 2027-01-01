import * as T from 'three'
import {telltales} from './flashers.js'
import {MeterState,meterFamily,meterReading} from './meter-state.js'
import {digitalMahindra,scorpioMID} from './mahindra-meters.js'
import {toyotaMID,landCruiserDial,jeepCluster,fortunerFace} from './trail-meters.js'
import {wranglerCabin} from './wrangler-cabin.js'

// All coordinates refer to the original, metre-scaled dashboard surfaces.
// UV and depth are computed once per vertex. The shader replaces only the
// pixels within the factory bezel. No second instrument or plane is added.
const displays={
  scorpio:[['LCD_5',.39,1.196,-.609,.148,.091,.42,'trip']],
  hilux:[['LCD_33',.375,1.220,-.900,.056,.092,.402,'trip']],
  fortuner:[['Fortuner dials',.3673,1.166,-.7195,.05,.088,.416,'trip'],
    ['Fortuner dials',.2767,1.16,-.716,.102,.102,.416,'tach'],
    ['Fortuner dials',.458,1.16,-.716,.102,.102,.416,'speed']],
  // All three displays share the outer face of the LC300 cluster.
  lc300:[['Shell_8',-.435,1.247,-.632,.125,.084,.353,'trip'],
    ['Shell_8',-.551,1.2194,-.6168,.096,.096,.353,'tach'],
    ['Shell_8',-.318,1.2197,-.6161,.096,.096,.353,'speed']],
  xuv:[['Shell_15',.40335,1.19175,-.6778,.258,.095,.187,'wide']],
  buggy:[['Shell_5',0,1.32,-.105,.288,.109,.5,'wide']],
  wrangler:[['Shell_16',-.379,1.284,-.174,.303,.095,.204,'wide']],
  willys:[['Shell_7',-.159,.9684,-.1385,.075,.075,0,'speed']],
  jay:[['Shell_36',-.215,.994,-.186,.063,.063,0,'speed'],
    ['Shell_36',-.263,1.033,-.186,.039,.039,0,'tach'],
    ['Shell_36',-.168,1.033,-.186,.039,.039,0,'pitch'],
    ['Shell_36',-.263,.954,-.186,.039,.039,0,'roll']],
  polaris:[['Steering_17',0,1.2,-.323,.101,.101,.758,'speed']]
}
const tones={buggy:'#fac447',polaris:'#ff563f'}
const panels={
  scorpio:[624,scorpioMID],xuv:[1040,digitalMahindra],
  lc300:[576,toyotaMID,landCruiserDial],fortuner:[224,toyotaMID,fortunerFace],
  hilux:[234,toyotaMID],wrangler:[1224,jeepCluster]
}
function instrument(vehicle,style){
  const panel=panels[vehicle.id]
  if(panel){
    const canvas=document.createElement('canvas'),round=style==='tach'||style==='speed'
    canvas.width=round?384:panel[0];canvas.height=384
    const g=canvas.getContext('2d')
    return {canvas,draw(c,d){
      if(round)panel[2](g,d,style==='tach')
      else panel[1](g,c,d)
    }}
  }
  const color=tones[vehicle.id]||'#ffeab8'
  const canvas=document.createElement('canvas'),wide=style==='wide'
  canvas.width=wide?896:384;canvas.height=384
  const ctx=canvas.getContext('2d')
  const text=(s,x,y,size,tone='#fff',weight=600)=>{
    ctx.fillStyle=tone;ctx.font=weight+' '+size+'px Arial';ctx.textAlign='center';ctx.fillText(s,x,y)
  }
  function arc(x,y,r,a,b,col,w){
    ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=w
    ctx.arc(x,y,r,a,b);ctx.stroke()
  }
  function gauge(x,y,r,val,tach){
    ctx.save()
    ctx.translate(x,y);ctx.scale(r/192,r/192)
    const max=tach?7:vehicle.id==='polaris'?120:vehicle.open?140:220
    const count=tach?7:max/20,start=Math.PI*.835,sweep=Math.PI*1.33
    arc(0,0,183,0,Math.PI*2,'#89919b',4)
    arc(0,0,174,start,start+sweep,color,3)
    for(let i=0;i<=count*5;i++){
      const a=start+sweep*i/(count*5),c=Math.cos(a),s=Math.sin(a)
      const major=i%5===0,ink=tach&&i>=25?'#fb4935':'#f8f5ec'
      ctx.strokeStyle=ink;ctx.lineWidth=major?5:2
      ctx.beginPath();ctx.moveTo(168*c,168*s);ctx.lineTo((major?146:157)*c,(major?146:157)*s);ctx.stroke()
      if(major)text(Math.round(i*max/(count*5)),119*c,119*s+10,27,ink)
    }
    text(tach?'\u00d71000':'km/h',0,-40,22,color)
    const angle=start+sweep*Math.min(1,val/max)
    ctx.save();ctx.rotate(angle)
    ctx.fillStyle='#ff5328';ctx.beginPath();ctx.moveTo(-28,-6);ctx.lineTo(155,-2);ctx.lineTo(155,2);ctx.lineTo(-28,6);ctx.fill();ctx.restore()
    arc(0,0,11,0,Math.PI*2,'#d5dadd',6)
    text(tach?Math.round(val*1000):Math.round(val),0,98,42)
    ctx.restore()
  }
  function draw(car){
    const speed=Math.hypot(car.speed,car.slide)*3.6,rpm=car.rpm/1000
    const gear=car.gear<0?'R':car.gear?'D'+car.gear:'N'
    const bg=ctx.createLinearGradient(0,0,0,384)
    bg.addColorStop(0,'#1b252e');bg.addColorStop(.64,'#070b11');bg.addColorStop(1,'#10161d')
    ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,384)
    ctx.save()
    if(style==='pitch'||style==='roll'){
      const degrees=car[style]*180/Math.PI
      arc(192,192,183,0,2*Math.PI,'#c2b89b',6)
      for(let i=-4;i<=4;i++){
        const a=Math.PI*(i/10-.5)
        arc(192,192,150,a-.012,a+.012,i*i>9?'#ff7852':color,22)
      }
      text(style.toUpperCase(),192,244,28,color)
      text(Math.round(degrees)+'\u00b0',192,311,62)
      ctx.translate(192,192);ctx.rotate(Math.max(-40,Math.min(40,degrees))*Math.PI/100)
      ctx.fillStyle='#ff6737';ctx.fillRect(-6,-154,12,175)
      arc(0,0,12,0,Math.PI*2,color,5)
    }else if(style==='speed'||style==='tach'){
      gauge(192,192,192,style==='speed'?speed:rpm,style==='tach')
    }else{
      if(wide){
        const x=163,r=155
        for(const [cx,val,tach] of [[x,rpm,true],[896-x,speed,false]]){
          ctx.save()
          ctx.translate(cx,192)
          gauge(0,0,r,val,tach)
          ctx.restore()
        }
      }
      const cx=canvas.width/2
      text(gear+'    '+car.range,cx,61,40,color)
      if(car.hazardLit)telltales(ctx,cx,46,wide?123:136)
      ctx.fillStyle=color;ctx.fillRect(cx-(wide?96:156),82,wide?192:312,3)
      text(Math.round(speed),cx,215,wide?96:128)
      text('km/h',cx,261,32,color)
      text(Math.round(car.rpm)+' rpm',cx,312,wide?31:35)
      text(Math.max(0,car.s/1000).toFixed(2)+' km',cx,360,26,'#acbdc9',400)
    }
    ctx.restore()
  }
  return {canvas,draw}
}

function bind(o,rects,vehicle){
  const {geometry:g,material:m}=o
  const pages=rects.map(r=>instrument(vehicle,r[7]))
  const atlas=document.createElement('canvas')
  atlas.width=Math.max(...pages.map(p=>p.canvas.width));atlas.height=384*pages.length
  const paint=atlas.getContext('2d')
  const texture=new T.CanvasTexture(atlas)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
  const p=new T.Vector3()
  const off=o.parent.name==='SteeringColumn'?o.parent.position:new T.Vector3()
  // A single mesh can hold multiple gauges. Classify triangles by their
  // projected centre, splitting shared vertices where adjacent dials meet.
  const geo=rects.length>1&&g.index?g.toNonIndexed():g
  if(geo!==g)o.geometry=geo
  const pos=geo.attributes.position
  const uv=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;){
    const step=rects.length>1?3:1
    const x=off.x+(step===1?pos.getX(i):(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3)
    const y=off.y+(step===1?pos.getY(i):(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3)
    let page=0,nearest=Infinity
    for(let j=0;j<rects.length;j++){
      const r=rects[j],distance=((x-r[1])/r[4])**2+((y-r[2])/r[5])**2
      if(distance<nearest){nearest=distance;page=j}
    }
    const [,cx,cy,cz,w,h,a]=rects[page],co=Math.cos(a),si=Math.sin(a)
    for(let j=0;j<step;j++,i++){
      p.fromBufferAttribute(pos,i).add(off)
      const y=p.y-cy,z=p.z-cz
      uv[3*i]=(p.x-cx)/w+.5
      uv[3*i+1]=(y*co-z*si)/h+.5
      uv[3*i+2]=(y*si+z*co)/(vehicle.id==='polaris'?.025:vehicle.id==='wrangler'?.015:.011)+page*10
    }
  }
  geo.setAttribute('display',new T.BufferAttribute(uv,3))
  const round=rects.map(r=>['speed','tach','pitch','roll'].includes(r[7]))
  const n=pages.length
  m.dashboard={texture,n,round}
  m.customProgramCacheKey=()=>vehicle.id+'-screen-'+round.join()
  m.onBeforeCompile=shader=>{
    shader.uniforms.instrumentMap={value:texture}
    shader.vertexShader='attribute vec3 display; varying vec3 gauge;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n gauge=display;')
    shader.fragmentShader='uniform sampler2D instrumentMap; varying vec3 gauge;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float slot=clamp(floor(gauge.z*.1+.5),0.,${n-1}.);
      vec2 rel=abs(gauge.xy-.5);
      float extent=max(rel.x,rel.y);
      ${round.map((r,i)=>r?'if(slot=='+i+'.)extent=length(rel);':'').join('')}
      vec3 light=texture2D(instrumentMap,vec2(gauge.x,(gauge.y+${n-1}.-slot)/${n}.)).rgb;
      if(extent<.5&&abs(gauge.z-slot*10.)<1.){
        diffuseColor.rgb=vec3(.001);totalEmissiveRadiance=light*1.28;
        metalnessFactor=0.;roughnessFactor=.92;
      }`)
  }
  return (car,data)=>{
    pages.forEach(({canvas,draw},i)=>{draw(car,data);paint.drawImage(canvas,0,i*384,atlas.width,384)})
    texture.needsUpdate=true
  }
}
export function nativeCabin(rig,v){
  const rows=displays[v.id]||[],updates=[]
  const centre=v.id==='wrangler'?wranglerCabin(rig):null
  for(const key of new Set(rows.map(r=>r[0]))){
    const o=rig.parts.get(key)
    if(!o)throw new Error('Missing factory display '+v.id+' '+key)
    updates.push(bind(o,rows.filter(r=>r[0]===key),v))
  }
  let last=-Infinity,signal,revision,active,fallback
  const factory=meterFamily(v.id)
  return (car,inside,now,input={},night=0)=>{
    for(const o of rig.glass)o.visible=!inside
    const state=factory&&(car.meters||(fallback??=new MeterState(v.id)))
    const flags=+!!car.hazardLit+2*!!input.brake+4*!!car.locked+8*!!car.lowRange+16*!!car.rearDrive
    if(now-last<(inside?33:250)&&signal===flags&&state?.revision===revision&&active===inside)return
    signal=flags;revision=state?.revision;last=now;active=inside
    const data=state&&meterReading(car,state,night,!!input.brake)
    centre?.(car,data,now,inside)
    for(const update of updates)update(car,data)
  }
}
