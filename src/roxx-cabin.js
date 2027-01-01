import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {group,box,oval,rim,disk,panel,piece} from './cabin-parts.js'
import {roxxInstruments} from './roxx-instruments.js'
import {seatInsert,trimSeat,upholstery} from './roxx-upholstery.js'
import {random} from './world.js'

const tau=Math.PI*2,driver=.411
// Bake the local transforms of fixed hardware once. Only the steering
// column, pedal arms and selectors need independent animation pivots.
function combine(root){
  root.updateMatrixWorld(true)
  const local=new T.Matrix4().copy(root.matrixWorld).invert()
  const sets=new Map()
  root.traverse(o=>{
    if(!o.isMesh)return
    const geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(local,o.matrixWorld))
    if(!sets.has(o.material))sets.set(o.material,[])
    sets.get(o.material).push(geometry)
  })
  root.clear()
  for(const [m,parts] of sets){
    const mesh=piece(root,mergeGeometries(parts),m,0,0,0)
    mesh.name=m.name
  }
}
function materials(){
  const n=128,pixels=new Uint8Array(n*n*4),rng=random(54127)
  for(let i=0;i<pixels.length;i+=4){
    const v=188+67*rng()
    pixels[i]=pixels[i+1]=pixels[i+2]=v
    pixels[i+3]=255
  }
  const grain=new T.DataTexture(pixels,n,n)
  grain.colorSpace=T.SRGBColorSpace
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter
  grain.magFilter=T.LinearFilter
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.repeat.set(4,2)
  grain.needsUpdate=true
  function mat(name,color,metalness=0,roughness=.67,map=null){
    const emissive=new T.Color(color).multiplyScalar(.085)
    const m=new T.MeshStandardMaterial({color,metalness,roughness,emissive,map})
    m.name='ROXX · '+name
    return m
  }
  const red=mat('Hazard switch',0x74170c)
  red.emissive.setHex(0xff2405)
  const ambient=mat('Light guides',0x677786,.27,.38)
  ambient.emissive.setHex(0x70b5ee)
  red.liveEmission=ambient.liveEmission=true
  const insert=mat('Perforated hide',0xe6d8bf,0,.76,seatInsert())
  insert.bumpMap=insert.map
  insert.bumpScale=.00038
  const blue=mat('Temperature scale',0x265d98)
  blue.emissive.setHex(0x0366e9)
  return {
    soft:mat('Grained dash',0x292c32,.025,.66,grain),
    insert,ambient,release:mat('Belt release',0x8e241a),
    hide:mat('Ivory hide',0xe2d7c4,0,.78,grain),
    bone:mat('Sandstone trim',0xc6b79f,.03,.61),
    rubber:mat('Graphite',0x14171c,.02,.76),
    plastic:mat('Switchgear',0x343943,.08,.52),
    piano:mat('Piano black',0x111621,.24,.24),
    aluminum:mat('Matt aluminium',0x929ca6,.65,.37),
    chrome:mat('Brightwork',0xd4dce6,.75,.23),
    felt:mat('Carpet',0x171920,0,.94,grain),red,blue
  }
}

// A small shared atlas keeps the steering switches, console and builder
// plate legible without a separate draw call for every button.
function legends(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const g=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const m=new T.MeshBasicMaterial({map,transparent:false,alphaTest:.42,color:0xc2cbd2,side:T.DoubleSide})
  m.name='ROXX · Legends'
  const rows=[
    ['−','+','<','>','OK','↩','◉','♬'],
    ['RES','SET','CAN','LIM','VOL','AIRBAG','◀','▶'],
    ['AUTO','A/C','↺','OFF','P','R','N','D'],
    ['USB','12V','4L','4H','2H','△','⏻','❄']
  ]
  g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
  for(const [j,row] of rows.entries())for(const [i,value] of row.entries()){
    g.font='bold '+(value.length>2?32:48)+'px "Segoe UI",sans-serif'
    g.fillText(value,128*i+64,80*j+40,115)
  }
  g.font='bold 72px "Bahnschrift",sans-serif'
  g.fillStyle='#22252d';g.fillText('MAHINDRA  &  MAHINDRA',512,378,948)
  g.font='600 49px "Bahnschrift",sans-serif'
  g.fillText('T H A R     /     R O X X     ·     4 × 4',512,462)
  function label(parent,id,x,y,z,w,h,angle=0){
    const geo=new T.PlaneGeometry(w,h),uv=geo.attributes.uv
    const plate=id===32
    for(let k=0;k<uv.count;k++){
      const u=uv.getX(k),v=uv.getY(k)
      uv.setXY(k,plate?u:(id%8+u)/8,plate?v*.375:1-((id>>3)+1-v)*80/512)
    }
    piece(parent,geo,m,x,y,z).rotation.x=angle
  }
  return label
}

