// One immutable selection per drive. Reloading releases the previous GPU resources.
export const vehicles=[
  {id:'kestrel',fairlead:.813,name:'Kestrel',driver:'Mira Sen',type:'Expedition 4×4',body:2160,cg:1.04,torque:441,steer:.60,spring:1,pitch:1,roof:1.99,rear:-2.15},
  {id:'gannet',name:'Gannet',driver:'Eli Park',type:'Trail pickup',body:2030,cg:.97,torque:490,steer:.56,spring:1.09,pitch:.86,roof:1.74,rear:-.83},
  {id:'viper',open:true,name:'Viper',driver:'Zara Cruz',type:'Rock racer',body:1660,cg:.88,torque:472,steer:.68,spring:.81,pitch:1.24,roof:1.73,rear:-.81},
  {id:'thar',name:'Thar 126',driver:'Arjun Rao',type:'Open-top trial 4×4',fairlead:1.092,open:true,body:1840,cg:1.01,torque:465,steer:.64,spring:.97,pitch:.78,roof:1.866,rear:-.694}
]
export const trails=[
  {id:'mesa',name:'Red Mesa',type:'Sandstone steps',gates:[52,118,192,268,350,445],seed:0,fog:0xe3c9b8,haze:.00593},
  {id:'pine',name:'Pine Divide',type:'Forest climb',gates:[61,143,213,297,374,456],seed:384,fog:0xacc3c9,haze:.0077},
  {id:'coast',name:'Basalt Coast',type:'Cliffside gravel',gates:[46,110,187,256,345,433],seed:867,fog:0x9ec6d7,haze:.0051},
  {id:'flint',name:'Flint Stair',type:'Split rock shelves',biome:'mesa',seed:192,
    km:8.3,fog:0xe7b591,haze:.0066},
  {id:'cedar',name:'Cedar Basin',type:'Forest thaw & black ice',biome:'pine',seed:643,
    km:8.8,fog:0x9eafa6,haze:.0098},
  {id:'cape',name:'Needle Cape',type:'Exposed ridgeline',biome:'coast',seed:211,
    km:9.1,fog:0xa4d6de,haze:.0048},
  {id:'kiln',name:'Sunken Kiln',type:'Dry river descent',biome:'mesa',seed:381,
    km:8.6,fog:0xe8c9a2,haze:.008},
  {id:'summit',name:'Fir Summit',type:'Snowdrifts & ice',biome:'pine',seed:721,
    km:9.6,fog:0xd0e2ef,haze:.008},
  {id:'ebb',name:'Ebb Point',type:'Low tidal shelves',biome:'coast',seed:475,
    km:9.3,fog:0x91b2ca,haze:.0074}
]
// Survey the centre line at quarter-metre intervals, including grade.
const paths={
  flint:s=>[18*Math.sin(.019*s)+12*Math.sin(.034*s)+4*Math.sin(.064*s)*Math.sin(.0041*s),
    .008*s+8*Math.sin(.011*s)+1.4*Math.sin(.059*s)],
  cedar:s=>[25*Math.sin(.016*s)-6*Math.sin(.071*s+.8*Math.sin(.009*s)),
    11*Math.cos(.0095*s)+1.9*Math.sin(.036*s)],
  cape:s=>[19*Math.cos(.026*s)-19+8*Math.sin(.049*s)+4*Math.sin(.071*s)*Math.cos(.008*s),
    19+8*Math.sin(.015*s)-3*Math.sin(.037*s)],
  kiln:s=>[30*Math.sin(.011*s)+12*Math.sin(.025*s)+4*Math.sin(.037*s),
    115-s*.014+4*Math.cos(.021*s)-1.2*Math.sin(.059*s)],
  summit:s=>[20*Math.sin(.029*s)+8*Math.cos(.046*s)-8+3*Math.sin(.076*s),
    s*.035+5*Math.cos(.014*s)+1.15*Math.cos(.057*s)],
  ebb:s=>[18*Math.sin(.019*s)+10*Math.sin(.033*s)+3*Math.cos(.083*s)-3,
    5.2+2*Math.cos(.028*s)+1.15*Math.sin(.048*s)]
}
function survey(t){
  const size=4*(1000*t.km+1100),x=new Float64Array(size),y=new Float64Array(size),distance=new Float64Array(size)
  const path=paths[t.id],gates=[]
  let target=58
  for(let i=0;i<size;i++){
    const s=i/4-500
    const point=path(s)
    x[i]=point[0];y[i]=point[1]
    if(s<=0)continue
    distance[i]=distance[i-1]+Math.hypot(.25,x[i]-x[i-1],y[i]-y[i-1])
    if(distance[i]>=target&&target<t.km*1000-95){
      gates.push(s)
      target+=130+Math.round(29*Math.sin(s*.017+t.seed))
    }
    if(!t.gates&&distance[i]>=t.km*1000){
      gates.push(s)
      t.gates=gates
    }
  }
  function read(array,s){
    const index=Math.max(0,Math.min(size-2,(s+500)*4)),i=index|0
    return array[i]+(array[i+1]-array[i])*(index-i)
  }
  t.path={road:s=>read(x,s),base:s=>read(y,s),distance:s=>read(distance,s)}
}
for(const t of trails)if(t.km)survey(t)
const query=new URLSearchParams(globalThis.location?.search)
export const vehicle=vehicles.find(v=>v.id===query.get('vehicle'))||vehicles[0]
export const trail=trails.find(t=>t.id===query.get('trail'))||trails[0]
const biome=trail.biome??trail.id
export const isWinter=t=>t.id==='summit'||t.id==='cedar'
export const winter=isWinter(trail)
export const forest=biome==='pine',coast=biome==='coast'
