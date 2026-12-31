// Cross-sections are shared by the visual mesh, ford surface, tread and tyre
// contacts. Distances and water levels are in metres, including at tile seams.
import {trail} from './catalog.js'
import {road,base,noise,smooth,clamp} from './world.js'
export const shelf=trail.terrain==='shelf',gorge=trail.terrain==='gorge'
export const stream=gorge||trail.terrain==='river'
export const centre=s=>road(s)+(gorge?
  2.85*Math.sin(.069*s+.18)+1.7*Math.sin(.124*s+.55)+.75:
  10.2*Math.cos(.032*s+1.02)+3.1*Math.sin(.079*s)+2.1*Math.sin(.013*s))
export const halfWidth=s=>gorge?2.38+.52*Math.sin(.11*s)+.41*Math.sin(.23*s):
  5.65+1.05*Math.sin(.046*s+.17)+.68*Math.cos(.092*s)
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
  if(!stream)return u
  const second=u-(gorge?-1:1)*5.5*smooth(.1,.85,Math.sin(.031*s-.62))
  return Math.abs(second)<Math.abs(u)?second:u
}
export function relief(x,s,u){
  const d=Math.abs(u),fine=noise(x*1.64,s*1.79),n=noise(x*.52,s*.64),b=noise(.13*x,.094*s)
  const roll=.042*fine+.079*n+.147*b
  const line=Math.abs(wheelLine(x,s,u))
  const rut=Math.exp(-9*(line-.96)**2)
  if(shelf){
    const inside=smooth(2.15,4.8,-u+b*.57)
    const verge=smooth(2.12,4.1,u+b*.59)
    const wall=inside*(.28+Math.min(39,Math.max(0,-u-2.1))*(1.08+.52*noise(.075*x,.048*s))+.64*n)
    const drop=verge*(.62+Math.min(74,Math.max(0,u-2.22))*(.79+.25*noise(.064*x,.029*s))+.55*b)
    const ledges=smooth(.3,.89,Math.sin(.075*s))*(.12*Math.tanh(Math.sin(1.52*s+u*.91)*3)+.084*n)
    const far=smooth(16,103,d)*(11*noise(.03*x,.024*s)+5*noise(.13*x,.075*s))
    const near=base(s)+roll-.051*rut+ledges+wall-drop+far-.056*clamp(u,-3,3)
    const basin=54+.051*s+(u<0?41:-39)+18*noise(x*.014,s*.015)+7*noise(x*.037,s*.035)
    return near+(basin-near)*smooth(23,82,Math.abs(x-road(s)))
  }
  const c=channel(x,s)
  const wet=1-smooth(.59,1.15,c+.06*n)
  const depth=(gorge?.19:.27)+.07*Math.sin(.21*s)+.033*Math.sin(.61*s+.44*x)
  const gravel=roll*.77+.033*Math.sin(s*3.1+x*1.5)
  const bank=gorge?3.1:11
  const rise=Math.max(0,d-bank-1.3*b)
  const slope=gorge?.83+.29*noise(.081*x,.05*s):.31+.2*noise(.038*x,.024*s)
  const ridge=Math.min(42,rise)*slope+smooth(6,56,rise)*(8+7*noise(.034*x,.022*s)+2*b)
  const terraces=gorge?0:smooth(6,17,d)*(.36*Math.tanh(4*Math.sin(.86*rise+.81*b)))
  const landing=smooth(1.07,1.5,c)*smooth(2,5,line)
  const banks=.245+.25*smooth(1.28,3,c)+smooth(1.18,1.85,c)*(ridge+terraces)
  const near=base(s)+banks*(1-wet)-depth*wet+gravel-.064*rut+.11*landing+.09*n*landing
  const far=base(s)+(gorge?32:17)+14*noise(x*.014,s*.018)+5*noise(x*.077,s*.044)
  return near+(far-near)*smooth(gorge?18:23,73,Math.abs(x-road(s)))
}