function strip(parent,m,points,r){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return piece(parent,new T.TubeGeometry(curve,Math.max(8,3*points.length),r,8),m,0,0,0)
}

function airvent(parent,m,x,y,z,r){
  const vent=group(parent,x,y,z)
  disk(vent,m.rubber,0,0,-.014,r+.011,.056,48)
  rim(vent,m.piano,0,0,.013,r+.003,.009)
  rim(vent,m.chrome,0,0,.019,r,.0039)
  rim(vent,m.aluminum,0,0,.013,r-.005,.003)
  disk(vent,m.rubber,0,0,.007,r-.006,.005)
  for(let j=-3;j<=3;j++){
    const v=j*r*.212,width=2*Math.sqrt((r-.008)**2-v*v)
    box(vent,m.plastic,0,v,.014,width,.004,.009,0).rotation.x=.27
    box(vent,m.aluminum,0,v+.001,.019,width,.0014,.001,0)
  }
  disk(vent,m.piano,0,0,.021,.011,.012)
  rim(vent,m.chrome,0,0,.028,.009,.0016)
}

function knob(parent,m,x,y,z,r){
  disk(parent,m.rubber,x,y,z,r,.026)
  rim(parent,m.chrome,x,y,z+.012,r-.002,.0021)
  disk(parent,m.piano,x,y,z+.014,r-.005,.005)
  for(let i=0;i<28;i++){
    const a=tau*i/28
    box(parent,m.plastic,x+Math.sin(a)*r,y+Math.cos(a)*r,z-.002,.0022,.002,.015,0).rotation.z=-a
  }
}

