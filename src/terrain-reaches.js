import {trail,winter} from './catalog.js'
import {clamp,noise,random,smooth,finish} from './world.js'

// A reach is a run of connected landforms. Keep the opening approach
// recognisable, then vary the width, direction and spacing of later cuts.
// These are world stations, not distance around a repeating circuit.
const routes={
  mesa:    ['slot','fans','chimneys',24,51],
  pine:    ['windthrow','hollow','cutbank',29,58],
  coast:   ['organ','pavement','inlet',23,48],
  granite: ['talus','shoulder','scree',34,81],
  flint:   ['fault','terraces','spine',52,119],
  cedar:   ['oxbow','thaw','blowdown',65,142],
  cape:    ['headland','saddle','teeth',43,115],
  kiln:    ['fork','dune','arroyo',60,144],
  summit:  ['chute','cornice','moraine',54,133],
  ebb:     ['causeway','lagoon','shingle',89,162]
}
const short={
  mesa:[[12,46,0],[122,176,1],[198,241,2],[262,302,0],[350,423,2]],
  pine:[[7,46,0],[71,119,1],[146,197,2],[226,262,0],[292,349,1],[368,433,2]],
  coast:[[6,38,0],[49,95,1],[125,174,2],[211,252,0],[278,318,2],[332,401,1]]
}
const reaches=routes[trail.id],index=[]
export const sectors=[]
if(reaches){
  const rng=random(trail.seed+723),low=reaches[3],high=reaches[4]
  function add(start,end,k){
    const sector={start,end,kind:reaches[k],side:rng()<.5?-1:1,seed:73*rng(),power:.73+.27*rng()}
    sectors.push(sector)
    for(let j=Math.floor(start);j<=end;j++)index[j]=sector
  }
  if(short[trail.id])for(const row of short[trail.id])add(...row)
  else{
    for(let start=7,k=0;start<finish-low;){
      const last=Math.min(finish-8,start+low+rng()*(high-low))
      add(start,last,k)
      start=last+9+rng()**1.8*48
      k=sectors.length<3?sectors.length:(k+(rng()<.48?1:2))%3
    }
  }
}
export const reachAt=s=>index[Math.floor(s)]
export function influence(s,z=reachAt(s)){
  if(!z)return 0
  const feather=Math.min(26,(z.end-z.start)*.33)
  return smooth(0,feather,Math.min(z.end-s,s-z.start))
}

// Wheel tracks are interrupted by wind and runoff. In the wider washes
// two faint well-worn routes fork around a higher gravel island. This is
// only a colour mask and never steers the vehicle.
export function weatheredLine(x,s,u){
  const z=reachAt(s)
  if(Math.abs(u)>12||!z)return u
  const t=influence(s,z),f=noise(s*.076,z.seed)
  if(z.kind==='fork'||z.kind==='oxbow'||z.kind==='lagoon'||z.kind==='fans'){
    const island=(1.47+.89*f)*t
    return Math.abs(u+f*.63*t)-island
  }
  const shift=(winter?1.24:.73)*t*(f+.47*noise(.18*s,.73*u))
  if(winter||z.kind==='dune'||z.kind==='pavement'){
    const lost=t*smooth(-.66,.17,noise(.037*s,3.7)+.16)
    return (u-shift)*(1-lost)
  }
  return (u-shift)*(1+.24*t*noise(.12*s,z.seed-.4))
}

export function winterCover(x,s,u){
  const z=reachAt(s),alpine=trail.id==='summit'
  const drift=noise(.083*x,.042*s),f=influence(s,z)
  const lee=noise(.039*s,.107*x)+.33*drift
  const c=alpine?1:smooth(-.42,.17,Math.cos(s*.0093)+drift*.26)
  // Ice migrates off centre. A driver can cross it slowly or stay up on
  // a rougher, grippier shoulder. Wind-scoured patches expose dark rock.
  const pool=Math.cos(.033*s+.7*Math.sin(.011*s)+(alpine?0:5.2))+.19*drift
  let ice=smooth(.47,.88,pool)*(1-smooth(1.15,3.86,Math.abs(u+2.33*lee)+drift))
  if(z?.kind==='oxbow'){
    const bowl=Math.abs(u+z.side*1.86+1.98*lee)+.52*drift
    ice=Math.max(ice,f*(1-smooth(2,3.67,bowl)))
  }
  const patch=alpine?f*smooth(.41,.82,lee)*smooth(1.05,4.3,Math.abs(u)):0
  return c*(1+ice)*(1-patch)
}

