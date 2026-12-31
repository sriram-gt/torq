// Simulation calibration for the fitted tyres and rig, in SI units.
// Hub mass, tread width, underbody clearance, loose-ground bite, steering
// response, low-range reduction and a concise description for the garage.
const setups={
  kestrel: [64,.318,.39,1,9,2.42,'High clearance · steady crawl'],
  gannet:  [63,.286,.35,.96,8.3,2.28,'Strong pull · light tail'],
  viper:   [52,.344,.42,1.14,11.8,2.63,'Wide tyres · quick steering'],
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
  // Relative footprint loading. Use the static weight for the tyre size,
  // then modulate it with the instantaneous suspension load in the solver.
  const pressure=Math.min(1.54,Math.max(.39,mass/(4*width*v.radius*4760)))
  return {hub,width,clearance,bite,response,reduction,character,mass,pressure}
}
