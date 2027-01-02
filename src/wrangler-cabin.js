import * as T from 'three'
import {box,group,disk,panel,coat,combine} from './cabin-parts.js'
import {offRoadPages} from './wrangler-screen.js'
import {wranglerTrim} from './wrangler-trim.js'

function finish(name,color,metal,rough){
  const m=coat(color,metal,rough)
  m.name='Wrangler · '+name
  m.emissive.copy(m.color).multiplyScalar(.18)
  return m
}
function ring(parent,m,radius,tube,z){
  const g=new T.TorusGeometry(radius,tube,6,44)
  const mesh=new T.Mesh(g,m)
  mesh.position.z=z
  parent.add(mesh)
}
function vent(parent,m,x,y,z,yaw,tilt){
  const frame=group(parent,x,y,z)
  frame.rotation.set(-.16,yaw,tilt,'YXZ')
  disk(frame,m.rubber,0,0,0,.049,.008,48)
  ring(frame,m.satin,.045,.0037,.005)
  ring(frame,m.edge,.041,.0014,.006)
  for(let j=-2;j<=2;j++){
    const dy=.014*j,w=2*Math.sqrt(.039**2-dy**2)
    const vane=box(frame,m.slat,0,dy,.007,w,.0038,.008,0)
    vane.rotation.x=.21
    box(frame,m.edge,0,dy+.001,.011,w,.001,.001,0)
  }
  box(frame,m.satin,0,0,.013,.024,.005,.005,.002)
}

function climate(parent,m){
  const strip=group(parent,.001,1.167,-.041)
  strip.rotation.x=-.09
  box(strip,m.slat,0,-.004,-.005,.275,.071,.013,.006)
  box(strip,m.rubber,0,-.004,.001,.267,.064,.006,.003)
  for(const x of [-.112,.003,.113]){
    const knob=group(strip,x,0,.006)
    disk(knob,m.rubber,0,0,.002,.0215,.012,36)
    ring(knob,m.satin,.0206,.0018,.009)
    ring(knob,m.edge,.018,.0008,.01)
    for(let i=0;i<36;i++){
      const a=i*Math.PI/18
      box(knob,m.slat,.0213*Math.cos(a),.0213*Math.sin(a),.005,.0012,.0013,.007,0).rotation.z=a
    }
    if(x<0){
      ring(knob,m.white,.006,.0006,.009)
      box(knob,m.rubber,0,.006,.009,.004,.005,.001,0)
      box(knob,m.white,0,.005,.010,.0015,.007,.001,0)
    }else if(x>.1){
      ring(knob,m.white,.006,.0007,.009)
      box(knob,m.white,0,0,.009,.007,.001,.001,0)
      box(knob,m.white,0,0,.009,.001,.007,.001,0)
    }else{
      for(let j=0;j<4;j++){
        const a=j*Math.PI/2
        box(knob,m.white,.004*Math.cos(a),.004*Math.sin(a),.009,.005,.003,.001,0).rotation.z=a+.65
      }
    }
    box(knob,m.white,0,.015,.01,.0017,.004,.001,0)
  }
  for(const s of [-1,1]){
    for(const i of [0,1]){
      const y=.01-i*.019
      for(const x of [.038,.061,.082])box(strip,m.slat,s*x,y,.004,.020,.017,.003,.001)
      for(const d of [-1,1]){
        box(strip,i?m.cool:m.heat,s*.038+d*.002,y,.006,.005,.0017,.001,0).rotation.z=(i?1:-1)*d*.59
      }
      for(const x of [.061,.082]){
        box(strip,m.white,s*x,y,.006,.008,.0011,.001,0)
        for(let j=-1;j<=1;j++)box(strip,m.white,s*x+j*.003,y+.001,.006,.0009,.004,.001,0).rotation.z=s*(i?.42:0)
      }
    }
  }
  box(strip,m.slat,0,-.029,.005,.029,.013,.005,.002)
  for(let i=0;i<3;i++){
    const a=2*Math.PI*i/3
    box(strip,m.red,.003*Math.sin(a),-.029-.003*Math.cos(a),.008,.011,.0016,.001,0).rotation.z=a
  }
}