// An oblique wind builds discontinuous drifts across the traverse.
// Use the same deposited depth for mesh height and contact resistance.
export function snowDepth(x,s,u,cold=winter?winterCover(x,s,u):0){
  if(cold<=.5||cold>=1.5)return 0
  const gust=noise(.045*s+.087*x,.071*u+trail.seed)
  const lee=.76*noise(.082*x+.073*s,.048*s)+.39*gust
  const ripple=Math.sin(.56*s+.93*x+gust*2)
  const bank=.38*smooth(2.1,6,Math.abs(u))
  const drift=(trail.id==='cedar'?.31:.52)*smooth(-.38,.71,lee)+.083*ripple*gust
  return smooth(.5,.93,cold)*(1-smooth(1,1.5,cold))*clamp(drift+bank,0,.8)
}

// Elevations are added to the same field used by the streamed triangle
// mesh and by each tyre. Keep crests angled so wheels articulate in turn.
export function reachHeight(x,s,u){
  const z=reachAt(s),d=Math.abs(u)
  if(!z||d>21)return 0
  const mask=influence(s,z)*(1-smooth(10,21,d))
  if(!mask)return 0
  const v=u*z.side,n=noise(.062*s,z.seed+u*(winter?.079:.14)),grain=noise(x*.57,s*.42)
  const sweep=v+1.92*n
  const a=s+.7*v+1.8*n
  const edge=smooth(1.7,6,d)
  let h=0
  switch(z.kind){
    case 'slot': h=-.47*(1-smooth(.5,2.1,Math.abs(sweep)))+.77*edge;break
    case 'chimneys': h=.23*Math.tanh(3*grain)*edge+.31*Math.tanh(2*Math.sin(.38*a));break
    case 'fans': h=.32*Math.sin(.57*a)*Math.cos(.52*u)+.15*grain;break
    case 'windthrow': h=.16*grain+.083*Math.sin(2.15*a)*Math.sin(1.6*v);break
    case 'hollow': h=-.72*Math.exp(-.44*sweep*sweep)+.31*Math.sin(a*.4)+.87*edge;break
    case 'cutbank': h=.082*v+1.9*smooth(1.88,6.2,v+n)+.15*Math.cos(1.14*a);break
    case 'pavement': h=.091*Math.tanh(3*Math.sin(1.7*a))+.24*Math.tanh(4*n);break
    case 'organ': h=.18*grain+.16*Math.sin(.64*a);break
    case 'inlet': h=.35*Math.sin(.46*a)+.21*Math.tanh(1.2*sweep);break
    case 'talus': h=.18*grain+.078*Math.sin(a*2.2)-.059*u;break
    case 'scree': h=.26*Math.tanh(2.4*Math.sin(.34*a))+.09*grain;break
    case 'shoulder': h=.33*Math.sin(.24*a)-.17*u+1.18*smooth(2,5,-u);break
    case 'fault': h=.37*Math.tanh(1.29*sweep)+.14*grain;break
    case 'terraces': {
      const face=Math.sin(.27*a+.8*n)
      h=.29*Math.tanh(4*face)+.3*face+.29*edge
      break
    }
    case 'spine': h=.42*(1-smooth(.29,2.1,Math.abs(sweep)))+.25*Math.sin(.35*a);break
    case 'oxbow': h=-.36*(1-smooth(.6,3.5,Math.abs(sweep+1.86)))+.24*edge;break
    case 'thaw': h=-.21*Math.exp(-1.69*(Math.abs(sweep)-.91)**2)+.11*grain;break
    case 'blowdown': h=.32*n+.14*grain+.06*Math.cos(1.64*a);break
    case 'headland': h=-.105*u+.15*grain+.11*Math.tanh(2*sweep);break
    case 'saddle': h=.66*Math.cos(.17*a)+.1*v-.37*edge;break
    case 'teeth': h=.34*Math.tanh(3*Math.sin(.27*a))+.22*n;break
    case 'fork': h=.63*Math.exp(-.64*sweep*sweep)-.25+.69*edge;break
    case 'dune': {
      const phase=.217*a+.32*n
      h=(.92*Math.sin(phase)+.29*Math.sin(2*phase+1.12))*(1+.35*n)+.032*Math.sin(3.4*a)
      break
    }
    case 'arroyo': h=1.23*smooth(1.95,6.1,Math.abs(sweep*.83))+.36*Math.tanh(1.6*n)+.27*Math.sin(.6*a);break
    case 'moraine': h=.35*n+.115*grain+.21*Math.tanh(.69*sweep);break
    case 'chute': h=.52*smooth(1.65,5.7,Math.abs(sweep))+.22*n+.071*grain;break
    case 'cornice': h=.37*Math.sin(.28*a)+.046*v+1.06*smooth(2.74,7.2,sweep);break
    case 'shingle': h=.22*Math.sin(.73*a)+.21*grain;break
    case 'lagoon': h=.21*Math.cos(.49*a)-.14*clamp(u,-1.9,3.2);break
    case 'causeway': h=.11*Math.cos(.49*a)+.087*grain;break
  }
  return h*mask*z.power*(winter?.68+.32*edge:1)
}
