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
}
export function onGlass(glass,x,s,lift,out){
  const {low,y,z,scale,slope,bow,curve,twist}=glass
  const dy=low+s/scale-y
  const depth=z+dy*(slope+curve*dy)+x*x*(bow+dy*twist)
  return out.set(x,y+dy+lift*slope/scale,depth-lift/scale)
}

// Nominal rubber length in mm, transverse pivot as a fraction of glass
// width, spindle-to-tip radius in mm, park and sweep in degrees. The two
// sides can have different pivot heights, leverage and end stops.
const assemblies={
  //                          Driver                    Passenger
  kestrel: ['frame',-1,.87,1.33,[457,.352,556,7,92], [432,-.046,529,4,81]],
  gannet:  ['hybrid',-1,.91,1.58,[559,.342,666,4,97],[457,-.055,581,7,79]],
  viper:   ['beam',-1,1.16,.84,[635,.328,722,6,93],[483,-.064,612,3,88]],
  scorpio: ['hybrid',1,1.01,1.57,[559,.365,668,6,94],[457,-.056,562,3,84]],
  roxx:    ['frame',1,.97,1.84,[356,.315,448,5,104],[356,-.113,436,4,98]],
  xuv:     ['beam',1,1.09,1.22,[610,.351,757,7,96],[381,-.083,547,3,84]],
  lc300:   ['beam',-1,.94,1.14,[600,.378,655,5,93],[550,-.033,619,3,82]],
  fortuner:['hybrid',1,.96,1.72,[550,.373,658,5,93],[400,-.054,556,3,83]],
  hilux:   ['frame',1,.92,1.95,[550,.345,675,7,98],[400,-.085,521,4,87]],
  wrangler:['frame',-1,1.03,1.52,[400,.329,444,4,105],[400,-.098,433,6,99]],
  willys:  ['pendulum',-1,.68,2.84,[229,.25,275,43,91],[229,.25,275,46,88]],
  jay:     ['pendulum',-1,.78,2.17,[254,.25,319,48,87],[254,.25,314,47,90]],
  buggy:   ['beam',-1,1.13,1.02,[330,.329,401,6,102],[305,-.11,382,3,93]]
}
export function linkage(id){
  if(!assemblies[id])return []
  const {width:w,height:h}=panes[id]
  const [style,hand,,,driver,passenger]=assemblies[id]
  const split=style==='pendulum',rad=Math.PI/180
  return [driver,passenger].map(([rubber,pivot,radius,park,sweep],i)=>{
    const side=i?1:-1
    return {style,x:(split?side:hand)*w*pivot,s:split?h+.009:i?.012:.017,r:radius/1000,
      from:1-rubber/radius,dir:split?side:-hand,vertical:split?-1:1,
      park:park*rad,sweep:sweep*rad,phase:i?(split?.19:.038):0}
  })
}

// Two gear speeds with intermittent dwell and an uninterrupted return to
// park. The real linkage slows at both ends of the crank, even at full rain.
export function motor(id='kestrel'){
  const [,,rate,dwell]=assemblies[id]
  let phase=0,delay=0
  return (rain,speed,dt)=>{
    delay=Math.max(0,delay-dt)
    if(phase===0&&(rain<.045||delay>0))return 0
    const demand=Math.min(1,rain*(.88+Math.abs(speed)*.038))
    phase+=dt*rate*(.74+.455*demand)
    if(phase>=1){
      phase=0
      delay=dwell*Math.max(0,1-1.34*demand)**1.45
    }
    return .5-.5*Math.cos(phase*2*Math.PI)
  }
}
