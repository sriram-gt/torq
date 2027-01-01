import {pale,amber,red,limit,arc,line,disk,poly,text,gradient,glow,field,icon,time,temperature,
  arrows,indicators,dim,page} from './meter-art.js'

// The speed ribbon rises clockwise on the left. The engine scale rises
// anticlockwise on the right, with the gear inside its hollow centre.
function ribbon(g,d,x,y,engine,roxx){
  const side=engine?-1:1,max=engine?7:220,steps=engine?7:11
  const value=limit((engine?d.rpm/1000:d.speed)/max)
  const start=Math.PI/2,total=Math.PI*1.23,angle=start+value*total
  const color=roxx?'#ffae56':'#53c4ff'
  g.save();g.translate(x,y);g.scale(side,1)
  const face=glow(g,0,0,158,'#101f39','#01050d')
  disk(g,0,0,156,face)
  arc(g,0,0,157,start,start+total,'#4c6284',2)
  arc(g,0,0,96,start,start+total,'#455e80',1.4)
  // Fade the illuminated part of the ring towards its inner radius.
  const fill=g.createRadialGradient(0,0,91,0,0,158)
  for(const [t,c] of (roxx?[[0,'#070a10'],[.5,'#413038'],[.88,'#b95625'],[1,'#ffc479']]:
    [[0,'#050e23'],[.32,'#0c1e4a'],[.76,'#135ad2'],[1,'#79d6ff']]))fill.addColorStop(t,c)
  if(value>0)arc(g,0,0,126,start,angle,fill,61)
  if(!roxx){
    arc(g,0,0,155,start,start+total,'#b4d4ff',2.4)
    arc(g,0,0,92,5.38,6.35,gradient(g,45,-71,97,6,'#ff7249','#f9592200'),3)
  }
  g.save();g.rotate(angle)
  g.fillStyle=gradient(g,0,-24,0,1,'#ffffff00',color)
  g.fillRect(94,-19,64,19)
  poly(g,[87,0,159,-4,162,2,87,2],pale)
  g.restore()
  for(let i=0;i<=steps*10;i++){
    const f=i/(steps*10),major=i%10===0
    const a=start+f*total,c=Math.cos(a),s=Math.sin(a)
    const ink=engine&&f>.7?red:f<value||major?'#f2f9ff':'#576e97'
    const length=major?16:i%5?4:8
    line(g,154*c,154*s,(154-length)*c,(154-length)*s,ink,major?2.7:1.1)
    if(major){
      g.save();g.translate(119*c,119*s);g.scale(side,1)
      const crossing=Math.abs(f-value)<.018
      if(crossing)disk(g,0,0,engine?12:16,'#102445')
      text(g,Math.round(max*f),0,0,engine?21:18,crossing?pale:ink,500)
      g.restore()
    }
  }
  const tank=engine?d.temp:d.fuel
  arc(g,0,0,172,2.72,3.56,'#354863',7)
  arc(g,0,0,172,2.72,2.72+.84*limit(tank),pale,7)
  arc(g,0,0,172,engine?3.49:2.72,engine?3.56:2.79,red,6)
  g.scale(side,1)
  text(g,engine?'H':'F',-side*151,-86,18)
  text(g,engine?'C':'E',-side*151,88,18)
  icon(g,engine?'temp':'fuel',-side*141,111,.8)
  g.restore()
}

function driveInfo(g,c,d,x,y,w,h){
  const type={speed:'speed',nav:'nav',drive:'car',tilt:'car',fuel:'fuel',economy:'fuel'}[d.state.page]||'car'
  const half=w/2
  text(g,time(),x-half,21,19,pale,500,'left')
  text(g,temperature(c),x+half,21,19,pale,500,'right')
  line(g,x-half,39,x+half,39,gradient(g,x-half,0,x+half,0,'#505f7700','#d1e3ff','#505f7700'),2)
  text(g,'‹',x-half+6,61,26)
  text(g,'›',x+half-6,61,26)
  icon(g,type,x-75,61,.77)
  text(g,d.state.title,x+12,62,21,pale,500,'center',144)
  page(g,c,d,x-w*.46,y,w*.92,h)
}

