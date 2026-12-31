import * as T from 'three'
import {random,noise,smooth} from './world.js'
import {trail,winter} from './catalog.js'

const tau=2*Math.PI
const up=new T.Vector3(0,1,0)
const data=()=>({p:[],c:[],uv:[],i:[]})
function vertex(batch,p,u,v,r,g,b){
  batch.p.push(p.x,p.y,p.z)
  batch.c.push(r,g,b)
  batch.uv.push(u,v)
  return batch.p.length/3-1
}

// Radial latewood bands, an off-centre pith and drying checks. Rotate this
// shared texture independently on each broken face.
function endGrain(){
  const n=384,pixels=new Uint8Array(4*n*n),rng=random(667)
  const checks=Array.from({length:11},()=>[tau*rng(),.25+.65*rng(),.003+.014*rng()])
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=2*i/n-1,y=2*j/n-1,d=Math.hypot(x,y),a=Math.atan2(y,x)
    const rad=Math.hypot(x+.093,y-.032)+.024*noise(x*5,y*5)+.011*noise(x*19,y*19)
    const band=rad*26+.92*Math.sin(9*rad)+.51*noise(x*3,y*3)
    const late=smooth(.51,.94,band-Math.floor(band))
    const sap=smooth(.72,.84,d+.04*noise(x*7,y*7))
    let f=.9-.18*late+.16*sap+.12*noise(54*x,54*y)+.14*(rng()-.5)
    const twist=a+.017*Math.sin(d*29+a)+.04*noise(x*17,y*17)
    for(const [angle,start,width] of checks){
      if(d<start)continue
      const gap=Math.abs(twist-angle)
      if(Math.min(gap,Math.abs(gap-tau))*d<width*(d-start)+.002)f*=.29
    }
    f*=1-.74*smooth(.903,.95,d)
    const k=(j*n+i)*4
    pixels[k]=Math.min(255,209*f)
    pixels[k+1]=Math.min(255,(151+13*sap)*f)
    pixels[k+2]=Math.min(255,(98+15*sap)*f)
    pixels[k+3]=255
  }
  const tex=new T.DataTexture(pixels,n,n)
  tex.colorSpace=T.SRGBColorSpace
  tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.anisotropy=4
  tex.needsUpdate=true
  return tex
}

function fracture(wood,ring,center,sign,rng,splinter){
  const sides=ring.length-1,turn=rng()*tau
  const pith=vertex(wood,center,.5,.5,.87,.81,.76)
  for(let j=0;j<=sides;j++){
    const angle=turn+tau*j/sides
    const f=.79+.18*rng()
    const k=vertex(wood,ring[j],.5+.488*Math.cos(angle),.5+.488*Math.sin(angle),f,f,f)
    if(j)sign>0?wood.i.push(pith,k-1,k):wood.i.push(pith,k,k-1)
  }
  if(!splinter)return
  // Broken fibres at the lip have a lighter inner face and a dark root.
  for(let j=0;j<sides-2;j+=2){
    if(rng()<.62)continue
    const p=ring[j].clone().lerp(center,.11),q=ring[j+2].clone().lerp(center,.13)
    const tip=ring[j+1].clone().lerp(center,rng()*.21).addScaledVector(splinter,.034+.189*rng()**2)
    const k=vertex(wood,p,.31,.24,.6,.51,.43)
    vertex(wood,q,.35,.24,.81,.77,.7)
    vertex(wood,tip,.33,.49,1.4,1.3,1.07)
    wood.i.push(k,k+1,k+2)
  }
}

// Strips of exposed sapwood where the log hit the ground or lost a limb.
// Follow the actual bark ridges. Taper and split each end along the grain.
function scars(bark,wood,start,n,rows,seed){
  const rng=random(Math.floor(871*seed))
  for(let i=0;i<7;i++){
    const side=i%2?1:-1
    const col=Math.round(n*(.071+.2*rng()))
    const run=4+Math.floor(9*rng())
    const first=i<2?0:Math.floor(rng()*(rows-run))
    const width=.64+1.81*rng()
    for(let t=0;t<=run;t++){
      const drift=.65*Math.sin(.52*t+seed)
      const half=width*Math.sin(Math.PI*(t+.07)/(run+.14))**.52
      for(let j=0;j<5;j++){
        const u=col+drift+(j-2)*half*(.41+rng()*.16)
        const f=side>0?u:n-u
        const k=3*(start+(first+t)*(n+1)+Math.floor(f))
        const p=new T.Vector3().fromArray(bark.p,k)
        p.lerp(new T.Vector3().fromArray(bark.p,k+3),f%1)
        const normal=new T.Vector3().fromArray(bark.p,k+3).sub(new T.Vector3().fromArray(bark.p,k))
        const along=new T.Vector3().fromArray(bark.p,k+3*(n+1)).sub(new T.Vector3().fromArray(bark.p,k))
        p.addScaledVector(normal.cross(along).normalize(),.005+.002*rng())
        const shade=(j===0||j===4?.29:.84)+.26*rng()
        const l=vertex(wood,p,.246+.017*j,.41+.14*t/run,shade,.91*shade,.77*shade)
        if(t&&j)wood.i.push(l-6,l-5,l,l,l-1,l-6)
      }
    }
  }
}

