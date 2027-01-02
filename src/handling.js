// Bead radius, section width, pattern repeats and tread depth in mm.
// The axles stay at their measured heights. Taller blocks cut into the belt.
export const moulds={
  scorpio:[241,282,32,17],roxx:[245,298,30,18],xuv:[253,269,38,13],
  lc300:[262,304,32,17],fortuner:[238,274,32,14],hilux:[242,291,30,19],
  wrangler:[234,302,28,20],willys:[213,187,28,16],jay:[243,223,30,17],
  buggy:[295,450,26,31],polaris:[184,236,22,25]
}

// Simulation calibration for the fitted tyres and rig, in SI units.
// Hub mass, tread width, underbody clearance, loose-ground bite, steering
// response, low-range reduction and a concise description for the garage.
const setups={
  scorpio: [53,.255,.22,.99,8.6,2.47,'Low-end torque · supple ride'],
  roxx:    [55,.268,.24,1.08,9.4,2.58,'Long travel · loose climbs'],
  xuv:     [46,.238,.19,.89,10.1,2.16,'Quick turn-in · low clearance'],
  lc300:   [65,.284,.238,1.02,7.6,2.61,'Heavy · stable in current'],
  fortuner:[51,.266,.222,1.01,9.1,2.53,'Short gearing · firm ride'],
  hilux:   [54,.261,.239,.98,8.1,2.56,'Long wheelbase · light tail'],
  wrangler:[57,.282,.258,1.11,9.8,2.72,'Tight turns · strong crawl'],
  willys:  [35,.175,.221,.97,9.3,1.99,'Light · narrow track'],
  jay:     [39,.211,.243,1.04,9.9,2.07,'Short wheelbase · nimble'],
  buggy:   [67,.381,.465,1.19,10.7,2.89,'Soft ground · big tyres'],
  polaris: [21,.227,.285,1.12,12.1,1,'Agile · sensitive to current']
}

export function handling(v){
  const [hub,width,clearance,bite,response,reduction,character]=setups[v.id]
  const mass=v.body+4*hub
  const [,section,blocks,depth]=moulds[v.id]
  // More open grooves evacuate soft material at the expense of rolling
  // resistance. Only the contact patch (narrower than the sidewalls) bears load.
  const lugRatio=depth*.001/(2*Math.PI*v.radius/blocks)
  // Relative footprint loading. Use the static weight for the tyre size,
  // then modulate it with the instantaneous suspension load in the solver.
  const pressure=Math.min(1.54,Math.max(.39,mass/(4*width*v.radius*4760)))
  return {hub,width,clearance,bite,response,reduction,character,mass,pressure,lugRatio,section,depth}
}