export function digitalMahindra(g,c,d){
  const roxx=d.state.id==='roxx'
  // 1040 × 384 for XUV700. The ROXX display is physically narrower.
  const w=roxx?960:1040,cx=w/2
  field(g,w,384,'#030710',roxx?'#101727':'#0d1f3d','#02050b')
  const halo=glow(g,cx,59,248,roxx?'#2c66af99':'#3565bf66','#00061600')
  g.fillStyle=halo;g.fillRect(0,0,w,384)
  for(let k=-16;k<=16;k++)line(g,cx+k*6,157,cx+k*26,332,'#8199e114',1)
  const x=roxx?206:223,y=198
  const layout=d.state.layout
  if(!d.state.minimal){
    if(layout==='Normal'){
      ribbon(g,d,x,y,false,roxx);ribbon(g,d,w-x,y,true,roxx)
    }else{
      for(const s of [-1,1]){
        const u=cx+s*(cx-x),level=s>0?d.temp:d.fuel
        line(g,u-78,304,u+78,304,'#445572',5)
        line(g,u-78,304,u-78+156*level,304,pale,5)
        icon(g,s>0?'temp':'fuel',u+s*104,302,.84)
        if(layout==='Information'){
          const value=s>0?d.rpm/7000:d.speed/220
          const tint=roxx?'#ff9b49':'#83dfff'
          for(let i=0;i<=48;i++){
            const a=Math.PI+Math.PI*i/48,co=Math.cos(a),si=Math.sin(a)
            const r=i%6===0?115:128
            line(g,u+co*r,y+si*r,u+co*142,y+si*142,i<=48*value?tint:'#364867',5)
          }
          text(g,s>0?d.rpm.toFixed(0)+' rpm':Math.round(d.fuel*100)+'%',u,116,21,tint)
        }
      }
    }
    text(g,Math.round(d.speed),x,y,78,pale,400)
    text(g,'km/h',x,y+53,18)
    text(g,d.gear,w-x,y,69,pale,400)
    if(layout==='Normal')text(g,'x1000 rpm',w-x,y+53,17)
    else if(layout==='Minimal')text(g,d.rpm.toFixed(0)+' rpm',w-x,y+53,17)
  }
  driveInfo(g,c,d,cx,88,roxx?278:304,191)
  arrows(g,d,cx,34,96,1)
  indicators(g,d,cx,298,178,.94)
  const sep=roxx?194:218
  text(g,d.range,cx-sep,346,24,pale,600,'left')
  text(g,d.state.odo.km.toFixed(0)+' km',cx+sep,346,21,pale,500,'right')
  if(d.line)text(g,'WINCH',cx,345,20,amber)
  else{
    for(const s of [-1,1])line(g,cx+s*22,326,cx+s*48,361,'#657b96',2)
    icon(g,'car',cx,346,1,'#98aec3')
  }
  dim(g,d,w,384)
}

// The Scorpio-N's two round housings overlap the LCD at its waist.
// Bring the side accents in behind the bezels and keep the readout clear.
export function scorpioMID(g,c,d){
  field(g,624,384,'#091121','#202a40','#090c19')
  for(const s of [-1,1]){
    g.save();g.translate(312+s*408,187);g.scale(-s,1)
    arc(g,0,0,215,-.81,.81,'#843328',17)
    arc(g,0,0,220,-.82,.82,'#f6593a',4)
    arc(g,0,0,209,-.83,.83,'#a9bdd7',1)
    g.restore()
  }
  driveInfo(g,c,d,312,85,328,182)
  arrows(g,d,312,20,79,.95)
  text(g,d.range,148,292,21,pale,500,'left')
  text(g,d.state.odo.km.toFixed(0)+' km',476,292,20,pale,500,'right')
  indicators(g,d,312,291,136,.85)
  const bar=gradient(g,0,316,0,380,'#465273','#0a0c12')
  g.fillStyle=bar;g.fillRect(0,316,624,68)
  text(g,d.gear,312,350,34,pale,600)
  for(const [x,v,heat] of [[180,d.fuel,false],[444,d.temp,true]]){
    const start=x-58
    icon(g,heat?'temp':'fuel',x+(heat?95:-95),351,.95)
    text(g,heat?'C':'E',x-72,351,18);text(g,heat?'H':'F',x+72,351,18)
    for(let i=0;i<16;i++){
      const lit=i<Math.round(v*16)
      g.fillStyle=i===(heat?15:0)?red:lit?pale:'#586178'
      g.fillRect(start+i*7,344,5,13)
    }
  }
  dim(g,d,624,384)
}
