import {trail,winter} from './catalog.js'
import {winterCover} from './terrain-reaches.js'
import {end,finish,dir,road,smooth,random,noise,clamp} from './world.js'

// The terrain, rock and trunk meshes and collision volumes all use the same
// stations. Sectors are wide enough for a slow approach and a second line.
const settings={
  mesa:    [32,62,108,['slab','rock','notch','wash']],
  pine:    [27,40,66,['timber','roots','notch','snag','rock']],
  coast:   [23,38,71,['split','wash','rock','slab']],
  granite: [31,39,76,['slab','notch','rock','split','slab']],
  ford:    [22,42,101,['split','wash','snag','rock','bar','notch']],
  ravine:  [27,38,83,['snag','roots','split','rock','timber','wash']],
  flint:   [28,39,78,['rock','slab','notch','split','slab']],
  cedar:   [34,43,80,['timber','roots','snag','wash','split']],
  cape:    [26,39,87,['notch','rock','wash','slab','split']],
  kiln:    [37,42,92,['wash','bar','rock','split','notch']],
  summit:  [30,41,77,['split','timber','slab','rock','notch']],
  ebb:     [34,43,89,['bar','snag','wash','split','slab']]
}
const [first,min,max,kinds]=settings[trail.id]
const rng=random(41023+trail.seed)
const active=new Array(Math.ceil(end)+64)
export const features=[]
const cliff=trail.id==='granite'
for(let s=first,last='';s<finish-22;s+=min+rng()*(max-min)){
  if(trail.gates.some(g=>Math.abs(g-s)<10))s+=19
  if(s>finish-20)break
  let kind=kinds[features.length?Math.floor(rng()*kinds.length):0]
  if(kind===last)kind=kinds[(kinds.indexOf(kind)+1)%kinds.length]
  last=kind
  const wood=kind==='timber'||kind==='snag'
  const solid=wood||kind==='rock'||kind==='split'
  const side=cliff?1:rng()<.5?1:-1
  const step=trail.id==='ford'&&kind==='split'
  const reach=(step?2.87:cliff?1.63:trail.id==='ravine'?1.85:2.22)+rng()*.24
  const e={s,kind,side,wood,solid,reach,span:14+4*rng(),skew:rng()*1.54-.77,
    rise:.67+.55*rng(),radius:(cliff?.49:.57)+rng()*.29}
  e.u=-(cliff?1.05:kind==='split'?.02:.44+rng()*.48)*side
  features.push(e)
  for(let j=Math.floor(s-e.span);j<=Math.ceil(s+e.span);j++)active[j]=e
}
export const featureAt=s=>active[Math.floor(s)]
export function splitLine(s,e=featureAt(s)){
  return e?e.side*e.reach*(1-smooth(3,e.span,Math.abs(e.s-s))):0
}
// A separate reference trajectory for the unattended test driver only.
// Players choose their own line with unassisted steering.
export function testLine(s){
  const e=featureAt(s)
  if(!e?.solid)return road(s)
  let shift=splitLine(s,e)
  if(winter&&e.kind==='split'){
    // On a divided line the test driver can choose the less icy bank.
    // Leave the actual ice patch and both exits available to the player.
    const across=e.side*e.reach
    const cover=u=>winterCover(road(e.s)+u/Math.cos(dir(e.s)),e.s,u)
    if(cover(across)>1.5&&cover(-across)<1.35)shift=-shift
  }
  return road(s)+shift/Math.cos(dir(s))
}
export function featureRelief(s,u){
  const e=featureAt(s)
  if(!e)return 0
  const d=s-e.s,a=d+u*e.skew
  const edge=(1-smooth(3.1,5.3,Math.abs(u)))*(1-smooth(6,11,Math.abs(d)))
  if(!edge)return 0
  const crossed=1-smooth(.2,2.74,Math.abs(u-e.u))
  let dy
  switch(e.kind){
    case 'slab':dy=.22*(smooth(-4,-3.15,a)+smooth(-1.3,-.6,a)+smooth(1.7,2.75,a))*(1-smooth(3.4,7,a));break
    case 'roots':dy=.132*Math.sin(2.55*a+.34*Math.sin(2*u))*Math.cos(.71*a)+.09*Math.sin(2.7*u+a);break
    case 'wash':dy=-.48*Math.exp(-.21*a*a)+.16*Math.exp(-1.1*(a-3.5)**2);break
    case 'notch':dy=-.39*Math.exp(-1.36*(u+.35*Math.sin(d*.66))**2)+.115*Math.sin(.96*a+u);break
    case 'bar':dy=.31*Math.sin(.87*a+.61*u)*Math.cos(.42*a);break
    default:dy=.085*noise(a*.67,u*.78)-.083*Math.exp(-3*(Math.abs(u-splitLine(s,e))-1)**2)
  }
  return edge*dy*e.rise*(.33+.67*crossed)
}

// No recurring terrain tiles. The surface and the suspension sample this
// continuous, seed-specific field at the same world coordinate.
export function longRelief(x,s,u){
  const d=Math.abs(u),width=1-smooth(4.3,12,d)
  if(!width)return 0
  const n=noise(s*.039,trail.seed+.21*u),b=noise(.0103*s,trail.seed+.0304*x)
  const lane=smooth(-.45,.39,b+.29*n),skew=s+.63*u+1.8*b
  const lip=Math.tanh(4.3*Math.sin(skew*.64+2.2*b))
  const axle=Math.exp(-5*(d-.94)**2)
  let dy=0
  switch(trail.id){
    case 'flint':dy=lane*(.17*lip+.09*noise(.9*x,.89*s))+.86*n;break
    case 'cedar':dy=lane*(.096*Math.sin(skew*2.16)-.134*axle)+.33*n;break
    case 'cape':dy=clamp(u,-3,3)*(.093*b+.089*Math.sin(.067*s))+.081*lip*lane+.38*n;break
    case 'kiln':dy=.54*n+lane*(.037*u*u+.14*Math.sin(skew*.72+u));break
    case 'summit':dy=2.1*b+.31*n+lane*(.085*Math.cos(.81*s+1.2*u)-.082*axle);break
    case 'ebb':dy=.49*b+.18*lane*Math.sin(.79*skew)*Math.cos(1.34*u)+.21*n;break
  }
  return width*dy
}
