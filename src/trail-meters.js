import {pale,muted,amber,red,limit,tau,arc,line,disk,poly,text,gradient,glow,field,icon,time,
  temperature,arrows,indicators,dim,page} from './meter-art.js'

function pointer(g,x,y,angle,length,color,width){
  g.save();g.translate(x,y);g.rotate(angle)
  poly(g,[-length*.18,-width,length,-1.7,length,1.7,-length*.18,width],color)
  line(g,0,0,length-3,0,'#ffecd3',1)
  g.restore()
  disk(g,x,y,width*2.6,'#121316')
  arc(g,x,y,width*2.6,0,tau,'#43464b',1.6)
}

// These gauges sit in the lower sector of the Land Cruiser's large dials.
function auxiliary(g,heat,value){
  const y=101,start=.93,span=1.28
  for(let i=0;i<=8;i++){
    const angle=start+i*span/8
    const a=Math.cos(angle),b=Math.sin(angle)
    line(g,a*66,y+b*66,a*76,y+b*76,i===(heat?0:8)?red:pale,i%4===0?4:1.4)
  }
  text(g,heat?'C':'E',-57,148,16)
  text(g,heat?'H':'F',57,148,16)
  icon(g,heat?'temp':'fuel',0,143,.79)
  pointer(g,0,y,start+span*(1-value),78,red,3.7)
}

export function landCruiserDial(g,d,tach){
  const max=tach?7:260,steps=tach?7:13,value=tach?d.rpm/1000:d.speed
  g.save();g.translate(192,192)
  disk(g,0,0,275,glow(g,0,0,184,'#27292a','#06070a'))
  const rim=gradient(g,0,-182,0,184,'#fcfcfe','#797f86','#f6f4ed')
  arc(g,0,0,186,0,tau,rim,5)
  const start=2.56,sweep=3.79
  arc(g,0,0,166,start,start+sweep,pale,2)
  for(let i=0;i<=steps*4;i++){
    const f=i/(steps*4),a=start+f*sweep,x=Math.cos(a),y=Math.sin(a)
    const major=i%4===0,ink=tach&&f>=.78?red:pale
    line(g,x*177,y*177,x*(major?150:162),y*(major?150:162),ink,major?4:2)
    if(major)text(g,Math.round(f*max),x*130,y*130,tach?25:20,ink,600)
  }
  text(g,tach?'×1000':'km/h',118,27,16)
  if(tach)text(g,'r/min',118,44,15)
  auxiliary(g,tach,tach?d.temp:d.fuel)
  pointer(g,0,0,start+sweep*limit(value/max),177,'#ff243b',6)
  g.restore()
  dim(g,d,384,384)
}

function tabs(g,d,x,y,gap,k){
  const symbols=['speed','car','info','settings']
  for(let i=0;i<4;i++){
    const u=x+(i-1.5)*gap,active=d.state.menu===i
    if(active){
      g.fillStyle=gradient(g,0,y-18*k,0,y+18*k,'#438dd0','#073b81')
      g.fillRect(u-20*k,y-17*k,40*k,34*k)
    }
    icon(g,symbols[i],u,y,.95*k,active?'#ffffff':'#a9bbca')
  }
}
export function toyotaMID(g,c,d){
  const lc=d.state.id==='lc300',hilux=d.state.id==='hilux'
  const w=lc?576:hilux?234:224,cx=w/2,h=384
  const ink=hilux?'#6fccff':lc?'#d4e9fc':'#e6f0ff'
  field(g,w,h,'#04080b','#101723','#030609')
  const s=d.state
  if(lc){
    // The outer columns are the vehicle's oil pressure and voltage scales.
    for(const side of [-1,1]){
      const x=cx+side*239,level=side<0?limit(.24+d.rpm/7100):(d.volts-9)/10
      text(g,side<0?'H':'19V',x,55,20)
      text(g,side<0?'L':'9V',x,316,19)
      for(let j=0;j<11;j++){
        const y=83+20*j,u=x-side*15*Math.sin(j*Math.PI/10)
        line(g,u,y,u-side*(j%5===0?19:10),y,pale,j%5===0?4:2)
      }
      const y=283-200*level
      line(g,x-side*9,y,x-side*37,y,red,6)
    }
    tabs(g,d,288,67,51,1.12)
    text(g,time(),446,21,23,pale,500,'right')
    arrows(g,d,288,22,111,1.02)
    page(g,c,d,138,98,300,163,ink)
    indicators(g,d,cx,278,228,.96)
    line(g,111,301,465,301,'#7d92a9',2)
    text(g,temperature(c),114,329,23,pale,500,'left')
    text(g,d.gear,cx-42,330,29)
    text(g,d.range,cx+35,330,22,amber)
    text(g,s.counterLabel+'  '+s.counterValue,464,331,19,pale,500,'right',113)
  }else{
    const blue=hilux?'#397fe5':'#9cbee1'
    text(g,d.range,18,29,20,pale,500,'left')
    g.fillStyle=gradient(g,0,9,0,52,blue,'#113763');g.fillRect(w-64,9,50,40)
    text(g,d.gear,w-39,29,26)
    arrows(g,d,cx-2,29,23,.77)
    tabs(g,d,cx,76,42,.9)
    line(g,10,99,w-10,99,blue,2)
    const label=s.page==='speed'?'Digital Speed':s.title
    text(g,label,cx,119,19,pale,500,'center',w-23)
    page(g,c,d,14,141,w-28,142,ink)
    const n=s.groups[s.menu].length-1
    for(let i=0;i<n;i++)disk(g,w-8,174+i*16,3,i===s.index?pale:'#455373')
    indicators(g,d,cx,307,181,.95)
    line(g,8,331,w-8,331,'#63738a',1.8)
    text(g,s.counterLabel,11,356,16,muted,500,'left')
    text(g,s.counterValue+' km',w-12,356,21,pale,500,'right',134)
  }
  dim(g,d,w,h)
}