// The switch faces and the Jeep emblem use separate pivots. The pad tilts
// towards the driver and rotates with the spoke underneath the fingertips.
function switches(steering,m){
  const pad=group(steering,-.118,-.013,.005)
  pad.rotation.set(-.405,.315,.16,'YXZ')
  box(pad,m.satin,0,0,-.003,.065,.047,.009,.004)
  box(pad,m.rubber,0,0,.001,.062,.044,.006,.003)
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,b=group(pad,.019*Math.sin(a),.013*Math.cos(a),.004)
    b.rotation.z=-a
    box(b,m.slat,0,0,0,.013,.010,.004,.002)
    for(const s of [-1,1])box(b,m.white,.0016*s,0,.0025,.0047,.0013,.001,0).rotation.z=-s*.66
  }
  box(pad,m.slat,0,0,.005,.018,.012,.004,.002)
  ring(pad,m.white,.0021,.00045,.0074)
  pad.children.at(-1).position.x=-.003
  box(pad,m.white,.0015,0,.0074,.0009,.004,.0006,0)
  for(const s of [-1,1])box(pad,m.white,.003,.0011*s,.0074,.0036,.00085,.0006,0).rotation.z=s*.64
  combine(pad)
  const cruise=group(steering,.118,-.013,.005)
  cruise.rotation.set(-.405,-.315,-.16,'YXZ')
  box(cruise,m.satin,0,0,-.003,.065,.047,.009,.004)
  box(cruise,m.rubber,0,0,.001,.062,.044,.006,.003)
  box(cruise,m.slat,-.012,0,.004,.026,.026,.004,.002)
  ring(cruise,m.white,.006,.00065,.0065)
  cruise.children.at(-1).position.x=-.012
  box(cruise,m.white,-.01,.002,.007,.008,.0014,.001,0).rotation.z=.76
  for(const s of [-1,1]){
    box(cruise,m.slat,.014,s*.008,.004,.021,.014,.004,.002)
    box(cruise,m.white,.014,s*.008,.0065,.007,.001,.001,0)
  }
  box(cruise,m.white,.014,.008,.0065,.001,.007,.001,0)
  combine(cruise)
}

export function wranglerCabin(rig){
  const m={
    rubber:finish('Soft black',0x101316,.03,.75),
    slat:finish('Graphite',0x33373e,.16,.54),
    edge:finish('Bevels',0x565b60,.4,.38),
    satin:finish('Satin silver',0xa2a9af,.64,.32),
    white:finish('Switch marks',0xd5e2ed,0,.56),
    red:finish('Hazard triangle',0xd51e0b,0,.39),
    cool:finish('Cold',0x318bea,0,.51),
    heat:finish('Hot',0xe9432e,0,.51)
  }
  m.red.liveEmission=true
  m.red.emissive.setHex(0xff331b)
  m.white.emissiveIntensity=2
  const trim=group(rig.body)
  trim.name='Wrangler dash fittings'
  const shift=wranglerTrim(rig,trim,m)
  vent(trim,m,-.609,1.289,-.127,.074,.02)
  vent(trim,m,-.17,1.295,-.093,.054,.24)
  vent(trim,m,.608,1.295,-.105,-.064,0)
  // Wide glass, rubber lip and the pair of narrow vents beneath the screen.
  const frame=group(trim,.05,1.294,-.075)
  frame.rotation.x=-.187
  box(frame,m.rubber,0,0,0,.353,.163,.059,.017)
  box(frame,m.edge,0,.012,.028,.341,.133,.009,.004)
  box(frame,m.rubber,0,.012,.032,.338,.13,.008,.004)
  for(const s of [-1,1]){
    for(const y of [-.062,-.071])box(frame,m.slat,.058*s,y,.031,.113,.003,.008,0)
    for(let j=0;j<9;j++)box(frame,m.slat,s*(.007+j*.013),-.066,.03,.0015,.02,.004,0)
    box(frame,m.satin,s*.056,-.064,.035,.034,.004,.003,.001)
  }
  climate(trim,m)
  switches(rig.steering,m)
  const screen=offRoadPages()
  const glass=group(rig.body,...frame.position.toArray())
  glass.rotation.copy(frame.rotation)
  panel(glass,screen.material,0,.012,.0365,.293,.116).name='Wrangler Off Road Pages'
  combine(trim)
  return (car,data,now,inside)=>{
    shift(car)
    m.red.emissiveIntensity=data.flash?1.35:.12+.21*data.night
    screen.update(car,data,now,inside)
  }
}
