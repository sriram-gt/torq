import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {vehicle} from './catalog.js'
import {instruments} from './instruments.js'

const race=vehicle.id==='viper',pickup=vehicle.id==='gannet'
const X=-.427
const palettes={
  kestrel:[0xeba126,0x694937,0xd4bf92,0xf2e3b9,0x394859],
  gannet:[0x3ed0cb,0x263a47,0x227f91,0x218998,0xe2d5ba],
  viper:[0xff3721,0x251e24,0xb51c22,0xcf1522,0x171922]
}
function coat(color,metalness=.05,roughness=.62){
  return new T.MeshStandardMaterial({color,metalness,roughness,
    emissive:new T.Color(color).multiplyScalar(.064)})
}
function group(parent,x=0,y=0,z=0){
  const obj=new T.Group()
  parent.add(obj);obj.position.set(x,y,z)
  return obj
}
function piece(parent,geo,mat,x,y,z){
  const obj=new T.Mesh(geo,mat)
  obj.receiveShadow=true
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
function box(parent,m,x,y,z,w,h,d,r=.006){
  return piece(parent,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
function oval(parent,m,x,y,z,w,h,d){
  return piece(parent,new T.SphereGeometry(1,32,20).scale(w,h,d),m,x,y,z)
}
function rim(parent,m,x,y,z,r,t){
  return piece(parent,new T.TorusGeometry(r,t,12,64),m,x,y,z)
}
function disk(parent,m,x,y,z,r,d,n=32){
  return piece(parent,new T.CylinderGeometry(r,r,d,n).rotateX(Math.PI/2),m,x,y,z)
}
function panel(parent,m,x,y,z,w,h){
  return piece(parent,new T.PlaneGeometry(w,h),m,x,y,z)
}
// Collapse static trim by material, preserving pivots for hands, steering and helmet.
function batch(parent){
  const sets=new Map()
  for(const o of [...parent.children]){
    if(!o.isMesh)continue
    o.updateMatrix()
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    geo.applyMatrix4(o.matrix)
    if(!sets.has(o.material))sets.set(o.material,[])
    sets.get(o.material).push(geo)
    parent.remove(o)
  }
  for(const [m,parts] of sets)piece(parent,mergeGeometries(parts),m,0,0,0)
}

export function buildCabin(body){
  const [accent,trim,suit,lid,stripe]=palettes[vehicle.id].map(c=>coat(c))
  const iron=coat(0x616b73,.78,.33),alloy=coat(0xb6c1c8,.8,.27),rubber=coat(0x14171a)
  const dark=coat(0x262b31),pad=coat(0x373f48),glass=coat(race?0x7f331c:0x233c57,.66,.12)
  const root=group(body),dash=group(root),instrumentsPanel=instruments()
  const {cluster,screen,badge}=instrumentsPanel
  const glazing=[]
  body.traverse(o=>{if(o.material?.name==='Tint')glazing.push(o)})
  root.name=vehicle.driver+' / '+vehicle.name
  // Dashboard and instrument binnacle. Z increases toward the seat.
  const face=race?-.383:pickup?-.52:-.494
  // Contrast stitching and demister grilles.
  for(const sign of [-1,1]){
    for(let i=-11;i<=11;i++){
      box(dash,iron,.41*sign+i*.022,1.602,face-.276,.016,.002,.041,0)
      if(!race)box(dash,accent,sign*.794,1.55,.05+i*.028,.003,.002,.015,0)
    }
    if(race)for(let i=0;i<4;i++)disk(dash,iron,sign*(.2+i*.18),1.528,face+.027,.006,.018,6)
  }
  box(dash,dark,0,1.415,face-.2,race?1.64:1.86,.33,.405,.048)
  box(dash,race?iron:trim,0,1.484,face+.006,1.78,.128,.042,.015)
  box(dash,rubber,0,1.568,face-.16,1.8,.066,.383,.024)
  box(dash,accent,0,1.532,face+.032,1.74,.008,.009,.002)
  const pod=group(root,X,race?1.626:1.598,face+.046)
  pod.rotation.x=-.23
  const pw=race?.346:.405
  box(pod,rubber,0,0,-.053,pw+.057,.19,.156,.028)
  box(pod,iron,0,0,.021,pw+.024,pw*.375+.023,.022,.011)
  panel(pod,cluster,0,0,.033,pw,pw*.375)
  box(pod,dark,0,.094,.008,pw+.069,.022,.129,.01)
  for(const sign of [-1,1]){
    for(const k of [-1,1])disk(pod,alloy,sign*(pw/2+.006),k*.062,.035,.0035,.004,6)
  }
  const console=group(root,.019,pickup?1.522:1.493,face+.067)
  console.rotation.set(-.18,-.17,0)
  const width=pickup?.294:race?.218:.273
  box(console,rubber,0,0,-.014,width+.034,width*.6+.044,.079,.017)
  box(console,pad,0,0,.024,width+.015,width*.6+.015,.01)
  panel(console,screen,0,0,.031,width,width*.6)
  for(let i=-2;i<=2;i++){
    const x=i*.049
    box(console,iron,x,-.138,0,.039,.046,.054)
    if(race){
      disk(console,alloy,x,-.138,.028,.013,.01,8)
      disk(console,i===2?accent:rubber,x,-.13,.044,.005,.029).rotation.x=-.54
    }else{
      disk(console,rubber,x,-.138,.034,.018,.026)
      rim(console,alloy,x,-.138,.047,.015,.0014)
      box(console,accent,x,-.128,.048,.002,.008,.002,0)
    }
  }
  panel(dash,badge,.505,1.486,face+.034,.188,.041)
  const needles=[]
  if(!race){
    for(const x of [-.718,.33,.695]){
      if(pickup){
        box(dash,alloy,x,1.494,face+.028,.123,.13,.028,.011)
        box(dash,rubber,x,1.494,face+.04,.11,.117,.021)
      }else{
        disk(dash,rubber,x,1.494,face+.032,.063,.044)
        rim(dash,alloy,x,1.494,face+.056,.06,.006)
      }
      for(let i=-3;i<=3;i++)box(dash,pad,x,1.494+i*.013,face+.058,pickup?.101:.109-i*i*.003,.006,.01,.002)
      box(dash,iron,x,1.494,face+.069,.026,.01,.011)
    }
    if(pickup){
      for(const x of [-.088,.121]){
        disk(dash,rubber,x,1.653,face-.018,.037,.109)
        rim(dash,iron,x,1.653,face+.04,.033,.004)
        disk(dash,dark,x,1.653,face+.04,.03,.003)
        const pointer=group(root,x,1.653,face+.047)
        for(let j=-5;j<=5;j++){
          const a=j*.44
          box(dash,alloy,x+Math.sin(a)*.025,1.653+Math.cos(a)*.025,face+.044,.0018,.006,.002,0).rotation.z=-a
        }
        disk(pointer,iron,0,0,0,.004,.004)
        box(pointer,accent,0,.011,0,.003,.022,.002,0)
        needles.push(pointer)
      }
    }
    box(dash,trim,.52,1.372,face+.025,.484,.098,.022,.01)
    box(dash,iron,.52,1.393,face+.042,.109,.023,.016)
    for(const sign of [-1,1]){
      const x=sign*.427
      box(dash,trim,x,1.17,.139,.611,.135,.719,.063)
      box(dash,dark,x,1.487,.446,.596,.153,.672,.063).rotation.x=.13
      box(dash,trim,x,1.893,.51,.318,.171,.187,.049)
      for(const k of [-1,1]){
        box(dash,trim,x+k*.252,1.48,.376,.095,.566,.183,.041).rotation.x=.13
        box(dash,accent,x+k*.211,1.47,.32,.007,.515,.012).rotation.x=.13
      }
      box(dash,dark,sign*.859,1.329,-.02,.158,.424,1.38,.032)
      box(dash,trim,sign*.863,1.532,.031,.152,.033,1.09,.014)
      box(dash,iron,sign*.806,1.547,-.012,.028,.014,.494)
      for(let k=0;k<3;k++)box(dash,rubber,sign*.858,1.554,-.263+k*.059,.034,.012,.043,.004)
      box(dash,trim,sign*.754,1.423,-.078,.054,.103,.861,.025)
      box(dash,alloy,sign*.731,1.46,-.261,.025,.033,.174,.013)
      box(dash,rubber,sign*.891,1.841,-.937,.083,.678,.074,.021).rotation.x=-.465
      box(dash,pad,sign*.5,2.098,-.703,.572,.053,.19,.018)
    }
    if(!pickup){
      box(dash,dark,0,1.278,1.102,1.35,.18,.56,.065)
      box(dash,trim,0,1.44,1.36,1.35,.427,.16,.054)
      for(const x of [-.423,.423])box(dash,trim,x,1.757,1.36,.279,.216,.154,.053)
      box(dash,rubber,0,1.502,1.918,1.61,.054,.752,.017)
      for(let i=-4;i<=4;i++)box(dash,dark,i*.168,1.532,1.918,.118,.017,.734)
    }
    // Shifter boot, range lever and leather centre tunnel.
    box(dash,trim,0,1.232,.062,.278,.198,.749,.029)
    for(const k of [-1,1]){
      disk(dash,iron,k*.066,1.373,-.14,.013,.157).rotation.x=1.31
      oval(dash,k<0?rubber:accent,k*.066,1.446,-.12,.032,.046,.036)
    }
  }else{
    for(let i=-3;i<=3;i++){
      box(dash,rubber,.455+i*.048,1.372,face+.024,.041,.058,.034)
      box(dash,i===-3?accent:iron,.455+i*.048,1.378,face+.045,.025,.041,.019)
    }
    for(const x of [-.75,.74]){
      disk(dash,iron,x,1.476,face+.035,.072,.064)
      disk(dash,rubber,x,1.476,face+.069,.063,.01)
      for(let i=1;i<5;i++)rim(dash,pad,x,1.476,face+.078,.012*i,.002)
    }
  }
  // Seat-specific safety gear and helmet liveries.
  function piping(parent,mat,points,radius){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    piece(parent,new T.TubeGeometry(path,20,radius,8,false),mat,0,0,0)
  }
  const helmet=group(root,X,1.863,.197),torso=group(root,X,1.49,.201)
  oval(torso,suit,0,0,0,.224,.283,.162)
  oval(torso,rubber,0,.198,0,.111,.125,.103)
  for(const sign of [-1,1]){
    const belt=race?accent:rubber
    box(torso,belt,sign*.109,-.021,-.14,.053,.352,.027,.01).rotation.z=-sign*.13
    box(torso,belt,sign*.128,.184,-.062,.052,.034,.192,.012).rotation.x=-.47
    for(const k of [-1,1]){
      box(torso,iron,sign*.112+k*.02,.063,-.154,.003,.139,.003,0).rotation.z=-sign*.13
      box(torso,alloy,sign*.113,.087+k*.019,-.16,.061,.008,.011)
    }
    box(torso,stripe,sign*.117,.087,-.157,.039,.029,.008)
    oval(torso,suit,sign*.181,.112,-.004,.084,.106,.099)
    oval(torso,accent,sign*.222,.139,-.052,.043,.058,.044)
    box(torso,alloy,sign*.108,-.034,-.155,.064,.053,.009)
    oval(torso,suit,sign*.111,-.21,-.199,.098,.1,.29)
    oval(torso,rubber,sign*.122,-.287,-.423,.084,.174,.076)
    oval(helmet,iron,sign*.151,0,0,.026,.068,.061)
    oval(helmet,accent,sign*.173,0,0,.009,.045,.042)
    oval(helmet,dark,sign*.18,0,0,.007,.022,.021)
    for(let k=-1;k<=1;k++)oval(helmet,alloy,sign*.186,k*.009,0,.003,.002,.011)
    piping(helmet,stripe,[[sign*.159,-.03,.009],[sign*.133,-.081,-.103],[sign*.073,-.113,-.182],[0,-.118,-.196]],.006)
    oval(helmet,stripe,sign*.058,.074,.016,.019,.119,.151)
  }
  oval(helmet,lid,0,0,0,.161,.188,.177)
  oval(helmet,rubber,0,.01,-.077,.168,.106,.129)
  oval(helmet,glass,0,.011,-.094,.165,.083,.127)
  if(race){
    box(helmet,stripe,0,.123,-.128,.156,.028,.057,.008).rotation.x=.39
    for(let k=-3;k<=3;k++)box(helmet,iron,k*.017,.121,-.154,.009,.015,.007)
    piping(helmet,rubber,[[.146,-.082,-.073],[.183,-.091,-.011],[.169,-.117,.09],[.155,-.211,.173]],.018)
  }else if(pickup){
    piping(helmet,iron,[[.183,-.042,.015],[.194,-.096,-.063],[.155,-.106,-.172],[.08,-.098,-.205]],.005)
    oval(helmet,rubber,.081,-.097,-.205,.029,.02,.018)
  }else{
    box(helmet,rubber,0,.131,-.126,.096,.057,.06,.013)
    box(helmet,iron,0,.135,-.159,.081,.041,.009,.003)
    for(let k=-1;k<=1;k++)disk(helmet,accent,k*.024,.135,-.168,.009,.009)
  }
  oval(helmet,lid,0,-.095,-.077,.141,.067,.129)
  for(let i=-2;i<=2;i++)box(helmet,rubber,i*.017,-.099,-.204,.008,.027,.006)
  if(!race)box(helmet,stripe,0,.092,-.136,.307,.015,pickup?.141:.116,.007).rotation.x=pickup?.17:-.08
  if(pickup)box(helmet,rubber,.161,-.053,.049,.041,.121,.084,.02)
  if(race)box(helmet,accent,0,.093,-.159,.257,.015,.059)
  // Dished rim and steering column. Gloves move with the rim, cuffs and
  // upper arms span the moving wrists and the fixed shoulder joints.
  const wheel=group(root,X,race?1.391:1.402,race?-.182:-.212)
  wheel.rotation.order='XYZ'
  wheel.rotation.x=-.36
  const R=race?.161:.179
  disk(dash,rubber,X,1.371,-.368,.047,.318).rotation.x=-.36
  rim(wheel,rubber,0,0,0,R,.018)
  rim(wheel,trim,0,0,.008,R-.014,.003)
  for(let i=0;i<72;i++){
    const a=i*Math.PI/36
    box(wheel,i<2||i>70?accent:iron,Math.sin(a)*R,Math.cos(a)*R,.017,.008,.002,.002,0).rotation.z=-a
  }
  for(const sign of [-1,1]){
    box(wheel,iron,sign*.105,-.009,0,.134,.047,.016).rotation.z=sign*.13
    if(!race){
      box(wheel,dark,sign*.099,-.005,.012,.066,.043,.01)
      for(let j=-1;j<=1;j++)box(wheel,alloy,sign*.098+j*.017,-.005,.019,.008,.014,.005)
    }
    disk(dash,rubber,X+sign*.146,1.414,-.331,.011,.147).rotation.y=1.53
    oval(wheel,rubber,sign*R,.015,.003,.04,.062,.037)
    oval(wheel,trim,sign*(R+.012),.016,.026,.034,.051,.018)
    for(let j=0;j<4;j++)oval(wheel,dark,sign*(R-.006),.054-.021*j,-.017,.033,.013,.019)
    oval(wheel,rubber,sign*(R-.024),.042,.016,.017,.034,.019).rotation.z=sign*.57
    for(let j=0;j<3;j++)box(wheel,j===0?accent:rubber,sign*(R+.011),.025-j*.013,.045,.031,.006,.003)
    oval(wheel,stripe,sign*(R+.019),-.019,.028,.031,.026,.012)
  }
  box(wheel,iron,0,-.111,0,.044,.136,.014)
  disk(wheel,rubber,0,0,.013,.073,.042,12)
  rim(wheel,iron,0,0,.035,.062,.003)
  for(let j=0;j<6;j++)disk(wheel,alloy,.052*Math.sin(j*Math.PI/3),.052*Math.cos(j*Math.PI/3),.036,.004,.005,6)
  panel(wheel,badge,0,0,.035,.093,.02)
  const arms=[]
  for(const sign of [-1,1]){
    const shoulder=new T.Vector3(X+sign*.192,1.596,.186)
    const elbow=new T.Vector3(),hand=new T.Vector3()
    function segment(m,r){
      return piece(root,new T.CylinderGeometry(r*.79,r,1,18),m,0,0,0)
    }
    const upper=segment(suit,.081),fore=segment(stripe,.068),cuff=segment(accent,.056)
    const joint=oval(root,suit,0,0,0,.073,.076,.078)
    const axis=new T.Vector3(),up=new T.Vector3(0,1,0),wrist=new T.Vector3()
    function between(mesh,a,b){
      axis.subVectors(b,a)
      mesh.position.lerpVectors(a,b,.5)
      mesh.scale.y=axis.length()
      mesh.quaternion.setFromUnitVectors(up,axis.normalize())
    }
    arms.push(()=>{
      hand.set(sign*R,-.015,.018).applyQuaternion(wheel.quaternion).add(wheel.position)
      elbow.lerpVectors(shoulder,hand,.46)
      elbow.y-=.123;elbow.x+=sign*.066
      joint.position.copy(elbow)
      wrist.lerpVectors(hand,elbow,.14)
      between(upper,shoulder,elbow);between(fore,elbow,wrist);between(cuff,wrist,hand)
    })
  }
  for(const part of [dash,pod,console,wheel,helmet,torso])batch(part)
  let drawn=false
  return function update(c,inside,now){
    helmet.visible=torso.visible=!inside
    for(const pane of glazing)pane.visible=!inside
    if(pickup){
      needles[0].rotation.z=-c.pitch*2.5
      needles[1].rotation.z=-c.roll*2.5
    }
    wheel.rotation.z=-c.steer*1.62
    helmet.rotation.set(c.pitchVelocity*.035,-c.steer*.47,-c.roll*.24)
    for(const arm of arms)arm()
    if(inside||!drawn)instrumentsPanel.update(c,now)
    drawn=true
  }
}