function dashboard(root,m,screen,label){
  // The ROXX shell has glass but no dash. Fit the two upper pads beneath
  // the cowl and bury their front edges against the firewall.
  box(root,m.rubber,0,.957,-.602,1.584,.681,.098,.023)
  box(root,m.bone,0,1.046,-.528,1.564,.315,.19,.038)
  box(root,m.soft,0,1.228,-.55,1.562,.202,.211,.037)
  for(const side of [-1,1]){
    box(root,m.piano,side*.396,1.128,-.438,.443,.016,.012,.005)
    box(root,m.ambient,side*.396,1.13,-.431,.436,.0033,.003,.001)
  }
  for(const side of [-1,1]){
    const x=side*.406
    for(let j=-8;j<=8;j++){
      box(root,m.rubber,x+j*.022,1.329,-.568,.017,.003,.027,0)
    }
    airvent(root,m,side*.65,1.213,-.432,.051)
  }
  // Twin stitched seams, with a break for the centre stack.
  for(let j=0;j<2;j++){
    for(let i=0;i<43;i++)box(root,m.bone,-.618+i*.0103,1.27+.004*j,-.444,.0063,.00115,.001,0)
  }
  box(root,m.rubber,-.399,1.189,-.443,.402,.093,.023,.011)
  for(const side of [-1,1])box(root,m.soft,-.399+side*.159,1.18,-.414,.044,.047,.075,.014)
  box(root,m.soft,-.399,1.18,-.377,.359,.042,.054,.019)
  box(root,m.aluminum,-.565,1.079,-.431,.174,.058,.014,.007)
  label(root,32,-.565,1.079,-.423,.151,.041)
  for(const u of [-1,1])for(const v of [-1,1])disk(root,m.chrome,-.565+u*.077,1.079+v*.02,-.422,.0028,.004,6)
  box(root,m.rubber,-.416,.975,-.431,.432,.132,.015,.006)
  box(root,m.bone,-.416,.974,-.427,.424,.124,.022,.006)
  box(root,m.aluminum,-.416,1.015,-.412,.051,.017,.012,.004)

  // The hood and its lower lip surround the LCD behind the steering rim.
  const pod=group(root,driver,1.244,-.447)
  pod.rotation.x=-.23
  box(pod,m.plastic,0,0,-.022,.355,.169,.088,.034)
  box(pod,m.rubber,0,0,.003,.329,.147,.056,.026)
  box(pod,m.piano,0,0,.026,.287,.122,.02,.009)
  panel(pod,screen.dash,0,0,.037,.251,.101)
  box(pod,m.soft,0,.082,.011,.333,.024,.135,.011)
  for(const s of [-1,1]){
    box(pod,m.soft,s*.164,.011,.01,.04,.144,.103,.018).rotation.z=s*.17
  }
  strip(pod,m.aluminum,[[-.177,-.039,.062],[-.151,.056,.063],[-.111,.075,.069],[0,.076,.069],[.111,.075,.069],[.151,.056,.063],[.177,-.039,.062]],.0035)
  const console=group(root,0,1.273,-.437)
  console.rotation.x=-.14
  box(console,m.rubber,0,-.016,-.031,.359,.253,.124,.027)
  box(console,m.aluminum,0,-.017,.022,.315,.191,.034,.012)
  box(console,m.piano,0,-.016,.027,.306,.182,.032,.01)
  panel(console,screen.centre,0,.005,.044,.278,.125)
  box(console,m.plastic,0,-.084,.044,.281,.036,.009,.004)
  knob(console,m,0,-.082,.051,.014)
  label(console,30,0,-.082,.069,.017,.015)
  for(const side of [-1,1])for(let i=1;i<=3;i++){
    const x=side*(.014+.032*i)
    box(console,m.rubber,x,-.082,.049,.03,.017,.01,.002)
    label(console,side===1?i+1:5+i,x,-.082,.055,.022,.012)
  }
  const stack=group(root,0,1.057,-.401)
  stack.rotation.x=-.172
  box(stack,m.rubber,0,-.074,-.036,.302,.395,.1,.028)
  for(const side of [-1,1]){
    box(stack,m.aluminum,side*.147,-.106,-.003,.017,.31,.039,.006)
    airvent(stack,m,.089*side,.046,.019,.056)
    knob(stack,m,side*.087,-.074,.023,.027)
    const x=side*.087
    for(let i=-8;i<=8;i++){
      const angle=i*.26
      box(stack,i>5?m.bone:m.blue,x+.018*Math.sin(angle),-.074+.018*Math.cos(angle),.04,.0021,.003,.001,0).rotation.z=-angle
    }
    label(stack,side>0?31:30,x,-.074,.041,.026,.02)
  }
  for(let j=0;j<2;j++)for(let i=0;i<4;i++){
    const x=-.0435+.029*i,y=-.06-.028*j
    box(stack,m.plastic,x,y,.02,.027,.024,.012,.002)
    label(stack,j?i+16:[7,4,5,31][i],x,y,.027,.024,.013)
  }
  for(let i=-3;i<=3;i++){
    const x=i*.032
    box(stack,m.piano,x,-.142,.023,.028,.034,.014,.003)
    box(stack,i?m.aluminum:m.red,x,-.148,.036,.022,.012,.024,.003).rotation.x=.16
    if(!i)label(stack,29,x,-.136,.032,.022,.019)
  }
  for(let i=0;i<2;i++){
    box(stack,m.plastic,-.091+i*.047,-.192,.016,.041,.037,.008,.004)
    box(stack,m.rubber,-.091+i*.047,-.199,.022,.024,.008,.006,.002)
    label(stack,24+i,-.091+i*.047,-.183,.022,.027,.015)
  }
}

