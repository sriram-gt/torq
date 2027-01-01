import * as T from 'three'
import {box,disk,group,oval,rim} from './cabin-parts.js'

// Small, repeating perforations with a pressed diamond seam. The mip chain
// lets the pinholes close up in the mirror instead of producing shimmer.
export function seatInsert(){
  const n=128,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const d=Math.hypot((x%8)-3.5,(y%8)-3.5)
    const diagonal=Math.min(...[x+y,x-y].map(i=>Math.abs((i+160)%64-32)))
    const v=d<1.25?99:diagonal<1?154:diagonal<3?197:diagonal<5?246:230
    const k=(y*n+x)*4
    data[k]=data[k+1]=data[k+2]=v
    data[k+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=map.needsUpdate=true
  map.anisotropy=4
  map.repeat.set(3,5)
  return map
}

export function upholstery(root,m){
  for(const side of [-1,1]){
    // Three-point belts parked beside the seats. Thread the webbing
    // behind the buckle and through a height adjuster on the B-pillar.
    const x=side*.706
    for(const z of [.555,1.525]){
      box(root,m.rubber,x,1.494,z,.042,.211,.085,.018)
      box(root,m.plastic,x-.016*side,1.526,z,.03,.078,.081,.012)
      box(root,m.aluminum,x-.032*side,1.513,z,.01,.019,.064,.004)
      box(root,m.felt,x-.029*side,1.159,z+.018,.006,.699,.051,.002).rotation.x=-.055
      box(root,m.plastic,x-.033*side,1.059,z+.023,.014,.053,.062,.006)
      box(root,m.chrome,x-.045*side,1.045,z+.022,.026,.025,.032,.004)
      box(root,m.rubber,x-.055*side,1.044,z+.022,.007,.014,.022,.002)
    }

    // Recessed footwell mats, with heel ribs tapering toward the tunnel.
    const foot=group(root,side*.411,.68,-.202)
    box(foot,m.rubber,0,0,0,.478,.018,.532,.008)
    for(let i=-6;i<=6;i++){
      box(foot,m.plastic,i*.032,.01,.024,.013,.005,.43-.003*i*i,.002)
    }
    for(const a of [-1,1])disk(foot,m.aluminum,a*.18,.012,.225,.012,.004,12).rotation.x=-Math.PI/2

    // Door pulls are recessed behind the armrest, with a fine strip of
    // backlighting and a separate satin catch in the black escutcheon.
    for(const z of [-.022,.941]){
      box(root,m.rubber,side*.689,1.117,z+.061,.04,.057,.286,.02)
      box(root,m.aluminum,side*.667,1.107,z+.061,.02,.023,.247,.011)
      box(root,m.piano,side*.652,1.03,z,.032,.017,.56,.006)
      box(root,m.ambient,side*.634,1.034,z,.005,.0038,.551,.001)
      box(root,m.aluminum,side*.701,1.206,z,.017,.006,.75,.002)
      for(let i=0;i<37;i++)box(root,m.bone,side*.703,1.189,z-.355+i*.0193,.002,.002,.011,0)
      for(let i=0;i<(z<0?4:1);i++){
        const u=side*(.656+.032*(i%2)),v=z-.171+.048*Math.floor(i/2)
        box(root,m.aluminum,u,1.072,v+.009,.02,.002,.004,0)
      }
    }

    // Grab handle and ceiling trim outside the driver's forward sightline.
    for(const z of [.19,1.073]){
      box(root,m.bone,side*.683,1.765,z,.031,.022,.212,.01)
      for(const a of [-1,1])box(root,m.plastic,side*.709,1.789,z+a*.1,.065,.042,.036,.012)
    }
    box(root,m.felt,side*.375,1.739,-.315,.33,.011,.144,.005)
    box(root,m.soft,side*.375,1.733,-.315,.302,.011,.124,.005)
    box(root,m.bone,side*.375,1.726,-.255,.055,.008,.009,.003)
    for(const z of [-.299,-.254]){
      disk(root,m.plastic,side*.074,1.758,z,.018,.024).rotation.x=-Math.PI/2
      disk(root,m.bone,side*.074,1.745,z,.013,.004).rotation.x=-Math.PI/2
    }
  }
  box(root,m.soft,0,1.777,-.278,.245,.043,.154,.017)
  for(let k=-4;k<=4;k++)box(root,m.rubber,k*.009,1.754,-.285,.004,.006,.067,.002)
  // Rear air vents above the console's twin power outlets.
  box(root,m.rubber,0,.832,.545,.235,.153,.06,.021)
  for(const s of [-1,1]){
    box(root,m.aluminum,s*.054,.854,.577,.092,.06,.008,.003)
    for(let i=-2;i<=2;i++)box(root,m.plastic,s*.054,.854+i*.011,.585,.086,.008,.013,.002)
    disk(root,m.plastic,s*.041,.787,.577,.018,.012)
    rim(root,m.aluminum,s*.041,.787,.584,.017,.0017)
  }
}

export function trimSeat(seat,m){
  const back=group(seat,0,.407,.143)
  back.rotation.x=.145
  box(back,m.insert,0,0,-.006,.292,.417,.093,.042)
  box(seat,m.insert,0,.163,.012,.312,.067,.4,.032)
  for(const s of [-1,1]){
    oval(back,m.hide,s*.179,.033,-.03,.049,.222,.052)
    box(back,m.bone,s*.148,0,-.045,.004,.388,.007,.002)
    box(seat,m.bone,s*.157,.179,.004,.004,.014,.361,.002)
    for(let i=0;i<24;i++)box(back,m.bone,s*.137,.175-i*.015,-.054,.0016,.009,.002,0)
    disk(seat,m.plastic,s*.07,.72,.303,.016,.014).rotation.x=-Math.PI/2
  }
  box(seat,m.insert,0,.804,.242,.227,.141,.028,.013)
  box(seat,m.felt,0,.368,.332,.344,.319,.042,.018).rotation.x=.145
  box(seat,m.soft,0,.445,.367,.346,.03,.012,.006).rotation.x=.145
}
