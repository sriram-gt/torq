import {winter,vehicle} from './catalog.js'
import {clamp,noise,smooth,base} from './world.js'

// The same water retention and fines fractions feed the contact solver and
// interpolated terrain attributes. Ruts collect water, grades shed it.
export function soilAt(x,s,u,weights){
  const [sand,gravel,rock]=weights
  const fines=clamp(1-.73*sand-.82*gravel-rock)
  const grade=Math.abs(base(s+2)-base(s-2))*.25
  const rut=1-smooth(.03,.43,Math.abs(Math.abs(u)-1.04))
  const catchment=.82+.26*rut+.34*noise(x*.31,s*.19)-grade*1.5
  // Coarse ground sheds water quickly. Retention also determines how
  // much rain is needed before a patch starts to pool.
  return [clamp(catchment,.28,1.25)*(.52+.48*fines),fines]
}

export class Weather{
  constructor(raining=false){
    this.raining=!!raining&&!winter
    this.rain=this.raining?1:0
    this.water=this.raining?.74:0
    this.ruts=new Map()
  }
  advance(dt){
    const target=this.raining&&!winter?1:0
    this.rain+=clamp(target-this.rain,-dt*.65,dt*.65)
    // A storm takes roughly 25 seconds to saturate the ground. Drainage is slower.
    this.water=clamp(this.water+dt*(.042*this.rain-.009*(1-this.rain)))
    if(!this.water&&this.ruts.size)this.ruts.clear()
  }
  sample(w,x,s,u,weights,dt){
    w.mud=w.wet=w.rut=0
    if(!this.water)return
    const [catchment,fines]=soilAt(x,s,u,weights)
    const key=Math.floor(s*2)*2048+Math.floor(x*2)
    const churn=this.ruts.get(key)||0
    const saturation=clamp(this.water*catchment)
    w.wet=clamp(saturation*(.52+.48*fines)+.28*this.rain)
    w.mud=fines*smooth(.13,.82,saturation+.18*churn)
    w.rut=.06*clamp(churn*vehicle.setup.pressure)*w.mud
    if(w.grounded&&dt&&w.mud>.05&&w.slip>.03){
      const dig=clamp(w.load/6000*vehicle.setup.pressure)*w.mud*clamp(w.slip)*dt
      this.ruts.set(key,clamp(churn+1.6*dig))
    }
  }
}