// Build a fluted, slightly crooked trunk in its own radial frame. End grain
// shares the fractured outline of the last row of bark on each end.
function stem(batches,a,b,r,endRadius,rng,main,snag){
  const [bark,wood,snow]=batches
  const axis=b.clone().sub(a),length=axis.length()
  axis.normalize()
  const side=axis.clone().cross(Math.abs(axis.y)>.975?new T.Vector3(1,0,0):up).normalize()
  const top=side.clone().cross(axis)
  const n=main?64:12,rows=main?40:5,seed=rng()*55,start=bark.p.length/3
  const wrap=main?2:1
  const damp=trail.terrain==='gorge'||trail.terrain==='river'
  const bend=t=>a.clone().lerp(b,t).addScaledVector(side,r*.15*Math.sin(t*Math.PI))
    .addScaledVector(top,.085*r*Math.sin(t*t*tau))
  for(let i=0;i<=rows;i++){
    const t=i/rows,center=bend(t),edge=i===0||i===rows
    const rad=r+(endRadius-r)*t
    const flare=main?.092*Math.exp(-16*t):.53*Math.exp(-11*t)
    const ring=[]
    for(let j=0;j<=n;j++){
      const angle=j*tau/n,c=Math.cos(angle),s=Math.sin(angle)
      const ridge=noise(5*c+seed+t,6*s+2*t)
      const flute=noise(17*c+seed,17*s+3*t)
      const dir=top.clone().multiplyScalar(c).addScaledVector(side,s)
      const point=center.clone().addScaledVector(dir,rad*(1+flare+.109*ridge+.047*flute))
      if(edge)point.addScaledVector(axis,(snag?.23:.071)*rad*noise(c*7+seed,s*9))
      ring.push(point)
      const moss=smooth(.05,.66,noise(5*t+seed,3*s)+.32*dir.y)*(damp?.86:.5)
      const shade=(1.62+.64*dir.y+.47*ridge+.28*flute)*(damp?.81:1)
      const k=vertex(bark,point,j/n*wrap+.013*ridge,t*length*.93+seed,
        shade*(1.07-.67*moss),shade*(.91+.29*moss),shade*(.78-.54*moss))
      if(i&&j)bark.i.push(k-n-2,k-n-1,k,k,k-1,k-n-2)
      if(winter&&main){
        const amount=smooth(.42,.85,dir.y+.22*ridge)*smooth(0,.07,Math.min(t,1-t))
        const drift=point.clone().addScaledVector(dir,-.018+amount*(.074+.027*flute))
        const l=vertex(snow,drift,0,0,.79+.11*amount,.86+.09*amount,.98)
        if(i&&j&&c>.1)snow.i.push(l-n-2,l-n-1,l,l,l-1,l-n-2)
      }
    }
    if(edge&&(i||main)){
      const sign=i?1:-1
      const splinter=main&&(snag||i)?axis.clone().multiplyScalar(sign):null
      fracture(wood,ring,center,sign,rng,splinter)
    }
  }
  if(main)scars(bark,wood,start,n,rows,seed)
  return {bend,side,top,axis}
}

// Batch by material and terrain tile. All the snapped twigs on a log cost
// the same two draws as its trunk, plus a snow layer on the winter routes.
export function deadfall(scene){
  const tiles=new Map()
  function log(e,front,back){
    const tile=Math.floor(e.s/160)
    if(!tiles.has(tile))tiles.set(tile,[data(),data(),data()])
    const batches=tiles.get(tile),rng=random(911+Math.floor(e.s*61)+trail.seed)
    const snag=e.kind==='snag'
    const {bend,side,top,axis}=stem(batches,front,back,.34,.236,rng,true,snag)
    const count=4+Math.floor(rng()*5)
    for(let i=0;i<count;i++){
      const t=(i+.6+rng()*.49)/(count+1)
      const angle=(i%2?1:-1)*(.32+rng()*1.32)
      const normal=top.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side,Math.sin(angle))
      const root=bend(t).addScaledVector(normal,.215-.077*t)
      const reach=.255+rng()**1.62*(snag?.84:.64)
      const tip=root.clone().addScaledVector(normal,reach).addScaledVector(axis,reach*(.1+.6*rng()))
      const r=.046+.077*rng()
      stem(batches,root,tip,r,r*(.38+.35*rng()),rng,false,true)
      if(reach>.41){
        const fork=root.clone().lerp(tip,.63)
        const end=fork.clone().addScaledVector(axis,.23).addScaledVector(normal,.25).addScaledVector(side,rng()*.31-.16)
        stem(batches,fork,end,r*.46,r*.17,rng,false,true)
      }
    }
  }
  function build(){
    if(!tiles.size)return
    const map=scene.userData.bark?new T.Texture(scene.userData.bark):null
    if(map){
      map.colorSpace=T.SRGBColorSpace
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=8
      map.needsUpdate=true
    }
    const mats=[
      new T.MeshStandardMaterial({map,color:map?0xffffff:0x69513c,vertexColors:true,roughness:.88}),
      new T.MeshStandardMaterial({map:endGrain(),vertexColors:true,roughness:.79,side:T.DoubleSide}),
      new T.MeshStandardMaterial({vertexColors:true,roughness:.94})
    ]
    for(const [tile,list] of tiles)for(const [k,b] of list.entries()){
      if(!b.i.length)continue
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
      g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
      g.setIndex(b.i)
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,mats[k])
      mesh.name=['Deadfall','Exposed heartwood','Settled snow'][k]
      mesh.castShadow=mesh.receiveShadow=true
      mesh.userData={center:tile*160+80,radius:242}
      scene.add(mesh)
    }
  }
  return {log,build}
}
