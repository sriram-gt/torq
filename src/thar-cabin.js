import * as T from 'three'
import {coat,group,piece,box,oval,rim,disk,panel,batch} from './cabin-parts.js'
import {marking,decorate} from './thar-livery.js'
import {clamp,random,noise} from './world.js'

// Fine leatherette grain, with long shallow creases across each squab.
function seatMaterial(){
  const mat=coat(0x7c7762,.09,.35),n=256,rng=random(126)
  const pixels=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const grain=noise(i*.51,j*.51)+.52*(rng()-.5)
    const crease=Math.pow(1-Math.abs(noise(i*.094,j*.018)),9)
    const l=clamp(.954+.058*grain-.085*crease)*255
    const k=4*(j*n+i)
    pixels[k]=pixels[k+1]=pixels[k+2]=l
    pixels[k+3]=255
  }
  const map=new T.DataTexture(pixels,n,n)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  mat.map=mat.bumpMap=map
  mat.bumpScale=.00082
  return mat
}

// The right-hand-drive truck uses a steel instrument panel and a mechanical
// speedometer. Auxiliary dials and the gear indicator take their values from
// the same drivetrain as the HUD, with no digital navigation screen.
function instrument(parent,x,y,z,r,scale,name,read){
  const shell=coat(0x161815,.28,.36),bezel=coat(0x97998a,.69,.25)
  const face=marking(512,512,ctx=>{
    ctx.translate(256,256)
    ctx.fillStyle='#111619'
    ctx.beginPath();ctx.arc(0,0,256,0,Math.PI*2);ctx.fill()
    ctx.textAlign='center'
    const steps=(scale.length-1)*5
    for(let i=0;i<=steps;i++){
      const a=-2.21+4.42*i/steps
      ctx.save();ctx.rotate(a)
      ctx.fillStyle='#e7e4cb'
      ctx.fillRect(-3,-231,i%5?4:9,i%5?15:32)
      ctx.restore()
      if(i%5)continue
      ctx.fillStyle='#fffaea'
      ctx.font='bold '+(r>.06?35:53)+'px Arial'
      ctx.fillText(scale[i/5],164*Math.sin(a),13-164*Math.cos(a))
    }
    ctx.fillStyle='#cfceb5';ctx.font='bold '+(r>.06?24:37)+'px Arial'
    ctx.fillText(name,0,-64)
    if(r>.06){
      ctx.fillStyle='#050706';ctx.fillRect(-102,74,204,48)
      ctx.fillStyle='#ccc5a5';ctx.font='bold 24px Arial'
      ctx.fillText('M A H I N D R A',0,175)
      ctx.fillStyle='#ec5b39';ctx.beginPath();ctx.arc(-41,209,9,0,2*Math.PI);ctx.fill()
      ctx.fillStyle='#84bc94';ctx.beginPath();ctx.arc(41,209,9,0,2*Math.PI);ctx.fill()
    }
  },true)
  disk(parent,shell,x,y,z,r*1.16,.029,48)
  rim(parent,bezel,x,y,z+.015,r*1.054,r*.055)
  rim(parent,shell,x,y,z+.018,r,r*.037)
  panel(parent,face,x,y,z+.019,2*r,2*r)
  const needle=group(parent,x,y,z+.023)
  box(needle,coat(0xee5224),0,r*.309,0,.003,r*1.161,.002,0)
  disk(needle,bezel,0,0,.002,r*.103,.004,16)
  needle.name=name+' needle'
  let status,last
  if(r>.06){
    status=marking(256,64,()=>{},true)
    panel(parent,status,x,y-.382*r,z+.02,.788*r,.18*r)
  }
  return c=>{
    needle.rotation.z=2.21-4.42*clamp(read(c))
    if(!status)return
    const data=(c.gear<0?'R':c.gear||'N')+'   '+c.range
    if(data===last)return
    const ctx=status.map.image.getContext('2d')
    ctx.fillStyle='#090b0a';ctx.fillRect(0,0,256,64)
    ctx.fillStyle='#ffecbe';ctx.textAlign='center';ctx.font='bold 61px monospace'
    ctx.fillText(data,128,53);status.map.needsUpdate=true
    last=data
  }
}

