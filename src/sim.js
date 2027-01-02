import {depthAt,flowAt} from './expedition.js'
// World space is in metres. s increases along the valley, towards world -Z.
import {Weather} from './moisture.js'
import {surfaceAt,ground,weightsAt} from './surfaces.js'
import {makeContact, updateVehicle} from './dynamics.js'
import {wheelLift} from './crawl.js'
import {snowDepth} from './terrain-reaches.js'
import {clamp,dir,checkpoints,road,end,offset} from './world.js'
import {coast,vehicle,scrambler,trail} from './catalog.js'
export * from './world.js'
export {ground} from './surfaces.js'
const track=vehicle.track,axle=vehicle.base/2
export const wheelPositions=[[-track,axle],[track,axle],[-track,-axle],[track,-axle]]
export class Car{
  constructor(obstacles=[]){
    this.weather=new Weather()
    this.obstacles=obstacles
    this.sectors=new Map()
    for(const o of obstacles){
      const first=Math.floor((o.s-o.r-4)/32),last=Math.floor((o.s+o.r+4)/32)
      for(let k=first;k<=last;k++){
        if(!this.sectors.has(k))this.sectors.set(k,[])
        this.sectors.get(k).push(o)
      }
    }
    this.restart()
  }
  get range(){return scrambler?'':this.lowRange?'4L':this.rearDrive?'2H':'4H'}
  get nextRange(){
    if(this.range==='4H'&&Math.hypot(this.speed,this.slide)*3.6>5)return '2H'
    return {'4H':'4L','4L':'2H','2H':'4H'}[this.range]
  }
  rangeBlock(next){
    if(scrambler||!['2H','4H','4L'].includes(next))return 'No transfer case'
    if(next===this.range)return ''
    if(this.mount)return 'Clear the rock before shifting range'
    const low=this.lowRange||next==='4L',kmh=Math.hypot(this.speed,this.slide)*3.6
    if(low&&kmh>5)return 'Slow to 5 km/h for low range'
    if(this.locked&&kmh>5)return 'Unlock the differential or slow to 5 km/h'
    if(kmh>60)return 'Slow to 60 km/h to shift high range'
    // Avoid coupling a spinning rear axle to the rolling fronts.
    const [a,b,c,d]=this.contacts
    if(Math.abs(a.omega+b.omega-c.omega-d.omega)*vehicle.radius*.5>3.5)
      return 'Lift off and let the wheels stop spinning'
    return ''
  }
  selectRange(next){
    if(this.rangeBlock(next))return false
    if(this.range===next)return true
    // Only the reduction stage needs a new gear. Preserve road speed and
    // the current transmission gear when connecting the front propshaft.
    if(this.lowRange||next==='4L'){
      this.gear=Math.sign(this.gear)
      this.shiftTime=0
    }
    this.rearDrive=next==='2H';this.lowRange=next==='4L'
    return true
  }
  cycleRange(){return this.selectRange(this.nextRange)}
  restart(){
    this.weather.ruts.clear()
    this.gate=0;this.time=0;this.finished=false;this.running=false
    this.rearDrive=false;this.lowRange=false;this.locked=false
    this.recover()
  }
  recover(){
    this.place(checkpoints[this.gate-1]||0,0,true)
  }
  // Set the pose without changing the timer, progress or transfer case.
  place(s,lateral=0,parked=false){
    this.parked=parked
    this.line=null;this.recoveryBrake=0
    this.mount=null;this.blockedRock=null
    this.s=s;this.angle=dir(s);this.x=road(s)+lateral/Math.cos(this.angle)
    this.speed=this.steer=this.slide=this.vertical=this.accel=this.yaw=0
    this.pitchVelocity=this.rollVelocity=this.pitch=this.roll=this.spin=0
    this.gear=this.shiftTime=this.engineLoad=0;this.rpm=820;this.rolled=false
    this.wheels=[0,0,0,0]
    this.contacts=wheelPositions.map(([u,v])=>makeContact(u,v))
    this.normal=this.contacts[0].load*4;this.skid=0
    this.sample()
    this.pitch=this.incline;this.roll=this.bank
    this.sample()
    this.y=this.target
    for(const w of this.contacts){
      w.height=w.terrain
      w.compression=clamp(w.height-this.y-w.rise,-.25,.19)
    }
  }
  sample(dt=0){
    const a=Math.sin(this.angle),b=Math.cos(this.angle)
    const sp=Math.sin(this.pitch),cp=Math.cos(this.pitch),sr=Math.sin(this.roll),cr=Math.cos(this.roll)
    for(let i=0;i<4;i++){
      const w=this.contacts[i]
      // ZXY body rotation about the hub-height pivot used by the model.
      w.right=cr*w.u-sr*sp*w.v
      w.forward=cp*w.v
      w.rise=sr*w.u+cr*sp*w.v
      const x=this.x+b*w.right+a*w.forward,s=this.s+b*w.forward-a*w.right
      w.lift=this.mount?wheelLift(this.mount,x,s,a,b,vehicle.radius):0
      this.weather.sample(w,x,s,this.weather.water?offset(x,s):0,this.weather.water?weightsAt(x,s):null,w.lift>0?0:dt)
      if(w.lift>0){w.rut=0;w.mud=0}
      w.surface=w.lift>0?'rock':surfaceAt(x,s)
      w.powder=w.surface==='snow'?snowDepth(x,s,offset(x,s)):0
      // A tyre compresses loose snow under its footprint. Hard ice and an
      // unloaded wheel have no sink. Bound the load response for stability.
      if(w.powder){
        const pressure=vehicle.setup.pressure*clamp(4*w.load/(9.81*vehicle.setup.mass),0,1.45)
        const sink=Math.min(.08,w.powder*.135*pressure)
        w.sink=dt?w.sink+(sink-w.sink)*(1-Math.exp(-16*dt)):sink
      }else w.sink=0
      this.wheels[i]=w.terrain=ground(x,s)-w.rut+w.lift-w.sink
      w.depth=depthAt(x,s,w.terrain)
      if(w.depth>0){
        flowAt(x,s,w)
        w.wet=Math.max(w.wet,clamp(w.depth*14))
        w.mud*=1-clamp(w.depth*6)
      }
    }
    const [fl,fr,rl,rr]=this.wheels
    this.target=(fl+fr+rl+rr)/4
    this.incline=Math.atan((fl+fr-rl-rr)/(4*axle))
    this.bank=Math.atan((fr+rr-fl-rl)/(4*track))
  }
  step(input,dt){
    if(this.finished)return
    if(input.gas)this.running=true
    if(input.gas||input.reel&&this.line)this.parked=false
    // The normal game loop supplies 120 Hz ticks. Split larger caller steps
    // so they never violate the tire and damper stability limit.
    const steps=Math.ceil(dt*120)
    for(let i=0;i<steps&&!this.finished;i++){
      const tick=dt/steps
      if(this.running)this.time+=tick
      this.weather.advance(tick)
      updateVehicle(this,input,tick)
      this.meters?.step(this,tick)
      if(this.s< -25||this.s>end||Math.abs(this.x-road(this.s))>65||coast&&this.y<.12)this.recover()
      this.sample(tick)
      const goal=checkpoints[this.gate]
      // Offroad sectors accept a bank or alternate line through the same
      // valley. The final gate and the short courses retain a precise finish.
      const radius=trail.km&&this.gate<checkpoints.length-1?12:4.6
      if(Math.hypot(this.s-goal,this.x-road(goal))<radius){
        this.gate++
        this.finished=this.gate===checkpoints.length
        if(this.finished)this.line=null
      }
    }
  }
}
