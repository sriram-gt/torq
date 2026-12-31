// A single material field drives the terrain shader, tire forces and debris.
// Evaluate in world space so patches continue over both shoulders.
import { noise, offset, smooth, base, clamp } from './world.js'
import {coast,forest,trail} from './catalog.js'

function band(s, a, b, blend=3) {
  return smooth(a-blend,a+blend,s)*(1-smooth(b-blend,b+blend,s))
}
export function weightsAt(x,s,out=[0,0,0]) {
  const n=noise(x*.17,s*.14), v=s+(trail.biome?12*Math.sin(.05*s+trail.seed):0)+n*3+noise(x*.53,s*.64)*.64
  const shoulder=smooth(2.4,5.6,Math.abs(offset(x,s))+n)
  const stone=forest?band(v,116,143)+band(v,277,318)+band(v,391,405):
    coast?band(v,54,85)+band(v,151,193)+band(v,312,359):
    band(v,69,103,2.4)+band(v,235,249)+band(v,321,340,2.6)
  const dune=forest?band(v,181,206):coast?band(v,95,140)+band(v,217,259)+band(v,392,421):
    band(v,21,42)+band(v,197,224)+band(v,292,317)+band(v,399,419)
  const wash=forest?band(v,31,67)+band(v,207,243)+band(v,327,364):
    coast?band(v,-8,48)+band(v,262,310)+band(v,371,387):
    band(v,49,64)+band(v,122,167)+band(v,260,280)+band(v,353,391)
  const rock=Math.max(stone,shoulder*smooth(.33,.76,n))
  const sand=(1-rock)*Math.max(dune,shoulder*smooth(.1,.66,-n))
  const gravel=(1-sand-rock)*Math.max(wash,shoulder*.76)
  out[0]=sand;out[1]=gravel;out[2]=rock
  return out
}
const mix = [0,0,0]
export function surfaceAt(x,s) {
  const [a,b,c]=weightsAt(x,s,mix),d=1-a-b-c
  if(c>Math.max(a,b,d))return 'rock'
  if(a>Math.max(b,d))return 'sand'
  return b>d?'gravel':'dirt'
}

// Sandstone benches rise across the trail at an angle. The outer line has
// higher steps. The rounded leading lips can be climbed one tire at a time.
const shelves=[
  [70.8,.19,.36],[73.8,.26,-.22],[76.6,.31,.48],[80.3,.23,-.56],
  [83.0,.28,.35],[86.2,.19,.57],[89.6,.26,-.32]
]
export function relief(x,s,u) {
  let h=0
  const verge=1-smooth(6,20,Math.abs(u))
  if(forest){
    const roots=band(s,37,58)+band(s,126,141)+band(s,389,410)
    const ledge=smooth(274,303,s)*(1-smooth(312,345,s))
    const rut=Math.exp(-7*(Math.abs(u)-1.02)**2)
    return verge*(3.6*ledge+.18*roots*Math.sin(2.23*s+.88*u)+
      band(s,204,244)*(.16*noise(x*1.21,s*.86)-.129*rut)+.083*u*Math.sin(.093*s))
  }
  if(coast){
    const ridges=band(s,55,85)+band(s,153,190)+band(s,319,350)
    return verge*(.18*ridges*(Math.sin(1.49*s+.84*u)+.44*noise(x,s))+
      band(s,214,262)*.31*Math.sin(.71*s+.29*u)+.051*u*Math.cos(.068*s))
  }
  if(s>65&&s<116){
    const line=smooth(-2.6,2.45,u)
    for(const [start,height,skew] of shelves){
      const y=s-start+u*skew+noise(x*.72,s*.27)*.21
      h+=height*(.53+.92*line)*smooth(-.48,.32,y)
    }
    h+=band(s,70,98)*(.13*noise(x*.82,s*.55)+.075*noise(x*1.75,s*.88))
    h*=1-smooth(91,116,s)
  }
  if(s>225&&s<260){
    h+=band(s,232,252)*(.22*Math.sin(s*1.32+u*1.24)+.112*noise(x,s*.86))
  }
  if(s>311&&s<391){
    // Rise into a sandstone shelf above the wash, followed by a longer descent.
    h+=4.65*smooth(317,339,s)*(1-smooth(344,391,s))
    h+=band(s,320,340)*(.093*noise(x*.68,s*.76)+.062*Math.sin(2.4*u+s*.39))
  }
  return h*verge
}

export function ground(x,s){
  const u=offset(x,s),d=Math.abs(u),m=smooth(3,15,d)
  let h=base(s)+.13*noise(x*.61,s*.57)+.042*noise(x*2,s*2)+.21*noise(x*.19,s*.25)
  if(trail.biome){
    const lane=1-smooth(3,9,d)
    switch(trail.id){
      case 'flint':
        for(const start of [121,211,372]){
          const line=s-start+.57*u
          h+=lane*(smooth(0,1.6,line)+smooth(4,5.6,line)+smooth(9,10.5,line))*.31*(1-smooth(12,26,line))
        }
        break
      case 'cedar': h+=lane*band(s,167,274)*(.14*Math.sin(1.81*s-.8*u)-.21*Math.exp(-6*(d-1)**2));break
      case 'cape': h+=lane*.105*u*Math.sin(.099*s);break
      case 'kiln': h+=lane*(.043*u*u+.18*Math.sin(.85*s+.47*u)*band(s,120,209));break
      case 'summit': h+=lane*(.11*Math.cos(.85*s+1.3*u)+2.6*band(s,151,195,12));break
      case 'ebb': h+=lane*.12*Math.sin(.92*s)*Math.cos(1.2*u);break
    }
  }
  h+=.115*clamp(d-2,0,3)-.06*Math.exp(-12*(d-1.12)**2)
  if(coast&&u>0){
    const drop=smooth(5.6,16+3.5*noise(1,s*.056),d)
    return h+relief(x,s,u)+m*noise(x*.39,s*.24)-drop*(base(s)+4.7+1.9*noise(x*.19,s*.26))
  }
  h+=m*(1.3+2.5*noise(x*.059,s*.055)+1.2*noise(x*.15,s*.123)+.32*noise(x*.66,s*.64))
  h+=smooth(9,65,d)*(8+9*noise(x*.027,s*.018))
  if(forest||coast)h+=smooth(6,47,d)*(8+8*noise(x*.047,s*.036))
  return h+relief(x,s,u)
}