export function tharCabin(root){
  const dash=group(root),wheel=group(root,.402,1.569,-.218),R=.221
  const olive=coat(0x535544,.25,.46),edge=coat(0x33382f,.19,.47),vinyl=seatMaterial()
  const pad=coat(0x343736),black=coat(0x13171a),alloy=coat(0xb2b1a0,.74,.31),steel=coat(0x83857e,.68,.28)
  const brass=coat(0xad935b,.51,.33),ebony=coat(0x242725,.22,.24),welt=coat(0xaba28b)
  const red=coat(0x9f2f1d,.17,.22),yellow=coat(0xffc446)
  const tube=(p,m,path,r)=>piece(p,new T.TubeGeometry(new T.CatmullRomCurve3(
    path.map(v=>new T.Vector3(...v))),28,r,10),m,0,0,0)
  function stud(x,y,z){
    disk(dash,edge,x,y,z,.009,.003,16)
    disk(dash,alloy,x,y,z+.003,.006,.005,6)
    box(dash,black,x,y,z+.006,.008,.0015,.001,0).rotation.z=(x+y)*29
  }
  const face=-.507
  // Rolled fascia and lower return with a recessed passenger glove box.
  box(dash,olive,0,1.471,-.555,1.722,.351,.096,.027)
  box(dash,olive,0,1.65,-.571,1.729,.047,.16,.018)
  box(dash,edge,0,1.617,face+.002,1.69,.016,.019,.006)
  box(dash,edge,0,1.302,face,1.695,.028,.044,.008)
  box(dash,olive,0,1.726,-.724,1.664,.132,.042,.009).rotation.x=.175
  box(dash,black,0,1.798,-.729,1.666,.014,.027,.005)
  const logo=marking(512,100,g=>{
    g.textAlign='center';g.font='900 83px Arial'
    g.fillStyle='#393a30';g.fillText('W I L L Y S',256,86)
    g.fillStyle='#868778';g.fillText('W I L L Y S',256,78)
    g.fillStyle='#545543';g.fillText('W I L L Y S',256,82)
  })
  panel(dash,logo,-.096,1.73,-.698,.302,.061).rotation.x=.175
  box(dash,black,-.434,1.421,face+.006,.389,.194,.019,.009)
  box(dash,olive,-.434,1.421,face+.017,.378,.185,.02,.009)
  disk(dash,alloy,-.434,1.472,face+.045,.019,.036)
  disk(dash,black,-.434,1.472,face+.064,.008,.004)
  for(const x of [-.554,-.317]){
    box(dash,edge,x,1.334,face+.03,.075,.033,.013,.006)
    disk(dash,steel,x,1.341,face+.043,.008,.082).rotation.y=1.571
  }
  tube(dash,ebony,[[-.656,1.513,face],[-.65,1.611,-.441],[-.59,1.636,-.397],
    [-.361,1.636,-.397],[-.304,1.603,-.438],[-.302,1.553,face]],.018)
  for(const [x,y] of [[-.656,1.514],[-.302,1.553]]){
    box(dash,edge,x,y,face+.014,.073,.083,.022,.008)
    for(const d of [-1,1])stud(x+d*.025,y,face+.028)
  }
  for(const x of [-.811,-.682,-.215,.257,.752,.822]){
    for(const y of [1.343,1.59])stud(x,y,face+.006)
  }
  const meters=[
    instrument(dash,-.08,1.457,face+.015,.092,[0,20,40,60,80,100,120,140],'km/h',c=>Math.abs(c.speed)*3.6/140),
    instrument(dash,.113,1.516,face+.014,.043,[0,1,2,3,4,5],'RPM',c=>c.rpm/5000),
    instrument(dash,.113,1.396,face+.014,.04,[0,2,4,6],'OIL',c=>.28+c.rpm/8600)
  ]
  for(const [i,x] of [.211,.307,.573,.685].entries()){
    disk(dash,steel,x,1.459,face+.009,.023,.022)
    disk(dash,black,x,1.459,face+.03,.013,.052)
    disk(dash,i===3?red:ebony,x,1.459,face+.064,.023,.022)
    disk(dash,alloy,x,1.459,face+.077,.007,.006)
  }
  for(let i=0;i<3;i++){
    disk(dash,black,-.14+i*.059,1.594,face,.012,.013)
    disk(dash,[red,yellow,olive][i],-.14+i*.059,1.594,face+.009,.008,.009)
  }
  const plaque=marking(384,152,g=>{
    g.fillStyle='#282820';g.fillRect(0,0,384,152)
    g.strokeStyle='#d2c9aa';g.strokeRect(6,6,372,140)
    g.fillStyle='#ebe5cf';g.textAlign='center';g.font='bold 40px Arial'
    g.fillText('TRANSFER CASE',192,49);g.font='bold 32px monospace'
    g.fillText('2H   —   4H   —   4L',192,92);g.font='20px Arial'
    g.fillText('SHIFT AT WALKING SPEED',192,130)
  })
  panel(dash,plaque,.665,1.551,face+.005,.203,.069)
  // Three thin brushed spokes, steel column, dished horn button and stalks.
  wheel.name='Thar steering wheel'
  wheel.rotation.x=-.51
  rim(wheel,ebony,0,0,0,R,.011)
  rim(wheel,edge,0,0,-.007,R,.005)
  disk(wheel,ebony,0,0,-.021,.033,.105)
  disk(wheel,alloy,0,0,.03,.034,.011)
  disk(wheel,ebony,0,0,.039,.03,.012)
  const badge=marking(320,100,g=>{
    g.fillStyle='#f6f2e8';g.font='bold italic 81px Arial';g.textAlign='center';g.fillText('THAR',160,82)
  })
  panel(wheel,badge,0,0,.046,.049,.016)
  for(let i=0;i<3;i++){
    const spoke=group(wheel);spoke.rotation.z=2.0944*i+.12
    disk(spoke,steel,0,.122,-.006,.006,.204,16).rotation.x=1.62
    disk(spoke,ebony,0,.03,-.011,.009,.037,16).rotation.x=1.62
    disk(spoke,alloy,0,.211,-.002,.007,.02,16).rotation.x=1.62
    batch(spoke)
  }
  tube(dash,black,[[.402,1.203,-.561],[.402,1.328,-.454],[.402,1.527,-.273]],.031)
  disk(dash,ebony,.402,1.45,-.333,.054,.107).rotation.x=-.611
  for(const s of [-1,1]){
    tube(dash,steel,[[.402,1.451,-.322],[.402+s*.084,1.471,-.326],[.402+s*.161,1.494,-.326]],.006)
    disk(dash,black,.402+s*.161,1.494,-.326,.013,.049).rotation.y=1.57
  }
  // Ribbed rubber over the foot wells, with three individual metal pedals.
  box(dash,black,0,1.212,-.55,1.682,.154,.098,.009)
  box(dash,black,0,1.076,-.061,1.646,.061,1.276,.014)
  for(const s of [-1,1]){
    box(dash,pad,s*.456,1.119,-.238,.578,.026,.624,.014)
    for(let i=-14;i<=14;i++){
      box(dash,black,s*.456+i*.018,1.133,-.269,.009,.006,.537,.002)
    }
    box(dash,olive,s*.811,1.276,-.028,.039,.397,1.094,.023)
    box(dash,edge,s*.787,1.457,-.029,.033,.03,1.076,.014)
    box(dash,ebony,s*.786,1.372,.083,.031,.101,.181,.016)
    box(dash,steel,s*.766,1.394,.081,.016,.02,.147)
    tube(dash,edge,[[s*.796,1.335,-.343],[s*.744,1.32,-.305],
      [s*.744,1.32,-.076],[s*.796,1.335,-.058]],.015)
    for(let i=0;i<5;i++)disk(dash,steel,s*.79,1.374,-.138+i*.108,.006,.013,6).rotation.y=1.57
    // Flat olive vinyl cushions with rolled seams and the exposed hinge frame.
    const x=s*.402
    for(const k of [-1,1]){
      const a=x+k*.222
      box(dash,steel,a,1.12,.202,.044,.031,.52,.007)
      tube(dash,edge,[[a,1.105,.014],[a,1.166,.035],[a,1.166,.395],
        [a,1.236,.451],[a,1.558,.492]],.014)
      disk(dash,alloy,a,1.23,.417,.024,.039).rotation.y=1.57
      tube(dash,welt,[[a,1.216,.389],[a,1.237,.318],[a,1.243,.071],
        [a,1.223,-.023],[a,1.206,-.042]],.004)
    }
    box(dash,vinyl,x,1.193,.196,.516,.112,.491,.049).rotation.x=.033
    box(dash,vinyl,x,1.447,.442,.536,.528,.112,.05).rotation.x=.124
    for(const k of [-1,1]){
      for(let j=0;j<18;j++){
        const z=.021+.019*j
        box(dash,welt,x+k*.208,1.2497-(z-.196)*.033,z,.0016,.0015,.011,0)
        const y=1.282+.021*j
        box(dash,welt,x+k*.202,y,.384+(y-1.447)*.125,.0016,.012,.002,0)
      }
    }
    for(const k of [-1,1]){
      tube(dash,welt,[[x+k*.239,1.253,.38],[x+k*.239,1.536,.407],
        [x+k*.221,1.659,.43],[x+k*.175,1.686,.432],[x,1.686,.432]],.004)
      box(dash,edge,x+k*.219,1.432,.488,.037,.456,.019).rotation.x=.123
    }
    box(dash,black,s*.104,1.251,.278,.049,.115,.044,.014)
    box(dash,red,s*.104,1.308,.28,.033,.013,.034,.005)
  }
  const pedals=[]
  for(const [label,x,w,h] of [['Clutch',.249,.067,.087],['Brake',.457,.076,.088],['Accelerator',.647,.054,.133]]){
    const pivot=group(root,x,1.307,-.526)
    pivot.name=label+' pedal'
    tube(pivot,steel,[[0,0,0],[0,-.079,.062],[0,-.09,.119]],.008)
    box(pivot,steel,0,-.094,.122,w,h,.021,.009).rotation.x=-.275
    for(let j=-2;j<=2;j++)box(pivot,black,j*w/6,-.095,.135,.006,h*.87,.006,.001).rotation.x=-.275
    batch(pivot)
    pedals.push(pivot)
  }
  box(dash,black,0,1.138,-.06,.293,.111,.875,.043)
  const selectors=[]
  for(const main of [true,false]){
    const x=main?-.054:.072,z=main?-.198:-.094
    disk(dash,edge,x,1.191,z,.075,.018).rotation.x=1.57
    for(let i=0;i<5;i++){
      disk(dash,pad,x,1.202+i*.012,z,.068-i*.01,.013,24).rotation.x=1.57
    }
    const stick=group(root,x,1.231,z),h=main?.247:.148
    stick.name=main?'Gear lever':'Transfer lever'
    disk(stick,steel,0,h*.49,0,.009,h).rotation.x=1.571
    disk(stick,black,0,h-.047,0,.013,.055).rotation.x=1.571
    oval(stick,main?red:ebony,0,h,0,.029,.04,.029)
    rim(stick,brass,0,h+.015,0,.026,.0019).rotation.x=1.571
    if(main){
      const pattern=marking(160,160,g=>{
        g.textAlign='center';g.font='bold 43px Arial';g.fillStyle='#ffefd4'
        g.fillText('1 3 5',80,41);g.fillText('2 4 R',80,152)
        g.fillRect(34,76,92,7)
        for(const x of [34,79,124])g.fillRect(x,49,6,61)
      })
      panel(stick,pattern,0,h+.036,.014,.031,.03).rotation.x=-1.07
    }
    batch(stick)
    selectors.push(stick)
  }
  tube(dash,black,[[-.06,1.164,.241],[-.06,1.247,.145],[-.06,1.287,.019]],.016)
  disk(dash,steel,-.06,1.287,.018,.009,.014)
  batch(dash)
  const livery=decorate(root)
  let previous
  return {wheel,R,update(c,inside,now,input={}){
    for(const meter of meters)meter(c)
    const dt=previous===undefined?1:Math.min((now-previous)/1000,.12)
    previous=now
    const follow=1-Math.exp(-dt*22)
    const [shift,transfer]=selectors
    const gear=c.gear===-1?6:c.gear
    // The simulation shifts automatically. Pass the lever through neutral
    // as the clutch opens, then let it settle into the selected gate.
    const clutch=Math.sin(Math.PI*clamp(c.shiftTime/.32))
    const row=gear ? .19-.19*Math.floor((gear-1)/2) : 0
    const slot=gear ? (gear%2 ? -.105 : .32) : .09
    if(c.shiftTime<.21)shift.rotation.z+=(row-shift.rotation.z)*follow
    shift.rotation.x+=(slot+(.09-slot)*clutch-shift.rotation.x)*follow
    const range=c.lowRange ? .46 : c.rearDrive ? -.21 : .087
    transfer.rotation.x+=(range-transfer.rotation.x)*follow
    const gas=input.gas||0,braking=gas*c.speed<-.12
    const travel=[.31*clutch,braking ? .26*Math.abs(gas) : 0,braking ? 0 : .214*Math.abs(gas)]
    for(let i=0;i<3;i++)pedals[i].rotation.x+=(travel[i]-pedals[i].rotation.x)*follow
    livery(c)
  }}
}
