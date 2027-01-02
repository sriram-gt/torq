import * as T from 'three'
import {box,group,disk,rim,combine,piece,coat} from './cabin-parts.js'

// Fine pebbled leather in tangent space. Lit by the same sky and dash
// lights as the switchgear so the grain follows the stitched panels.
function hide(){
  const n=128,data=new Uint8Array(n*n*4)
  let seed=171
  for(let i=0;i<data.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0
    data[i]=94+((seed>>>24)*.27)
    data[i+1]=94+((seed&255)*.27)
    data[i+2]=250;data[i+3]=255
  }
  const t=new T.DataTexture(data,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.repeat.set(5,3)
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=t.needsUpdate=true
  const m=coat(0x27272a,.035,.62)
  m.normalMap=t;m.name='Nappa leather'
  m.emissive.setRGB(.007,.007,.008)
  return m
}

function topstitch(parent,m,width,y,z){
  const n=Math.floor(width/.007)
  for(let i=0;i<n;i++)box(parent,m,(i-n/2+.5)*.007,y,z,.0046,.00085,.00072,0)
}

function wheelGrip(steering,m){
  const grip=group(steering)
  grip.name='Stitched leather grip'
  grip.rotation.x=-.274
  // Clear the spokes and leave the original centre and horn badge exposed.
  rim(grip,m.leather,0,0,0,.175,.0205)
  rim(grip,m.rubber,0,0,.014,.161,.00125)
  for(let j=0;j<144;j++){
    const a=j*Math.PI/72
    if(Math.abs(Math.sin(a))<.16||Math.sin(a)<-.95)continue
    const seam=box(grip,m.thread,.162*Math.cos(a),.162*Math.sin(a),.0165,.004,.001,.001,0)
    seam.rotation.z=a+Math.PI*.45
  }
  for(const angle of [.65,-.73,2.49,3.87]){
    const t=rim(grip,m.rubber,.175*Math.cos(angle),.175*Math.sin(angle),0,.0204,.0012)
    t.rotation.set(Math.PI/2,0,angle,'ZXY')
  }
  for(const s of [-1,1]){
    const arm=box(grip,m.satin,s*.037,-.114,.013,.007,.089,.015,.004)
    arm.rotation.z=-s*.16
    const band=box(grip,m.edge,s*.11,-.044,.009,.069,.004,.011,.002)
    band.rotation.z=s*.17
  }
  box(grip,m.satin,0,-.156,.02,.054,.009,.011,.004)
  combine(grip)
}

function door(trim,m,s){
  const card=group(trim,.708*s,1.13,.28)
  card.rotation.y=-s*1.54
  box(card,m.rubber,0,-.047,0,.575,.31,.032,.014)
  box(card,m.leather,0,.025,.012,.57,.14,.024,.011)
  box(card,m.slat,0,.099,.009,.565,.013,.036,.005)
  topstitch(card,m.thread,.55,.075,.0244)
  const offset=-s*.151
  box(card,m.edge,offset,.011,.026,.208,.076,.02,.01)
  box(card,m.rubber,offset,.012,.035,.203,.071,.017,.008)
  box(card,m.satin,offset,.018,.049,.113,.021,.016,.008)
  box(card,m.slat,offset+s*.078,.016,.047,.02,.029,.014,.005)
  box(card,m.red,offset+s*.078,.021,.054,.014,.004,.001,0)
  box(card,m.leather,-.04*s,-.094,.036,.383,.063,.071,.025)
  topstitch(card,m.thread,.278,-.086,.0718)
  box(card,m.rubber,-.042*s,-.029,.056,.187,.032,.035,.012)
  for(const dir of [-1,1]){
    box(card,m.rubber,-.042*s+dir*.091,-.045,.036,.028,.061,.06,.01)
    disk(card,m.edge,-.042*s+dir*.091,-.034,.066,.006,.003,6)
  }
}

function toggles(trim,m){
  const bank=group(trim,.001,1.052,-.043)
  bank.rotation.x=-.18
  box(bank,m.slat,0,0,-.018,.293,.103,.046,.016)
  box(bank,m.rubber,0,0,.003,.275,.087,.009,.004)
  box(bank,m.rubber,0,-.068,-.021,.29,.057,.054,.008)
  for(const s of [-1,1]){
    for(const i of [-1,1]){
      const x=s*.029,y=i*.018
      box(bank,m.edge,x,y,.009,.04,.03,.012,.003)
      const rocker=box(bank,m.slat,x,y,.016,.036,.023,.014,.004)
      rocker.rotation.x=.25
      for(const h of [-1,1])box(bank,m.white,x,y+.005*h,.0245,.012,.001,.001,0)
      for(const k of [-1,1])box(bank,m.white,x+.006*k,y,.0245,.001,.01,.001,0)
    }
    for(let i=0;i<3;i++){
      const x=s*(.063+i*.024)
      box(bank,m.edge,x,-.07,.002,.023,.035,.026,.004)
      box(bank,m.rubber,x,-.069,.012,.02,.029,.014,.002)
      box(bank,m.white,x,-.066,.019,.01,.0018,.001,0)
    }
  }
  box(bank,m.edge,0,0,.011,.009,.074,.007,.002)
  disk(bank,m.edge,-.096,0,.009,.03,.013)
  disk(bank,m.rubber,-.096,0,.018,.026,.012)
  ringLabel(bank,m,-.096,0,.025)
  box(bank,m.slat,.095,0,.012,.066,.046,.013,.006)
  for(let i=0;i<2;i++){
    box(bank,m.rubber,.095,.009*i-.005,.019,.023,.007,.005,.002)
    box(bank,m.edge,.095,.009*i-.005,.022,.018,.002,.002,0)
  }
}
function ringLabel(bank,m,x,y,z){
  rim(bank,m.satin,x,y,z,.019,.001)
  box(bank,m.white,x,y,z,.015,.002,.001,0)
  box(bank,m.white,x,y,z,.002,.015,.001,0)
}

export function wranglerTrim(rig,trim,m){
  m.leather=hide()
  m.thread=coat(0xc47d4e,.12,.47)
  m.thread.emissive.set(0x57220d)
  wheelGrip(rig.steering,m)
  door(trim,m,-1);door(trim,m,1)
  toggles(trim,m)
  // Split dash cap, grab rail, rubber grip and exposed Torx heads.
  box(trim,m.leather,.005,1.363,-.157,1.344,.04,.106,.018)
  topstitch(trim,m.thread,1.29,1.36,-.1034)
  box(trim,m.slat,.385,1.291,-.103,.307,.115,.031,.014)
  box(trim,m.rubber,.385,1.291,-.09,.299,.105,.024,.011)
  for(const s of [-1,1]){
    box(trim,m.satin,.383+.123*s,1.288,-.052,.036,.05,.082,.012)
    disk(trim,m.rubber,.383+.123*s,1.288,-.011,.01,.004)
    disk(trim,m.satin,.383+.123*s,1.288,-.008,.006,.003,6)
  }
  box(trim,m.leather,.383,1.288,-.029,.235,.042,.042,.017)
  for(const s of [-1,1]){
    // Speaker and defrost slots on either side of the dashboard.
    for(let j=0;j<7;j++)box(trim,m.rubber,s*.557,1.384,-.16-j*.008,.138,.002,.005,0)
    const pillar=group(trim,s*.642,1.508,-.04)
    pillar.rotation.x=.17
    box(pillar,m.leather,0,0,0,.037,.21,.036,.017)
    for(const y of [-.1,.1]){
      box(pillar,m.slat,s*.013,y,-.025,.056,.039,.082,.018)
      disk(pillar,m.edge,s*.012,y,.016,.008,.004,6)
    }
  }
  const bin=group(trim,-.38,1.284,-.155)
  bin.rotation.x=-.204
  for(const s of [-1,1]){
    rim(bin,m.edge,.094*s,0,0,.0508,.0027)
    rim(bin,m.rubber,.094*s,0,.003,.0487,.0015)
  }
  box(bin,m.leather,0,.059,.002,.305,.012,.061,.006)
  box(bin,m.rubber,0,-.055,0,.28,.012,.048,.005)
  const ignition=group(trim,-.179,1.179,-.062)
  disk(ignition,m.satin,0,0,0,.024,.012)
  disk(ignition,m.rubber,0,0,.008,.021,.012)
  rim(ignition,m.red,0,0,.014,.018,.001)
  ringLabel(ignition,m,0,0,.014)
  // Fit knobs over the original shifters. Only the transfer collar
  // moves through its three detents as the player changes drive mode.
  const lever=group(rig.body,-.08,.929,.017)
  lever.name='Transfer selector'
  const cap=group(lever)
  cap.rotation.x=-Math.PI/2
  disk(cap,m.leather,0,0,.052,.025,.044)
  disk(cap,m.edge,0,0,.075,.022,.005)
  disk(cap,m.rubber,0,0,.078,.019,.003)
  box(cap,m.white,0,0,.08,.002,.024,.001,0)
  for(const y of [-.011,0,.011])box(cap,m.white,0,y,.08,.012,.0016,.001,0)
  combine(cap)
  const mark=piece(lever,new T.SphereGeometry(.0031,12,8),m.thread,.008,.081,0)
  return c=>{
    const gate=c.lowRange?1:c.rearDrive?-1:0
    mark.position.z=.011*gate
    lever.rotation.x=gate*.067
  }
}
