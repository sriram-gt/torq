import * as T from 'three'
import {coat,group,box,panel,batch,piece} from './cabin-parts.js'

// Paint the lettering at high resolution before mipmapping. A cutout keeps
// the film depth tested against the cage, mirrors and body panels.
export function marking(w,h,paint,lit=false){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const opts={map,alphaTest:.26}
  return lit?new T.MeshBasicMaterial(opts):
    new T.MeshStandardMaterial({...opts,roughness:.48,emissive:0x111111,emissiveMap:map})
}

function letter(ctx,text,x,y,size,color='#fff',italic=false){
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color
  ctx.font=(italic?'italic ':'')+'900 '+size+'px Arial'
  ctx.fillText(text,x,y)
}
function band(ctx,x,y,w,h,color){
  ctx.fillStyle=color;ctx.fillRect(x,y,w,h)
}
// Wrap a transfer across the quarter-round shoulder of the tapered hood.
// The grid follows the same nine bend segments as the Blender sheet metal.
function shoulder(parent,side,m,start,end){
  const g=new T.PlaneGeometry(1,1,1,10)
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++){
    const row=i>>1,t=row===10?Math.PI/2:row*Math.PI/18
    const y=i%2?end:start,u=(y-.862)/1.159
    const x=.792-.132*u-.103+.106*Math.sin(t)
    const h=1.682-.027*u-.103+.106*Math.cos(t)
    position.setXYZ(i,side*x,row===10?1.465:h,-y)
    uv.setXY(i,side>0?i%2:1-i%2,row===10?0:1-row*.066)
  }
  g.computeVertexNormals()
  if(side<0){
    const index=g.index.array
    for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]]
    g.computeVertexNormals()
  }
  m.side=T.DoubleSide
  piece(parent,g,m,0,0,0)
}
export function decorate(root){
  const labels=group(root)
  const card=marking(640,608,g=>{
    band(g,0,0,640,608,'#fbfcf6')
    band(g,0,0,640,153,'#f7da22')
    letter(g,'FORCE',105,48,48,'#202326',true)
    letter(g,'MOTORS',106,99,31,'#202326')
    letter(g,'RFC',545,80,76,'#202326',true)
    letter(g,'RAINFOREST',327,46,28,'#272b2c')
    letter(g,'CHALLENGE',327,92,31,'#272b2c')
    letter(g,'126',320,366,328,'#13171c')
    band(g,0,536,640,72,'#f6d525')
    letter(g,'I N D I A    /    4 x 4',320,572,36,'#151d25',true)
  })
  const stack=marking(224,1408,g=>{
    const names=['RFC','FORCE','MT','4X4','RALLY','OFF ROAD','GOA','TRAIL','INDIA','126']
    for(let i=0;i<names.length;i++){
      const y=72+i*139,col=['#db2221','#e8ebe0','#eaeaea','#c02022','#2172a7'][i%5]
      g.fillStyle=col
      if([1,4,6,7].includes(i))g.fillRect(14,y-43,196,84)
      else{g.beginPath();g.ellipse(112,y,94,61,0,0,Math.PI*2);g.fill()}
      letter(g,names[i],112,y,i===5?31:i===1||i===4?42:54,col[1]==='e'?'#1c2a30':'#fff',true)
    }
  })
  const screen=marking(1280,128,g=>{
    band(g,0,0,1280,128,'#244765')
    letter(g,'M KELACHANDRA',640,69,111,'#fffcf0',true)
  })
  const crest=marking(448,480,g=>{
    band(g,0,0,448,315,'#f4f2e8')
    letter(g,'FORCE',224,203,98,'#243249',true)
    band(g,20,263,408,11,'#cf2834')
    letter(g,'MOTORSPORT',224,406,48,'#fafafa')
  })
  const ribbon=marking(448,480,g=>{
    band(g,0,0,448,256,'#f5f3ec')
    band(g,16,0,12,256,'#161922')
    band(g,420,0,12,256,'#161922')
  })
  const wings=marking(400,212,g=>{
    g.fillStyle='#cf2130';g.beginPath();g.ellipse(200,106,196,101,0,0,Math.PI*2);g.fill()
    letter(g,'RFC',200,100,136,'#fff9ec',true)
  })
  const stripe=marking(256,1024,g=>{
    band(g,0,0,256,1024,'#f3f2ef');band(g,18,0,9,1024,'#243143')
    band(g,229,0,9,1024,'#243143')
  })
  const id=marking(512,132,g=>{
    letter(g,'THAR',256,62,128,'#edece4',true)
  })
  const winch=marking(320,128,g=>letter(g,'WARN',160,68,86,'white',true))
  panel(labels,screen,0,2.272,-.753,.71,.062).rotation.set(.175,Math.PI,0)
  panel(labels,winch,.019,1.366,-2.48,.126,.049).rotation.y=Math.PI
  panel(labels,id,-.581,1.522,2.384,.165,.044)
  for(const s of [-1,1]){
    panel(labels,card,s*.906,1.28,-.056,.457,.397).rotation.y=s*Math.PI/2
    panel(labels,stack,s*.963,1.681,.707,.153,.947).rotation.y=s*Math.PI/2
    panel(labels,stripe,s*.418,1.676,-1.443,.154,1.137).rotation.x=-Math.PI/2-.023
    shoulder(labels,s,crest,.977,1.214)
    shoulder(labels,s,ribbon,1.644,1.846)
    panel(labels,wings,s*.935,1.344,-2.126,.204,.12).rotation.set(-2.191,0,Math.PI)
    panel(labels,id,s*.906,1.402,-.46,.17,.036).rotation.y=s*Math.PI/2
  }
  batch(labels)
  // Stowed recovery blanket and webbing suspended on the external stinger.
  const folded=group(root,-.013,1.535,-2.65)
  folded.name='Winch damper'
  folded.rotation.set(.25,-.28,.29)
  const webbing=coat(0x1c2026),edge=coat(0x3f444c)
  box(folded,webbing,0,-.314,0,.378,.543,.043,.018)
  for(const s of [-1,1]){
    box(folded,edge,s*.173,-.314,-.018,.016,.514,.015,.006)
    box(folded,webbing,s*.069,-.035,0,.023,.167,.021,.004).rotation.z=s*.93
  }
  const print=marking(448,512,g=>{
    g.save();g.translate(220,212);g.rotate(-.24)
    band(g,-149,-85,298,170,'#f1ede1');band(g,-141,-77,282,154,'#cb1625')
    letter(g,'WARN',0,0,86,'#fff',true)
    g.restore()
    letter(g,'G O   P R E P A R E D',224,419,34,'#fdf9ee')
  })
  panel(folded,print,0,-.328,-.024,.334,.426).rotation.y=Math.PI
  batch(folded)
  return c=>{folded.visible=!c.line}
}