// The Wrangler cluster uses independent red needles with a warm inner ring,
// a flat edge facing the TFT, and two slim vertical bar gauges.
function jeepDial(g,x,d,tach){
  const max=tach?7:200,steps=tach?7:10
  const a0=tach?2.08:2.15,span=tach?2.83:4.26
  g.save();g.translate(x,191)
  disk(g,0,0,166,glow(g,0,0,166,'#15151a','#080708'))
  arc(g,0,0,164,0,tau,'#494849',3)
  arc(g,0,0,119,a0,a0+span,'#ec6939',3.5)
  for(let i=0;i<=steps*5;i++){
    const f=i/(steps*5),a=a0+span*f,c=Math.cos(a),s=Math.sin(a)
    const major=i%5===0,ink=tach&&f>.8?red:pale
    line(g,152*c,152*s,(major?133:144)*c,(major?133:144)*s,ink,major?4:1.9)
    if(major)text(g,Math.round(max*f),104*c,104*s,major&&tach?23:19,ink,600)
  }
  if(tach){
    line(g,18,-76,136,-76,'#91442c',2);line(g,18,75,136,75,'#91442c',2)
    text(g,'RPM',48,-51,18)
    text(g,'×1000',48,-32,14)
    for(const [i,label] of ['2H','4H','4L'].entries())text(g,label,97,i*25-20,17,d.range===label?amber:'#66615a')
  }else{
    arc(g,0,0,75,0,tau,'#692925',2)
    text(g,'km/h',0,52,18)
    if(d.locked)icon(g,'lock',0,-40,1.15,amber)
  }
  pointer(g,0,0,a0+span*limit((tach?d.rpm/1000:d.speed)/max),154,'#ff4e2d',5.3)
  g.restore()
}

export function jeepCluster(g,c,d){
  field(g,1224,384,'#050609','#0b0d0f','#030406')
  jeepDial(g,188,d,true);jeepDial(g,1036,d,false)
  for(const s of [-1,1]){
    const x=612+s*155,amount=s>0?d.fuel:d.temp
    icon(g,s>0?'fuel':'temp',x,70,.97)
    text(g,s>0?'F':'H',x,103,19)
    text(g,s>0?'E':'C',x,306,19)
    for(let i=0;i<20;i++){
      const y=282-8.4*i
      line(g,x-10,y,x+10,y,i===(s>0?0:19)?red:i<amount*20?pale:'#403c38',5)
    }
  }
  const state=d.state
  arrows(g,d,612,28,128,1.03)
  text(g,(state.menu+1)+'   '+state.title,612,29,24)
  page(g,c,d,488,60,248,172,'#ffd8ad')
  indicators(g,d,612,251,218,1)
  text(g,d.gear,612,291,31)
  text(g,d.range,509,295,21,amber)
  text(g,temperature(c),714,295,20)
  text(g,state.odo.km.toFixed(0)+' km',612,343,23)
  dim(g,d,1224,384)
}

// Reprint the Fortuner's dial graphics on the two original decal islands.
// The four physical pointers and their hubs sit in front of this surface.
export function fortunerFace(g,d,tach){
  g.save();g.translate(192,192)
  disk(g,0,0,275,glow(g,-25,-86,249,'#373a40','#08090b'))
  for(let r=112;r<179;r+=3)arc(g,0,0,r,0,tau,'#11141b',1)
  disk(g,0,0,100,glow(g,0,0,99,'#060709','#17191c'))
  arc(g,0,0,102,0,tau,'#34373c',4)
  arc(g,0,0,177,0,tau,gradient(g,0,-174,0,174,'#717987','#07080b','#393e48'),6)
  const start=2.64,span=3.62,steps=tach?6:10
  for(let i=0;i<=steps*5;i++){
    const a=start+span*i/(steps*5),x=Math.cos(a),y=Math.sin(a)
    const major=i%5===0,color=tach&&i>=23?red:pale
    line(g,173*x,173*y,(major?153:162)*x,(major?153:162)*y,color,major?3:1.6)
    if(major)text(g,i/5*(tach?1:20),135*x,135*y,tach?24:19,pale,500)
  }
  text(g,tach?'×1000 r/min':'km/h',-97,88,15)
  for(let i=0;i<=20;i++){
    const a=.97+i*.06,x=Math.cos(a),y=Math.sin(a)
    line(g,91*x,73+91*y,(i%10?96:101)*x,73+(i%10?96:101)*y,(tach?i===0:i===20)?red:pale,2)
  }
  text(g,tach?'C':'E',-65,138,17)
  text(g,tach?'H':'F',65,138,17)
  icon(g,tach?'temp':'fuel',0,133,.77)
  g.restore()
  dim(g,d,384,384)
}
