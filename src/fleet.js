// Model-space measurements in metres. The four tyre pivots share the yaw
// origin at the midpoint between axles. Power and mass are game tuning values.
function model(id,name,type,series,body,torque,track,base,radius,front,back,fairlead,eye,steering,hood,glass,paint,lights={}){
  const scale=body/2160
  return {id,name,type,series,imported:true,body,torque,track,base,radius,front,back,fairlead,
    eye,steering,hood,glass,paint,lights,open:series==='Open',
    nose:id==='buggy'?1.765:front+(id==='polaris'?.098:.143),roof:eye[1]+.12,rear:-base*.41,
    cg:Math.min(eye[1]*.54,track*.96),spring:id==='polaris'?.20:Math.max(.38,scale),steer:base<2.4?.49:.59,
    pitch:id==='polaris'?1.87:body<1450?1.25:id==='lc300'?.84:1}
}
export const imports=[
  model('scorpio','Scorpio-N','Mahindra · 2022','SUVs',1850,395,.787,2.752,.38,2.234,2.44,.61,
    [.39,1.519,.204,-.242],[.39,1.204,-.323,.43],1.34,[15,21,30,42],7,{head:[14,17,18],brake:[25,26,29],reverse:[27,28]}),
  model('roxx','Thar ROXX','Mahindra · 5-door','SUVs',1830,380,.795,2.946,.394,2.143,2.47,.63,
    [.411,1.593,.268,-.248],[.411,1.236,-.318,.32],1.39,[5],17,{head:[23],brake:[4],reverse:[7]}),
  model('xuv','XUV700','Mahindra · 2022','SUVs',1720,377,.844,2.85,.391,2.36,2.42,.58,
    [.395,1.479,.15,-.225],[.395,1.162,-.436,.48],1.28,[38],-1),
  model('lc300','Land Cruiser 300','Toyota · VX.R','SUVs',2330,575,.828,2.858,.399,2.36,2.613,.68,
    [-.437,1.558,.136,-.237],[-.437,1.25,-.348,.39],1.42,[4,9,13],6),
  model('fortuner','Fortuner','Toyota · 2021','Trail',1830,430,.759,2.696,.344,2.328,2.372,.602,
    [.367,1.448,.097,-.252],[.367,1.134,-.43,.42],1.28,[26,30],2,{brake:[23]}),
  model('hilux','Hilux','Toyota · 2022','Trail',1910,450,.787,3.082,.382,2.528,2.80,.61,
    [.375,1.522,-.054,-.24],[.375,1.221,-.621,.43],1.36,[38,46,54],16,{head:[43,44,45],brake:[48,53],reverse:[49,50]}),
  model('wrangler','Wrangler','Jeep · Sport S','Trail',1770,361,.793,2.432,.393,1.995,2.317,.628,
    [-.386,1.532,.494,-.252],[-.38815,1.25015,.1093,.274],1.36,[15,26,31],0,{brake:[20],head:[47]}),
  model('willys','Willys MB','Jeep · 1944','Open',981,172,.644,2.03,.363,1.54,1.816,.521,
    [-.378,1.406,.526,-.292],[-.378,1.11,.06,.55],1.13,[13],null),
  model('jay','Willys Jeep','Jay-Artist · Classic','Open',1040,191,.629,2.06,.393,1.613,1.79,.548,
    [-.317,1.409,.544,-.297],[-.317,1.16,.067,.78],1.13,[30],13,{head:[28]}),
  model('buggy','Mountain Buggy','Willys · Crawler','Open',1475,455,1.022,2.71,.564,1.92,1.92,1.032,
    [-.426,1.744,.59,-.303],[-.426,1.398,-.01,.42],1.46,[4],null),
  model('polaris','Scrambler XP','Polaris · 1000','Open',410,98,.48,1.344,.345,1.028,1.036,.496,
    [0,1.633,.397,-.337],[0,1.18,-.262,1.57],1.33,[37],null,{brake:[36],head:[39]})
]