function steering(root,m,label){
  const wheel=group(root,driver,1.21,-.281)
  wheel.name='ROXX steering wheel'
  wheel.rotation.x=-.34
  // Flat-bottom rim. The leather, two switch packs, bright trim and twin
  // peaks are on one pivot. Stalks and the column remain stationary.
  const ring=new T.TorusGeometry(.179,.0195,18,100)
  const p=ring.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),radius=Math.hypot(x,y)
    const flat=Math.max(0,-y/radius-.857)
    p.setY(i,y+.14*flat)
  }
  ring.computeVertexNormals()
  piece(wheel,ring,m.soft,0,0,0)
  for(const side of [-1,1]){
    oval(wheel,m.soft,side*.145,.068,.004,.025,.048,.021).rotation.z=-side*.54
    const bank=group(wheel,side*.116,-.004,.002)
    bank.rotation.z=-side*.1
    box(bank,m.rubber,0,0,-.007,.128,.081,.048,.018)
    box(bank,m.aluminum,0,.004,.018,.086,.07,.017,.008)
    box(bank,m.piano,0,.004,.022,.08,.063,.015,.007)
    const labels=side===1?[8,9,10,11,12,7]:[3,1,4,5,2,0]
    for(let i=0;i<6;i++){
      const x=(i%2-.5)*.035,y=.023-Math.floor(i/2)*.019
      if(i===(side===1?3:2))continue // Split thumb roller occupies this recess.
      box(bank,m.rubber,x,y,.03,.032,.017,.008,.002)
      label(bank,labels[i],x,y,.035,.022,.012)
    }
    strip(wheel,m.rubber,[[side*.088,-.032,-.008],[side*.066,-.09,-.005],[side*.043,-.157,-.002]],.014)
    strip(wheel,m.aluminum,[[side*.074,-.048,.011],[side*.054,-.102,.009],[side*.037,-.137,.009],[0,-.14,.007]],.0051)
  }
  box(wheel,m.piano,0,-.014,.011,.178,.149,.068,.032)
  box(wheel,m.soft,0,-.014,.026,.168,.147,.066,.032)
  box(wheel,m.soft,0,-.052,.02,.139,.087,.06,.026)
  label(wheel,13,0,-.054,.0596,.037,.015)
  for(const side of [-1,1]){
    strip(wheel,m.plastic,[[side*.072,.03,.055],[side*.067,-.036,.057],[side*.052,-.068,.047]],.0021)
    for(let k=0;k<3;k++)box(wheel,m.plastic,side*(.044+k*.004),-.014,.0595,.001,.009-k*.001,.001,0)
    // Thumb wheels have a ribbed edge between the upper and lower keys.
    const thumb=group(wheel,side*.137,.001,.038)
    disk(thumb,m.chrome,0,0,0,.0064,.027,16).rotation.y=Math.PI/2
    for(let i=-4;i<=4;i++)box(thumb,m.rubber,.0026*i,0,.005,.001,.008,.003,0)
  }
  for(const side of [-1,1]){
    const shape=new T.Shape()
    shape.moveTo(.002,.006);shape.lineTo(.034,.033);shape.lineTo(.028,.006)
    shape.quadraticCurveTo(.025,-.006,.018,.002)
    shape.lineTo(.013,.008);shape.lineTo(.003,.002);shape.closePath()
    const logo=new T.ExtrudeGeometry(shape,{depth:.002,bevelThickness:.00085,bevelSize:.00062,bevelSegments:2})
    // Mirror the wing about its vertical axis, keeping front faces outward.
    if(side<0)logo.rotateY(Math.PI)
    piece(wheel,logo,m.chrome,0,-.015,side<0?.063:.061)
  }
  for(let i=0;i<99;i++){
    const a=tau*i/99,c=Math.cos(a),s=Math.sin(a)
    if((Math.abs(c)>.885&&s<.38)||s<-.85)continue
    box(wheel,m.bone,c*.165,s*.165,.014,.0046,.0011,.001,0).rotation.z=a+Math.PI/2
  }
  combine(wheel)
  return wheel
}

