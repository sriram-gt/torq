// One immutable selection per drive. Reloading releases the previous GPU resources.
export const vehicles=[
  {id:'kestrel',name:'Kestrel',type:'Expedition 4×4',body:2160,cg:1.04,torque:441,steer:.60,spring:1,pitch:1,roof:1.99,rear:-2.15},
  {id:'gannet',name:'Gannet',type:'Trail pickup',body:2030,cg:.97,torque:490,steer:.56,spring:1.09,pitch:.86,roof:1.74,rear:-.83},
  {id:'viper',name:'Viper',type:'Rock racer',body:1660,cg:.88,torque:472,steer:.68,spring:.81,pitch:1.24,roof:1.73,rear:-.81}
]
export const trails=[
  {id:'mesa',name:'Red Mesa',type:'Sandstone steps',gates:[52,118,192,268,350,445],seed:0,fog:0xe3c9b8,haze:.00593},
  {id:'pine',name:'Pine Divide',type:'Forest climb',gates:[61,143,213,297,374,456],seed:384,fog:0xacc3c9,haze:.0077},
  {id:'coast',name:'Basalt Coast',type:'Cliffside gravel',gates:[46,110,187,256,345,433],seed:867,fog:0x9ec6d7,haze:.0051}
]
const query=new URLSearchParams(globalThis.location?.search)
export const vehicle=vehicles.find(v=>v.id===query.get('vehicle'))||vehicles[0]
export const trail=trails.find(t=>t.id===query.get('trail'))||trails[0]
export const forest=trail.id==='pine',coast=trail.id==='coast'
