// Cross-sections are shared by the visual mesh, ford surface, tread and tyre
// contacts. Distances and water levels are in metres, including at tile seams.
import {trail} from './catalog.js'
import {featureRelief,splitLine} from './lines.js'
import {reachHeight,weatheredLine} from './terrain-reaches.js'
import {road,base,noise,smooth,clamp,random,end} from './world.js'
export const shelf=trail.terrain==='shelf',gorge=trail.terrain==='gorge'
export const stream=gorge||trail.terrain==='river'
// Surveyed reaches: station, channel offset, half width, thalweg depth,
// current speed. The entrance braids around gravel bars, crosses the road,
// then leaves a long dry terrace before the upstream narrows.
const keys=gorge?[
  [-60,6,2.3,.18,.76],[0,2.38,2.7,.19,1.05],[17,-1.1,2.42,.29,1.38],
  [47,-5,2.7,.28,.65],[71,5.8,2.1,.19,1.92],[126,6,2.6,.25,1.37],
  [139,1.4,1.9,.32,2.15],[184,.4,3.6,.36,.77],[208,-6,2,.19,1.86]
]:[
  [-80,14,5,.33,.46],[0,4.7,6.8,.29,.78],[9,2.4,6.6,.28,1.02],
  [24,-2.1,4.9,.36,1.52],[44,-13,4.1,.26,1.72],[71,-15,5.5,.24,1.16],
  [91,13,5.2,.29,1.64],[134,16,8.4,.38,.49],[186,12,5.1,.32,1.24],
  [207,-12,4.4,.26,1.39],[244,-15,3.6,.27,1.96],[269,3.5,6.8,.4,.68],
  [305,-1.3,8.5,.38,.52],[348,.3,4.8,.31,1.55],[372,14,4.3,.29,1.33],
  [447,11,5.7,.27,.91],[524,14,5.9,.25,.86]
]
const bars=gorge?[]:[[14,-.33,6.3,1.36],[132,.17,22,2.65],[293,.42,16,2.26]]
const rng=random(trail.seed+751)
let bank=1
while(stream&&keys.at(-1)[0]<end+450){
  const last=keys.at(-1),p=rng()
  const width=gorge?1.9+2.11*rng():3.6+5.4*rng()
  const speed=.48+1.92*(1-width/(gorge?4.8:10))+.48*rng()
  if(p<.48)bank*=-1
  const d=p>.69?(rng()-.5)*width:bank*width*(1.68+.96*rng())
  const length=Math.max(Math.abs(last[1]-d)*.97+7,(gorge?14:21)+rng()**2*(gorge?55:121))
  const station=last[0]+length
  keys.push([station,d,width,.16+rng()*(gorge?.18:.26),speed])
  if(!gorge&&width>6.8&&rng()<.77)bars.push([station,(rng()-.5)*.86,7+17*rng(),1.2+1.33*rng()])
}
// Tabulate these fields once. Rendering, audio and wheel contact all read
// continuous values at the same station, even across a tile boundary.
const fields=Array.from({length:7},()=>new Float32Array(stream?4*(Math.ceil(end)+600):1))
if(stream){
  let j=0,travel=0
  for(let i=0;i<fields[0].length;i++){
    const s=i*.25-250
    while(j<keys.length-2&&s>keys[j+1][0])j++
    const a=keys[j],b=keys[j+1],t=smooth(a[0],b[0],s)
    const read=k=>a[k]+(b[k]-a[k])*t
    fields[0][i]=road(s)+read(1)+(gorge?.76:1.14)*noise(.047*s,14)
    fields[1][i]=read(2)*(1+.126*noise(.084*s,28))
    fields[2][i]=read(3)
    fields[3][i]=read(4)
    // Integrating distance / speed gives a single phase across bends and
    // tile boundaries. Water textures accelerate with the local current.
    if(i)travel+=Math.hypot(.25,fields[0][i]-fields[0][i-1])/fields[3][i]
    fields[6][i]=travel
    for(const [mid,f,r,w] of bars)if(Math.abs(s-mid)<r){
      fields[4][i]=f*fields[1][i]
      fields[5][i]=w*Math.sqrt(1-((s-mid)/r)**2)
    }
  }
}
function field(k,s){
  const u=clamp((s+250)*4,0,fields[k].length-1),i=Math.floor(u)
  return fields[k][i]+(u-i)*((fields[k][i+1]??fields[k][i])-fields[k][i])
}
export const centre=s=>field(0,s),halfWidth=s=>field(1,s)
export const current=s=>field(3,s)
export const travelTime=s=>field(6,s)
export const barCentre=s=>centre(s)+field(4,s)
export const barWidth=s=>field(5,s)
export function flowAt(x,s,out){
  const slope=(centre(s+1.5)-centre(s-1.5))/3
  const across=(x-centre(s))/halfWidth(s)
  const v=current(s)*(1-.57*clamp(across*across))*(1+.13*noise(x*.4,s*.3))
  out.flowS=-v/Math.hypot(1,slope)
  out.flowX=out.flowS*slope
  return out
}
export function channel(x,s){
  return Math.abs(x-centre(s))/halfWidth(s)
}
export function depthAt(x,s,y){
  if(!stream||channel(x,s)>1.16)return 0
  return Math.max(0,base(s)-y)
}
export function compound(x,s,u,out){
  const n=noise(x*.31,s*.22)
  const rock=smooth(.39,.86,n+.24*Math.cos(.183*s+u))*.78
  const water=shelf?0:1-smooth(.63,1.37,channel(x,s))
  out[0]=shelf?.14:.045
  out[2]=rock*(1-water*.68)
  out[1]=(1-out[0]-out[2])*(shelf?.57+.23*n:.14+.8*water)
  return out
}
// A second, tighter line pinches back into the main bed where the creek bends.
export function wheelLine(x,s,u){
  if(!stream)return shelf?weatheredLine(x,s,u):u
  const bypass=u-splitLine(s)
  // On a bank the second line follows the shore. In the bed drivers can
  // take the shallows nearest the gravel bar or stay in the current.
  const second=u-clamp(centre(s)-road(s)+(centre(s)>road(s)?-1:1)*halfWidth(s)*.77,-6.4,6.4)
  const side=Math.abs(second)<Math.abs(bypass)?second:bypass
  return Math.abs(side)<Math.abs(u)?side:u
}
export function relief(x,s,u){
  const d=Math.abs(u),fine=noise(x*1.64,s*1.79),n=noise(x*.52,s*.64),b=noise(.13*x,.094*s)
  const roll=.042*fine+.079*n+.147*b+featureRelief(s,u)
  const line=Math.abs(wheelLine(x,s,u))
  const rut=Math.exp(-9*(line-.96)**2)
  if(shelf){
    const inside=smooth(2.15,4.8,-u+b*.57)
    const verge=smooth(2.12,4.1,u+b*.59-.81*splitLine(s))
    const wall=inside*(.28+Math.min(39,Math.max(0,-u-2.1))*(1.08+.52*noise(.075*x,.048*s))+.64*n)
    const drop=verge*(.62+Math.min(74,Math.max(0,u-2.22))*(.79+.25*noise(.064*x,.029*s))+.55*b)
    const ledges=smooth(.3,.89,Math.sin(.075*s))*(.12*Math.tanh(Math.sin(1.52*s+u*.91)*3)+.084*n)
    const far=smooth(16,103,d)*(11*noise(.03*x,.024*s)+5*noise(.13*x,.075*s))
    const near=base(s)+roll-.051*rut+ledges+wall-drop+far-.056*clamp(u,-3,3)+reachHeight(x,s,u)
    const basin=54+.051*s+(u<0?41:-39)+18*noise(x*.014,s*.015)+7*noise(x*.037,s*.035)
    return near+(basin-near)*smooth(23,82,Math.abs(x-road(s)))
  }
  const c=channel(x,s)
  const wet=1-smooth(.59,1.15,c+.06*n)
  const depth=field(2,s)+.047*Math.sin(.21*s)+.038*Math.sin(.61*s+.44*x)
  const gravelBar=field(5,s)
  const island=gravelBar?smooth(-.38,.67,gravelBar-Math.abs(x-centre(s)-field(4,s))):0
  const gravel=roll*.77+.033*Math.sin(s*3.1+x*1.5)
  const bank=gorge?3.1:11
  const rise=Math.max(0,d-bank-1.3*b)
  const slope=gorge?.83+.29*noise(.081*x,.05*s):.31+.2*noise(.038*x,.024*s)
  const ridge=Math.min(42,rise)*slope+smooth(6,56,rise)*(8+7*noise(.034*x,.022*s)+2*b)
  const terraces=gorge?0:smooth(6,17,d)*(.36*Math.tanh(4*Math.sin(.86*rise+.81*b)))
  const landing=smooth(1.07,1.5,c)*smooth(2,5,line)
  const banks=.245+.25*smooth(1.28,3,c)+smooth(1.18,1.85,c)*(ridge+terraces)
  const near=base(s)+banks*(1-wet)-depth*wet+island*(depth+.22)+gravel-.064*rut+.11*landing+.09*n*landing
  const far=base(s)+(gorge?32:17)+14*noise(x*.014,s*.018)+5*noise(x*.077,s*.044)
  return near+(far-near)*smooth(gorge?18:23,73,Math.abs(x-road(s)))
}