function cabinTrim(root,m,label){
  box(root,m.felt,0,.635,.58,1.584,.079,2.428,.024)
  box(root,m.felt,0,.915,1.641,1.455,.091,.647,.02)
  box(root,m.felt,0,.721,-.485,1.582,.193,.172,.045).rotation.x=.22
  disk(root,m.rubber,driver,1.146,-.377,.061,.213).rotation.x=-.34
  for(const side of [-1,1]){
    disk(root,m.rubber,driver+side*.132,1.18,-.365,.008,.193).rotation.y=Math.PI*.5
    disk(root,m.plastic,driver+side*.192,1.18,-.365,.015,.076).rotation.y=Math.PI*.5
    disk(root,m.aluminum,driver+side*.203,1.18,-.365,.0153,.003).rotation.y=Math.PI*.5
  }
  // Console, range lever, twin cup wells and rear duct housing.
  box(root,m.rubber,0,.768,.053,.292,.218,1.008,.041)
  box(root,m.aluminum,0,.877,-.054,.265,.031,.611,.014)
  box(root,m.piano,0,.89,-.054,.252,.023,.597,.011)
  box(root,m.hide,0,.941,.339,.27,.124,.352,.045)
  for(const s of [-1,1]){
    const x=s*.057
    disk(root,m.rubber,x,.904,.074,.046,.006).rotation.x=-Math.PI/2
    rim(root,m.aluminum,x,.908,.074,.046,.0025).rotation.x=-Math.PI/2
    disk(root,m.rubber,x,.913,-.179,.049,.034).rotation.x=-Math.PI/2
    for(let k=0;k<4;k++)rim(root,m.soft,x,.926+k*.009,-.179,.043-k*.008,.007).rotation.x=-Math.PI/2
  }
  for(let j=0;j<4;j++)label(root,20+j,.106,.903,-.226+.026*j,.016,.017,-Math.PI/2)
  for(let j=0;j<3;j++)label(root,26+j,-.108,.903,-.22+.034*j,.022,.016,-Math.PI/2)
  // Pillars line the existing frame without concealing the windshield.
  box(root,m.soft,0,1.796,-.372,1.536,.079,.175,.019)
  for(const s of [-1,1]){
    box(root,m.soft,s*.755,1.527,-.496,.068,.54,.08,.018).rotation.x=.428
    box(root,m.soft,s*.758,1.802,.669,.087,.091,2.024,.014)
    box(root,m.rubber,s*.772,1.398,.547,.064,.804,.139,.014)
    box(root,m.soft,s*.384,1.766,-.323,.397,.047,.172,.011).rotation.x=-.13
    strip(root,m.bone,[[s*.738,1.389,-.503],[s*.699,1.414,-.468],[s*.692,1.497,-.429],[s*.699,1.589,-.391],[s*.739,1.622,-.393]],.014)
    box(root,m.rubber,s*.774,.951,.437,.064,.629,2.033,.026)
    for(const z of [-.022,.941]){
      box(root,m.soft,s*.748,1.211,z+.025,.078,.102,.82,.02)
      box(root,m.hide,s*.741,1.093,z,.073,.165,.842,.021)
      box(root,m.soft,s*.702,1.027,z,.134,.067,.629,.026)
      box(root,m.rubber,s*.711,1.169,z-.207,.057,.063,.194,.022)
      box(root,m.chrome,s*.678,1.175,z-.203,.021,.023,.15,.009)
      for(let k=0;k<(z<0?4:1);k++){
        box(root,m.plastic,s*(.656+.032*(k%2)),1.064,z-.171+.048*Math.floor(k/2),.026,.014,.037,.004).rotation.x=-.11
      }
      box(root,m.felt,s*.698,.817,z+.02,.107,.147,.513,.026)
      disk(root,m.plastic,s*.729,.854,z-.325,.081,.034).rotation.y=Math.PI*.5
      rim(root,m.aluminum,s*.71,.854,z-.325,.077,.0026).rotation.y=Math.PI*.5
      for(let i=-5;i<=5;i++)box(root,m.rubber,s*.707,.854+.011*i,z-.325,.003,.005,.13-.0018*i*i,0)
    }
    // Bolsters and piped seams sit below the driver's eye. No seat geometry
    // enters the near plane when the camera turns to inspect a side mirror.
    const seat=group(root,s*driver,.75,.287)
    box(seat,m.plastic,0,.021,.035,.451,.132,.447,.047)
    box(seat,m.hide,0,.116,.012,.456,.128,.49,.052)
    box(seat,m.hide,0,.406,.245,.455,.625,.145,.068).rotation.x=.145
    for(const u of [-1,1]){
      box(seat,m.bone,u*.208,.144,.019,.096,.139,.484,.042)
      box(seat,m.hide,u*.191,.402,.184,.096,.542,.18,.045).rotation.x=.145
      box(seat,m.bone,u*.148,.402,.105,.006,.472,.015,.002).rotation.x=.145
      disk(seat,m.chrome,u*.07,.749,.3,.009,.144).rotation.x=-Math.PI/2
    }
    trimSeat(seat,m)
    box(seat,m.hide,0,.804,.305,.295,.198,.14,.042)
    box(seat,m.release,s*-.263,.19,.133,.034,.028,.058,.005)
  }
  box(root,m.hide,0,.983,1.189,1.342,.182,.428,.055)
  box(root,m.bone,0,1.197,1.426,1.343,.476,.153,.059).rotation.x=.139
  for(const x of [-.455,0,.455]){
    box(root,m.insert,x,1.202,1.378,.432,.462,.146,.049).rotation.x=.139
    box(root,m.hide,x,x?1.497:1.451,1.442,.238,.145,.117,.03)
  }
}

