// Local metres. The surface is fitted to the exterior of the original glass.
// y increases up the body, z rearwards. s is distance up the inclined pane.
// All wiping, water and blade geometry share the same coordinates.
function pane(width,low,high,y,z,slope,bow=0,curve=0,twist=0){
  const scale=Math.hypot(1,slope)
  return {width,low,high,y,z,slope,bow,curve,twist,scale,height:(high-low)*scale}
}
export const panes={
  kestrel:pane(1.75,1.586,2.129,1.858,-.978,.466),
  gannet:pane(1.85,1.526,2.134,1.83,-1.042,.554),
  viper:pane(1.56,1.517,2.165,1.841,-.759,.735),
  scorpio:pane(1.41,1.242,1.673,1.451,-.674,1.316,.21,.392,.012),
  roxx:pane(1.538,1.31,1.754,1.532,-.544,.399),
  xuv:pane(1.412,1.194,1.631,1.405,-.878,1.7,.202,.496,-.03),
  lc300:pane(1.453,1.325,1.731,1.524,-.754,1.36,.183,.89,-.093),
  fortuner:pane(1.306,1.215,1.594,1.404,-.796,1.557,.193,1.058,.178),
  hilux:pane(1.34,1.277,1.664,1.471,-.976,1.554,.183,1.04,.162),
  wrangler:pane(1.37,1.312,1.695,1.508,-.244,.71,.032,.063,-.017),
  willys:pane(1.324,1.298,1.58,1.438,-.088,.223),
  jay:pane(1.089,1.254,1.577,1.417,-.102,.335),
  buggy:pane(1.15,1.557,1.964,1.762,-.096,.389),
  polaris:pane(.784,1.07,1.552,1.311,-.448,.39)
}
export function onGlass(glass,x,s,lift,out){
  const {low,y,z,scale,slope,bow,curve,twist}=glass
  const dy=low+s/scale-y
  const depth=z+dy*(slope+curve*dy)+x*x*(bow+dy*twist)
  return out.set(x,y+dy+lift*slope/scale,depth-lift/scale)
}

// Each blade sweeps its own sector. Left and right hand drive use opposite
// linkages. Split windscreens use top-mounted, short pendulum blades.
export function linkage(id){
  const {width:w,height:h}=panes[id]
  if(id==='willys'||id==='jay'){
    return [-1,1].map(side=>({x:side*w*.25,s:h+.011,r:h*.965,from:.17,
      dir:side,vertical:-1,park:.82,sweep:1.5}))
  }
  if(id==='polaris')return [{x:0,s:.016,r:.411,from:.16,dir:-1,vertical:1,park:.35,sweep:2.44}]
  const hand=['scorpio','xuv','roxx','fortuner','hilux'].includes(id)?1:-1
  return [0,1].map(i=>{
    const x=hand*w*(i?-.048:.35)
    const r=Math.min(h*(i ? .88:.95),w*(i ? .435:.504))
    return {x,s:.014,r,from:.16,dir:-hand,vertical:1,park:i ? .057:.095,
      sweep:i?1.48:1.717}
  })
}

// A crank completes a return stroke before the motor parks. The dwell
// between strokes disappears in sustained rain and shrinks with road speed.
export function motor(){
  let phase=0,delay=0
  return (rain,speed,dt)=>{
    delay=Math.max(0,delay-dt)
    if(phase===0&&(rain<.07||delay>0))return 0
    const demand=Math.min(1,rain*(.86+Math.abs(speed)*.035))
    phase+=dt*(.68+.36*demand)
    if(phase>=1){
      phase=0
      delay=Math.max(0,1.65-2.4*demand)
    }
    return .5-.5*Math.cos(phase*2*Math.PI)
  }
}
