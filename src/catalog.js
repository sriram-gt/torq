// One immutable selection per drive. Reloading releases the previous GPU resources.
export const vehicles=[
  {id:'kestrel',name:'Kestrel',driver:'Mira Sen',type:'Expedition 4×4',body:2160,cg:1.04,torque:441,steer:.60,spring:1,pitch:1,roof:1.99,rear:-2.15},
  {id:'gannet',name:'Gannet',driver:'Eli Park',type:'Trail pickup',body:2030,cg:.97,torque:490,steer:.56,spring:1.09,pitch:.86,roof:1.74,rear:-.83},
  {id:'viper',name:'Viper',driver:'Zara Cruz',type:'Rock racer',body:1660,cg:.88,torque:472,steer:.68,spring:.81,pitch:1.24,roof:1.73,rear:-.81}
]
export const trails=[
  {id:'mesa',name:'Red Mesa',type:'Sandstone steps',gates:[52,118,192,268,350,445],seed:0,fog:0xe3c9b8,haze:.00593},
  {id:'pine',name:'Pine Divide',type:'Forest climb',gates:[61,143,213,297,374,456],seed:384,fog:0xacc3c9,haze:.0077},
  {id:'coast',name:'Basalt Coast',type:'Cliffside gravel',gates:[46,110,187,256,345,433],seed:867,fog:0x9ec6d7,haze:.0051},
  {id:'flint',name:'Flint Stair',type:'Split rock shelves',biome:'mesa',seed:192,
    gates:[34,67,94,141,176,218,251,285,319,362,409,452],fog:0xe7b591,haze:.0066},
  {id:'cedar',name:'Cedar Basin',type:'Root beds & ravines',biome:'pine',seed:643,
    gates:[29,71,105,139,179,221,263,304,333,371,419,458],fog:0x9eafa6,haze:.0098},
  {id:'cape',name:'Needle Cape',type:'Exposed ridgeline',biome:'coast',seed:211,
    gates:[42,81,120,159,191,223,257,303,332,377,407,449],fog:0xa4d6de,haze:.0048},
  {id:'kiln',name:'Sunken Kiln',type:'Dry river descent',biome:'mesa',seed:381,
    gates:[31,60,93,137,176,209,242,273,306,340,365,398,429,461],fog:0xe8c9a2,haze:.008},
  {id:'summit',name:'Fir Summit',type:'Steep timber ascent',biome:'pine',seed:721,
    gates:[33,67,94,125,162,196,230,266,298,333,365,398,430,464],fog:0xc7d9e9,haze:.0062},
  {id:'ebb',name:'Ebb Point',type:'Low tidal shelves',biome:'coast',seed:475,
    gates:[35,61,88,121,154,190,219,255,284,319,345,377,418,453],fog:0x91b2ca,haze:.0074}
]
const query=new URLSearchParams(globalThis.location?.search)
export const vehicle=vehicles.find(v=>v.id===query.get('vehicle'))||vehicles[0]
export const trail=trails.find(t=>t.id===query.get('trail'))||trails[0]
const biome=trail.biome??trail.id
export const forest=biome==='pine',coast=biome==='coast'