// The supplied shell uses an opaque inward-facing liner immediately behind
// the windscreen. Remove the four faces and the inner seam after wiper
// and fixed tyre removal. The factory tint remains translucent from outside.
// The shared shell material also carries bumper, sill and mirror details.
function openWindscreen(shell){
  if(!shell)return
  const g=shell.geometry,idx=g.index.array
  const visible=new idx.constructor(idx.length-36)
  let first=0,offset=0
  for(const [start,end] of [[7748,7754],[14511,14513],[14525,14529]]){
    if(end*3>idx.length)throw Error('Check ROXX windscreen face ranges')
    visible.set(idx.subarray(first,start*3),offset)
    offset+=start*3-first
    first=end*3
  }
  visible.set(idx.subarray(first),offset)
  g.setIndex(new T.BufferAttribute(visible,1))
}

export function roxxCabin(body){
  openWindscreen(body.getObjectByName('Shell_2'))
  const root=group(body)
  root.name='Thar ROXX cabin'
  const m=materials(),label=legends(),screen=roxxInstruments()
  const trim=group(root)
  dashboard(trim,m,screen,label)
  cabinTrim(trim,m,label)
  upholstery(trim,m)
  combine(trim)
  const wheel=steering(root,m,label)
  const levers=[]
  for(const s of [-1,1]){
    const lever=group(root,s*.057,.94,-.179)
    const height=s>0?.13:.091
    disk(lever,m.chrome,0,height*.5,0,.012,height).rotation.x=-Math.PI/2
    box(lever,m.soft,0,height,0,.061,.071,.078,.022)
    box(lever,m.aluminum,0,height+.015,.031,.05,.034,.021,.01)
    combine(lever)
    levers.push(lever)
  }
  const pedals=[]
  for(const s of [-1,1]){
    const pedal=group(root,driver+s*.084,.934,-.505)
    const width=s<0?.093:.056
    box(pedal,m.aluminum,0,-.058,0,.017,.118,.014,0)
    box(pedal,m.rubber,0,-.123,.014,width,.074,.024,.008)
    for(let i=-3;i<=3;i++)box(pedal,m.plastic,0,-.123+i*.008,.027,width-.013,.003,.003,0)
    combine(pedal)
    pedals.push(pedal)
  }
  const glass=body.getObjectByName('Shell_5')
  return (c,inside,now,input={},night=0)=>{
    if(glass)glass.visible=!inside
    wheel.rotation.z=-c.steer*2.45
    levers[0].rotation.x=c.lowRange?.24:c.rearDrive?-.21:0
    levers[1].rotation.x=c.gear<0?-.23:c.gear?.23:0
    const braking=!!input.brake||c.recoveryBrake>0||input.gas*c.speed<-.12
    pedals[0].rotation.x=braking?.065:-.24
    pedals[1].rotation.x=-.24+(braking?0:.28*Math.abs(input.gas||0))
    m.ambient.emissiveIntensity=.028+night*.79
    m.red.emissiveIntensity=c.hazardLit?2.35:c.hazards?.35:.058
    screen.update(c,inside,now,night,!!input.brake)
  }
}
