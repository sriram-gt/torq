import * as T from 'three'
import {random} from './world.js'
import {winter,trail} from './catalog.js'

// Linear cutouts generated once per species. Transparent pixels carry a mid-tone
// so filtering the tips at oblique angles doesn't leave black outlines.
export function sprayMap(kind){
  const rng=random(8621),size=384,data=new Uint8Array(size*size*4)
  for(let i=0;i<data.length;i+=4)data[i]=data[i+1]=data[i+2]=132
  function line(x,y,u,v,w,end,tone,cold=0){
    const n=Math.ceil(Math.hypot(u-x,v-y)*1.22)||1
    for(let j=0;j<=n;j++){
      const t=j/n,a=x+t*(u-x),b=y+t*(v-y),r=w+(end-w)*t
      for(let i=Math.floor(a-r);i<=a+r;i++)for(let k=Math.floor(b-r);k<=b+r;k++){
        if(i<0||i>=size||k<0||k>=size||(i-a)**2+(k-b)**2>r*r)continue
        const p=(i+k*size)*4,f=tone*(.71+.29*t)
        data[p]=f;data[p+1]=f+cold;data[p+2]=f+2*cold;data[p+3]=255
      }
    }
  }
  if(kind==='fir'){
    line(192,0,193,377,5,1.3,84)
    for(let j=0;j<12;j++)for(const side of [-1,1]){
      const y=5+27*j+12*rng(),length=(.61+.45*rng())*(182-12*j)
      const dx=side*length,dy=Math.min(368-y,(.21+rng()*.23)*length)
      line(192,y,192+dx,y+dy,3,1,97)
      const cap=winter&&rng()<(trail.id==='summit'?.82:.55)
      for(let i=0;i<length*.24;i++){
        const t=i/(length*.24),x=192+dx*t,h=y+dy*t
        const r=(.58+rng()*.68)*(1-.56*t)*(31-j*1.54)
        const a=(i%2?1.29:-.43)+rng()*.42
        const u=x+side*r*Math.cos(a),v=h+r*Math.sin(a)
        const snow=cap&&i%2&&t<.83
        line(x,h,u,v,snow?5.4:1.9,snow?3:.7,snow?248:113+93*rng(),snow?3:0)
        if(!snow)for(let m=0;m<7;m++){
          const q=m/7,b=a+(m%2?.8:-.78),l=7+rng()*7
          const X=x+(u-x)*q,Y=h+(v-h)*q
          line(X,Y,X+side*Math.cos(b)*l,Y+Math.sin(b)*l,1.32,.55,132+121*rng())
        }
      }
    }
    for(let i=0;i<18;i++)line(192,318+i*3,192+(i%2?1:-1)*(22-i),335+i*2.5,2,.6,203)
  }else if(kind==='leaf'){
    line(191,0,194,352,4,.8,87)
    for(let j=0;j<12;j++){
      const y=30+j*23,dx=(j%2?1:-1)*(96+rng()*64)*(1-j*.028),dy=37+53*rng()
      line(192,y,192+dx,y+dy,2.9,.74,89)
      for(let k=0;k<12;k++){
        const t=(k+rng())/12,x=192+t*dx,h=y+t*dy,a=k%2?.94:-.55
        const X=x+Math.cos(a)*Math.sign(dx)*28,Y=h+Math.sin(a)*38
        line(x,h,X,Y,1.25,.8,102)
        for(let m=0;m<6;m++){
          const f=.2+.8*rng(),u=x+(X-x)*f,v=h+(Y-h)*f,angle=rng()*4-.4
          line(u,v,u+Math.cos(angle)*19,v+Math.sin(angle)*18,3.2+2.2*rng(),1,96+rng()*158)
        }
      }
    }
  }
  // An opaque corner for wood and the reflective winch sling.
  line(7,5,7,16,10,10,255)
  const map=new T.DataTexture(data,size,size)
  map.generateMipmaps=map.needsUpdate=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.anisotropy=2
  map.name=kind+' sprays'
  return map
}
