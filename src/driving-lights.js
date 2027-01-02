import * as T from 'three'
import {box,group,disk,rim,combine,coat} from './cabin-parts.js'

// Lateral offset, height above the fairlead, forward offset and diameter.
// The mounting feet pick up the bumper beam outside the winch drum.
const brackets={
  wrangler:[.355,.149,.04,.179],hilux:[.431,.086,.056,.182],
  willys:[.327,.088,.04,.137],jay:[.352,.108,.038,.146]
}
export function drivingLights(body,v){
  if(!brackets[v.id])return null
  const [x,lift,offset,d]=brackets[v.id],r=d/2,z=-v.front-offset,y=v.fairlead+lift
  const pair=group(body)
  pair.name='Fog lamp brackets'
  const shell=coat(0x16191c,.47,.34),ring=coat(0x616467,.84,.29),screw=coat(0xa7aaae,.78,.25)
  const lens=coat(0xffb400,.19,.18),reed=coat(0xf9cf48,.24,.24)
  lens.name='Yellow fluted glass';reed.name='Lamp prisms'
  lens.emissive.set(0xff9200);reed.emissive.set(0xffd029)
  const lamps=[]
  for(const side of [-1,1]){
    const pod=group(pair,side*x,y,z)
    pod.rotation.order='YXZ';pod.rotation.y=Math.PI-side*.084;pod.rotation.x=.095
    box(pod,shell,0,-r-.023,-.087,.082,.038,.268,.007)
    box(pod,ring,0,-r+.003,-.021,.034,.063,.029,.003)
    disk(pod,shell,0,0,-.022,r,.067,52)
    for(let i=0;i<4;i++)disk(pod,shell,0,0,-.051+i*.009,r+.002,.004,48)
    rim(pod,ring,0,0,.01,r-.005,.0055)
    disk(pod,lens,0,0,.013,r-.012,.008,52)
    rim(pod,shell,0,0,.016,r-.011,.0028)
    for(let j=-9;j<=9;j++){
      const dx=(r-.014)*j/10
      box(pod,reed,dx,0,.017,.0017,2*Math.sqrt((r-.014)**2-dx**2),.002,0)
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      disk(pod,screw,Math.cos(a)*(r-.005),Math.sin(a)*(r-.005),.016,.0024,.003,6)
    }
    const light=new T.SpotLight(0xffc221,0,15,.69,.9,1.4)
    light.position.set(side*x,y,z-.045)
    light.target.position.set(side*2.25,-.28,z-6.1)
    body.add(light,light.target)
    lamps.push(light)
  }
  combine(pair)
  return on=>{
    lens.emissiveIntensity=on?2.2:.085
    reed.emissiveIntensity=on?3.8:.04
    for(const l of lamps)l.intensity=on?36:0
  }
}
